const fs = require("fs/promises");
const path = require("path");

async function createOutputDirectories(outputRootDirectory, options = {}) {
  return {
    outputRootDirectory,
    imagesDirectory: null
  };
}
