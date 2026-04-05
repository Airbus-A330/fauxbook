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

async function main() {
  return;
}
