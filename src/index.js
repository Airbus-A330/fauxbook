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

async function generateProfileImage(profile, userIndex, imagesDirectory, progressDisplay) {
  return;
}
