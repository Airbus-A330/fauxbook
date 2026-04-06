const path = require("path");
const { promptForGenerationOptions } = require("./cli/promptUser");
const { generateProfile } = require("./generators/profileGenerator");
const { generatePostsForProfile } = require("./generators/postGenerator");
const { createOutputDirectories, writeJsonFile } = require("./utils/fileSystem");
const { generateImageFromPrompt } = require("./services/comfyUIClient");
const { localBioSettings, canGenerateLocalBio } = require("./services/localBioGenerator");
const { localPostSettings, canGenerateLocalPosts } = require("./services/localPostGenerator");
const {
  localImagePromptSettings,
  canGenerateLocalImagePrompts
} = require("./services/localImagePromptGenerator");
const { renderProfileHtml } = require("./services/htmlRenderer");
const { exportHtmlToPdf } = require("./services/pdfExporter");
const {
  createGenerationProgress,
  formatDuration
} = require("./utils/progress");
const logger = require("./utils/logger");
const USER_GENERATION_CONCURRENCY = Math.max(
  1,
  Number.parseInt(process.env.USER_GENERATION_CONCURRENCY || "2", 10)
);
const PDF_EXPORT_CONCURRENCY = Math.max(
  1,
  Number.parseInt(process.env.PDF_EXPORT_CONCURRENCY || "2", 10)
);


/**
 * Generates the complete synthetic dataset based on CLI configuration.
 *
 * @returns {Promise<void>} Resolves when the pipeline completes.
 */
async function main() {
  let progressDisplay;

  try {
    // Gather all CLI settings up front so the rest of the pipeline can run deterministically.
    const generationOptions = await promptForGenerationOptions();
    logRunSummary(generationOptions);
    logger.info("setup", "Preparing runtime dependencies");
    await logLocalTextStatus();
    const runtimeCapabilities = await resolveRuntimeCapabilities(generationOptions);
    const effectiveGenerationOptions = {
      ...generationOptions,
      includeImages: generationOptions.includeImages
    };
    // Resolve the output folder once so every later path is derived from the same root.
    const outputRootDirectory = path.resolve(process.cwd(), generationOptions.outputDirectoryName);
    const outputDirectories = await createOutputDirectories(outputRootDirectory, {
      includeImages: runtimeCapabilities.includeImages
    });
    const datasetEntries = new Array(generationOptions.numberOfUsers);
    const deferredOutputJobs = new Array(generationOptions.numberOfUsers);
    progressDisplay = createGenerationProgress(generationOptions.numberOfUsers);
    progressDisplay.userTaskBar.reset(
      "User Pipeline",
      generationOptions.numberOfUsers,
      `Running up to ${USER_GENERATION_CONCURRENCY} users in parallel`
    );
    progressDisplay.imageBar.reset("Current Image", 1, "Waiting for image phase");

    await runWithConcurrency(
      Array.from({ length: generationOptions.numberOfUsers }, (_, index) => index + 1),
      USER_GENERATION_CONCURRENCY,
      async (userIndex) => {
        const userJob = await generateUserBundle({
          userIndex,
          totalUsers: generationOptions.numberOfUsers,
          effectiveGenerationOptions,
          runtimeCapabilities,
          outputRootDirectory
        });

        datasetEntries[userIndex - 1] = {
          profile: userJob.profile,
          posts: userJob.posts
        };
        deferredOutputJobs[userIndex - 1] = userJob;
        progressDisplay.userTaskBar.increment(
          `Prepared user ${userIndex}/${generationOptions.numberOfUsers}`
        );
        progressDisplay.usersBar.increment(
          `Completed user ${userIndex}/${generationOptions.numberOfUsers}`
        );
      }
    );

    await writeJsonFile(path.join(outputRootDirectory, "dataset.json"), datasetEntries);
    await generateDeferredImages(
      deferredOutputJobs,
      outputDirectories.imagesDirectory,
      generationOptions.numberOfUsers,
      progressDisplay,
      runtimeCapabilities.includeImages
    );
    await exportDeferredPdfs(
      deferredOutputJobs,
      generationOptions.numberOfUsers,
      progressDisplay,
      runtimeCapabilities.includePdfExports
    );
    progressDisplay.usersBar.complete("Dataset files written");
    progressDisplay.stop();
    progressDisplay = null;

    logger.info("done", `Dataset created at ${outputRootDirectory}`);
  } catch (error) {
    if (progressDisplay) {
      progressDisplay.stop();
    }
    logger.error("run", "Dataset generation failed");
    logger.error("run", error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}

/**
 * Detects whether optional runtime dependencies are available and adjusts the run accordingly.
 *
 * @param {object} generationOptions - The requested generation settings from the CLI.
 * @returns {Promise<object>} The enabled runtime capabilities for this run.
 */
async function resolveRuntimeCapabilities(generationOptions) {
  if (generationOptions.includeImages) {
    logger.info(
      "images",
      "Initializing local image generation. The first run can take several minutes."
    );
  }

  const imageCapability = generationOptions.includeImages
    ? await canGenerateImages()
    : { enabled: false, warning: null };
  const pdfCapability = await canExportPdf();
  const warnings = [imageCapability.warning, pdfCapability.warning].filter(Boolean);

  return {
    includeImages: imageCapability.enabled,
    includePdfExports: pdfCapability.enabled,
    warnings
  };
}

/**
 * Confirms that Pollinations image generation is available for this run.
 *
 * @returns {Promise<object>} The image capability status.
 */
async function canGenerateImages() {
  await generateImageFromPrompt.canGenerateImages();
  logger.info("images", `ComfyUI (FLUX.1-schnell) image generation is ready at ${generateImageFromPrompt.baseUrl}`);
  return { enabled: true, warning: null };
}

/**
 * Checks whether Puppeteer can launch a browser for PDF export.
 *
 * @returns {Promise<object>} The PDF capability status.
 */
async function canExportPdf() {
  try {
    await exportHtmlToPdf.canLaunch();
    return {
      enabled: true,
      warning: null
    };
  } catch (error) {
    const warning =
      "PDF export disabled: Puppeteer could not find a Chrome/Chromium binary. HTML and JSON output will still be generated.";
    logger.warn("pdf", warning);
    return {
      enabled: false,
      warning
    };
  }
}

/**
 * Generates a synthetic profile image and saves it to disk.
 *
 * @param {object} profile - The synthetic user profile.
 * @param {number} userIndex - The one-based user index.
 * @param {string} imagesDirectory - The absolute output image directory.
 * @param {object} progressDisplay - Active CLI progress bars.
 * @returns {Promise<void>} Resolves when the image is written.
 */
async function generateProfileImage(profile, userIndex, imagesDirectory, progressDisplay) {
  const outputImagePath = path.join(imagesDirectory, `user_${userIndex}_profile.png`);
  const { seed } = profile.visualAnchor;
  const profileImagePrompt = [
    "RAW photo, real person selfie-style portrait",
    "candid close-up, casual everyday clothing, relaxed natural expression",
    "soft natural window light, shallow depth of field, slightly blurred background",
    "shot on iPhone 17 Pro, 4K, photorealistic, sharp facial detail",
    `person from ${profile.hometown}`,
    "no text, no watermark, no filters"
  ].join(", ");

  await runImageGenerationTask(progressDisplay, {
    label: `User ${userIndex} profile image`,
    startTask: "Generating profile image",
    successTask: "Generated profile image",
    prompt: profileImagePrompt,
    outputImagePath,
    width: 256,
    height: 256,
    seed
  });
}

/**
 * Generates synthetic post images for posts that contain prompts.
 *
 * @param {Array<object>} posts - The posts for one profile.
 * @param {number} userIndex - The one-based user index.
 * @param {string} imagesDirectory - The absolute output image directory.
 * @param {object} progressDisplay - Active CLI progress bars.
 * @returns {Promise<void>} Resolves when all image generation finishes.
 */
async function generatePostImages(posts, userIndex, imagesDirectory, progressDisplay, profile) {
  const totalPostImages = countPlannedPostImages(posts);
  const { seed } = profile.visualAnchor;
  let completedPostImages = 0;

  for (let postIndex = 0; postIndex < posts.length; postIndex += 1) {
    // Skip posts that were not assigned an image prompt.
    const post = posts[postIndex];

    if (!post.imagePrompt) {
      continue;
    }

    // Reuse the post index in the file name so each generated asset stays predictable.
    const imageFileName = `user_${userIndex}_post_${postIndex + 1}.png`;
    const outputImagePath = path.join(imagesDirectory, imageFileName);

    await runImageGenerationTask(progressDisplay, {
      label: `User ${userIndex} post image ${completedPostImages + 1}/${totalPostImages}`,
      startTask: `Generating post image ${completedPostImages + 1}/${totalPostImages}`,
      successTask: `Generated post image ${completedPostImages + 1}/${totalPostImages}`,
      prompt: post.imagePrompt,
      outputImagePath,
      width: 512,
      height: 384,
      seed: seed + postIndex + 1
    });

    completedPostImages += 1;
  }
}

/**
 * Runs deferred image generation after HTML/PDF output has been created.
 *
 * @param {Array<object>} deferredImageJobs - Per-user image work queued during the main pass.
 * @param {string|null} imagesDirectory - The output image directory.
 * @param {number} totalUsers - The number of users in the run.
 * @param {object} progressDisplay - Active CLI progress bars.
 * @param {boolean} includeImages - Whether image generation is enabled for the run.
 * @returns {Promise<void>} Resolves when the deferred image phase is complete.
 */
async function generateDeferredImages(
  deferredImageJobs,
  imagesDirectory,
  totalUsers,
  progressDisplay,
  includeImages
) {
  if (!includeImages) {
    progressDisplay.userTaskBar.complete("All users processed");
    progressDisplay.imageBar.complete("Image generation disabled for this run");
    return;
  }

  logger.info("images", "Starting deferred image generation after HTML export");

  for (const job of deferredImageJobs) {
    const plannedPostImageCount = countPlannedPostImages(job.posts);
    const totalImageTasks = 1 + plannedPostImageCount;

    progressDisplay.userTaskBar.reset(
      `Deferred Images ${job.userIndex}/${totalUsers}`,
      totalImageTasks,
      `Queued ${plannedPostImageCount + 1} image tasks`
    );
    progressDisplay.imageBar.reset("Current Image", 1, "Waiting for next deferred image task");

    await generateProfileImage(
      job.profile,
      job.userIndex,
      imagesDirectory,
      progressDisplay
    );
    await generatePostImages(
      job.posts,
      job.userIndex,
      imagesDirectory,
      progressDisplay,
      job.profile
    );

    progressDisplay.userTaskBar.complete("Finished deferred images for this user");
  }

  progressDisplay.userTaskBar.complete("All deferred image work finished");
  progressDisplay.imageBar.complete("No pending image work");
}

/**
 * Exports PDFs after HTML and optional image generation have completed.
 *
 * @param {Array<object>} deferredImageJobs - Per-user output metadata queued during the main pass.
 * @param {number} totalUsers - The number of users in the run.
 * @param {object} progressDisplay - Active CLI progress bars.
 * @param {boolean} includePdfExports - Whether PDF export is enabled for the run.
 * @returns {Promise<void>} Resolves when the deferred PDF phase is complete.
 */
async function exportDeferredPdfs(
  deferredImageJobs,
  _totalUsers,
  progressDisplay,
  includePdfExports
) {
  if (!includePdfExports) {
    progressDisplay.userTaskBar.complete("PDF export disabled for this run");
    return;
  }

  logger.info("pdf", "Starting deferred PDF export after HTML and image generation");
  progressDisplay.userTaskBar.reset(
    "PDF Export",
    deferredImageJobs.length,
    `Running up to ${PDF_EXPORT_CONCURRENCY} PDF exports in parallel`
  );
  progressDisplay.imageBar.reset("Current Image", 1, "No pending image work");

  await runWithConcurrency(deferredImageJobs, PDF_EXPORT_CONCURRENCY, async (job) => {
    logger.info("pdf", `Exporting PDF for user ${job.userIndex}`);
    await exportHtmlToPdf(job.htmlOutputPath, job.pdfOutputPath);
    progressDisplay.userTaskBar.increment(`Exported PDF for user ${job.userIndex}`);
  });

  progressDisplay.userTaskBar.complete("All PDFs exported");
}

/**
 * Generates one user's profile, posts, and HTML output.
 *
 * @param {object} options - Per-user generation settings.
 * @param {number} options.userIndex - The one-based user index.
 * @param {number} options.totalUsers - The total users in the run.
 * @param {object} options.effectiveGenerationOptions - Active generation settings.
 * @param {object} options.runtimeCapabilities - Enabled runtime capabilities.
 * @param {string} options.outputRootDirectory - The output directory root.
 * @returns {Promise<object>} Deferred work metadata for the user.
 */
async function generateUserBundle(options) {
  logger.info("user", `Generating user ${options.userIndex}/${options.totalUsers}`);
  const profile = await generateProfile(options.userIndex);
  const posts = await generatePostsForProfile(profile, options.effectiveGenerationOptions);
  const plannedPostImageCount = countPlannedPostImages(posts);

  profile.profileImageRelativePath = options.runtimeCapabilities.includeImages
    ? `images/user_${options.userIndex}_profile.png`
    : null;
  assignPlannedPostImagePaths(posts, options.userIndex, options.runtimeCapabilities.includeImages);

  const htmlOutputPath = path.join(options.outputRootDirectory, `user_${options.userIndex}.html`);
  const pdfOutputPath = path.join(options.outputRootDirectory, `user_${options.userIndex}.pdf`);

  await renderProfileHtml({
    profile,
    posts,
    generationWarnings: options.runtimeCapabilities.warnings,
    outputHtmlPath: htmlOutputPath
  });

  logger.info(
    "user",
    `Prepared user ${options.userIndex}/${options.totalUsers}: ${posts.length} posts, ${plannedPostImageCount} post image prompts`
  );

  return {
    profile,
    posts,
    userIndex: options.userIndex,
    htmlOutputPath,
    pdfOutputPath
  };
}

/**
 * Runs async work over a collection with a fixed concurrency limit.
 *
 * @template T
 * @param {Array<T>} items - The items to process.
 * @param {number} concurrency - The maximum number of simultaneous workers.
 * @param {(item: T, index: number) => Promise<void>} worker - The async worker.
 * @returns {Promise<void>} Resolves when all work has completed.
 */
async function runWithConcurrency(items, concurrency, worker) {
  const activeWorkers = new Set();

  for (let index = 0; index < items.length; index += 1) {
    const workerPromise = Promise.resolve(worker(items[index], index)).finally(() => {
      activeWorkers.delete(workerPromise);
    });

    activeWorkers.add(workerPromise);

    if (activeWorkers.size >= concurrency) {
      await Promise.race(activeWorkers);
    }
  }

  await Promise.all(activeWorkers);
}

/**
 * Assigns relative output paths to posts that are planned to receive images.
 *
 * @param {Array<object>} posts - The posts for one user.
 * @param {number} userIndex - The one-based user index.
 * @param {boolean} includeImages - Whether image generation is enabled for the run.
 * @returns {void}
 */
function assignPlannedPostImagePaths(posts, userIndex, includeImages) {
  if (!includeImages) {
    return;
  }

  for (let postIndex = 0; postIndex < posts.length; postIndex += 1) {
    const post = posts[postIndex];

    if (!post.imagePrompt) {
      continue;
    }

    post.imageRelativePath = `images/user_${userIndex}_post_${postIndex + 1}.png`;
  }
}

/**
 * Runs one tracked image generation task with detailed progress updates.
 *
 * @param {object} progressDisplay - Active CLI progress bars.
 * @param {object} options - The tracked image generation task.
 * @param {string} options.label - The label shown in the image progress bar.
 * @param {string} options.startTask - The task description shown before generation starts.
 * @param {string} options.successTask - The task description shown after generation completes.
 * @param {string} options.prompt - The generation prompt.
 * @param {string} options.outputImagePath - The destination PNG path.
 * @param {number} options.width - Output width in pixels.
 * @param {number} options.height - Output height in pixels.
 * @param {number} [options.seed] - Seed for reproducible output.
 * @returns {Promise<void>} Resolves when the image has been generated.
 */
async function runImageGenerationTask(progressDisplay, options) {
  const startedAt = Date.now();
  logger.info("images", `${options.startTask}: ${path.basename(options.outputImagePath)}`);
  progressDisplay.userTaskBar.setTask(options.startTask);
  progressDisplay.imageBar.reset(options.label, 1, "Generating");

  await generateImageFromPrompt(options.prompt, options.outputImagePath, {
    width: options.width,
    height: options.height,
    seed: options.seed
  });

  const duration = formatDuration(Date.now() - startedAt);
  logger.info(
    "images",
    `${options.successTask}: ${path.basename(options.outputImagePath)} in ${duration}`
  );
  progressDisplay.imageBar.complete(`${options.successTask} in ${duration}`);
  progressDisplay.userTaskBar.increment(`${options.successTask} in ${duration}`);
}


/**
 * Counts how many post images are planned for one profile.
 *
 * @param {Array<object>} posts - The generated posts for one profile.
 * @returns {number} The number of posts with image prompts.
 */
function countPlannedPostImages(posts) {
  return posts.filter((post) => Boolean(post.imagePrompt)).length;
}

/**
 * Logs a concise summary of the requested run configuration.
 *
 * @param {object} generationOptions - The requested generation settings.
 * @returns {void}
 */
function logRunSummary(generationOptions) {
  logger.info("run", "Run summary");
  logger.info(
    "run",
    `- ${generationOptions.numberOfUsers} users, ${generationOptions.minimumPostsPerUser}-${generationOptions.maximumPostsPerUser} posts per user`
  );
  logger.info(
    "run",
    `- images ${generationOptions.includeImages ? "enabled" : "disabled"}${generationOptions.includeImages ? ` (${generationOptions.imagePercentage}% post coverage target)` : ""}`
  );
  logger.info(
    "run",
    `- engagement metrics ${generationOptions.includeEngagementMetrics ? "enabled" : "disabled"}, output folder '${generationOptions.outputDirectoryName}'`
  );
  if (generationOptions.includeImages) {
    logger.info(
      "run",
      `- ComfyUI (FLUX.1-schnell) image generation: profile 256px, posts 512x384px, ${generateImageFromPrompt.defaultSteps} steps @ ${generateImageFromPrompt.baseUrl}`
    );
  }
  logger.info(
    "run",
    `- concurrency: users ${USER_GENERATION_CONCURRENCY}, PDFs ${PDF_EXPORT_CONCURRENCY}, images 1`
  );
  if (localBioSettings.enabled) {
    logger.info(
      "run",
      `- local AI bios enabled (${localBioSettings.model} @ ${localBioSettings.ollamaUrl})`
    );
  } else {
    logger.info("run", "- local AI bios disabled");
  }
  if (localPostSettings.enabled) {
    logger.info(
      "run",
      `- local AI posts enabled (${localPostSettings.model} @ ${localPostSettings.ollamaUrl})`
    );
  } else {
    logger.info("run", "- local AI posts disabled");
  }
  if (localImagePromptSettings.enabled) {
    logger.info(
      "run",
      `- local AI image prompts enabled (${localImagePromptSettings.model} @ ${localImagePromptSettings.ollamaUrl})`
    );
  } else {
    logger.info("run", "- local AI image prompts disabled");
  }
}

/**
 * Logs whether local Ollama-backed bios and posts are available at startup.
 *
 * @returns {Promise<void>} Resolves after readiness checks finish.
 */
async function logLocalTextStatus() {
  await logOneLocalTextStatus(
    "bio",
    localBioSettings.enabled,
    localBioSettings.model,
    localBioSettings.ollamaUrl,
    canGenerateLocalBio
  );
  await logOneLocalTextStatus(
    "post",
    localPostSettings.enabled,
    localPostSettings.model,
    localPostSettings.ollamaUrl,
    canGenerateLocalPosts
  );
  await logOneLocalTextStatus(
    "image prompt",
    localImagePromptSettings.enabled,
    localImagePromptSettings.model,
    localImagePromptSettings.ollamaUrl,
    canGenerateLocalImagePrompts
  );
}

/**
 * Logs one local Ollama text-generation capability check.
 *
 * @param {string} label - The user-facing capability label.
 * @param {boolean} enabled - Whether the feature is enabled.
 * @param {string} model - The configured Ollama model.
 * @param {string} ollamaUrl - The configured Ollama URL.
 * @param {Function} checker - The async availability checker.
 * @returns {Promise<void>} Resolves after logging.
 */
async function logOneLocalTextStatus(label, enabled, model, ollamaUrl, checker) {
  if (!enabled) {
    return;
  }

  try {
    await checker();
    logger.info("ollama", `Local AI ${label}s are ready via Ollama (${model} @ ${ollamaUrl})`);
  } catch (error) {
    logger.error(
      "ollama",
      `Local AI ${label}s are enabled but unavailable, so fallback templates will be used. ${error.message}`
    );
  }
}

main();
