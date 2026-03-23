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

/**
 * Removes files in one directory when they match a filename pattern.
 *
 * @param {string} directoryPath - The directory to inspect.
 * @param {RegExp} fileNamePattern - The filename pattern to remove.
 * @returns {Promise<void>} Resolves when matching files are removed.
 */
async function removeMatchingFiles(directoryPath, fileNamePattern) {
  try {
    const directoryEntries = await fs.readdir(directoryPath, { withFileTypes: true });

    await Promise.all(directoryEntries.map(async (entry) => {
      if (!entry.isFile() || !fileNamePattern.test(entry.name)) {
        return;
      }

      await fs.unlink(path.join(directoryPath, entry.name));
    }));
  } catch (error) {
    if (error && error.code === "ENOENT") {
      return;
    }

    throw error;
  }
}

/**
 * Writes a JavaScript object or array to disk as formatted JSON.
 *
 * @param {string} filePath - The absolute JSON file path.
 * @param {unknown} data - The serializable data to write.
 * @returns {Promise<void>} Resolves when the file is written.
 */
async function writeJsonFile(filePath, data) {
  // Format the JSON so the dataset output is easy to inspect and diff.
  const formattedJson = JSON.stringify(data, null, 2);
  await fs.writeFile(filePath, formattedJson, "utf8");
}

module.exports = {
  createOutputDirectories,
  writeJsonFile
};
