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

async function clearGeneratedOutput(outputRootDirectory, imagesDirectory) {
  return;
}
