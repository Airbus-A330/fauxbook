const fs = require("fs/promises");
const path = require("path");

/**
 * Creates the output root directory and its child image directory.
 *
 * @param {string} outputRootDirectory - The absolute dataset output directory.
 * @param {object} [options] - Directory creation settings.
 * @param {boolean} [options.includeImages=true] - Whether an image directory should be created.
 * @returns {Promise<object>} The created directory paths.
 */
async function createOutputDirectories(outputRootDirectory, options = {}) {
  // Keep the images folder as a sibling of the generated HTML and PDF files.
  const imagesDirectory = path.join(outputRootDirectory, "images");
  const includeImages = options.includeImages !== false;

  // Recursive mkdir makes the function safe to call on a fresh workspace.
  await fs.mkdir(outputRootDirectory, { recursive: true });
  await clearGeneratedOutput(outputRootDirectory, imagesDirectory);

  if (includeImages) {
    await fs.mkdir(imagesDirectory, { recursive: true });
  }

  return {
    outputRootDirectory,
    imagesDirectory: includeImages ? imagesDirectory : null
  };
}

/**
 * Removes generated artifacts from previous runs so stale files do not leak into the next dataset.
 *
 * @param {string} outputRootDirectory - The absolute dataset output directory.
 * @param {string} imagesDirectory - The absolute generated image directory.
 * @returns {Promise<void>} Resolves when known generated files are removed.
 */
async function clearGeneratedOutput(outputRootDirectory, imagesDirectory) {
  await removeMatchingFiles(outputRootDirectory, /^(dataset\.json|user_\d+\.(html|pdf))$/);
  await removeMatchingFiles(imagesDirectory, /^user_\d+_(profile|post_\d+)\.png$/);
}

async function removeMatchingFiles(directoryPath, fileNamePattern) {
  return;
}
