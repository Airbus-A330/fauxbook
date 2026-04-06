const https = require("https");
const http = require("http");
const fs = require("fs");
const path = require("path");
const logger = require("../utils/logger");

const POLLINATIONS_BASE_URL =
  process.env.POLLINATIONS_BASE_URL || "https://image.pollinations.ai";
const DEFAULT_WIDTH = Number.parseInt(process.env.POLLINATIONS_WIDTH || "1024", 10);
const DEFAULT_HEIGHT = Number.parseInt(process.env.POLLINATIONS_HEIGHT || "1024", 10);
const DEFAULT_MODEL = process.env.POLLINATIONS_MODEL || "flux";

/**
 * Generates an image via the Pollinations.ai API and saves it to disk.
 *
 * @param {string} prompt - The text prompt sent to the image model.
 * @param {string} outputImagePath - The absolute file path for the output image.
 * @param {object} [options] - Optional generation settings.
 * @param {number} [options.width] - Image width in pixels (default 1024).
 * @param {number} [options.height] - Image height in pixels (default 1024).
 * @param {number} [options.seed] - Seed for reproducible output.
 * @param {string} [options.model] - Model name (default "flux").
 * @returns {Promise<void>} Resolves when the image is written to disk.
 */
async function generateImageFromPrompt(prompt, outputImagePath, options = {}) {
  const width = options.width || DEFAULT_WIDTH;
  const height = options.height || DEFAULT_HEIGHT;
  const seed = options.seed !== undefined ? options.seed : Math.floor(Math.random() * 999983);
  const model = options.model || DEFAULT_MODEL;

  const params = new URLSearchParams({
    width: String(width),
    height: String(height),
    seed: String(seed),
    model,
    nologo: "true",
    nofeed: "true",
    enhance: "false"
  });

  const encodedPrompt = encodeURIComponent(prompt);
  const url = `${POLLINATIONS_BASE_URL}/prompt/${encodedPrompt}?${params}`;

  const imageStartedAt = Date.now();
  const heartbeat = setInterval(() => {
    const elapsedSeconds = Math.floor((Date.now() - imageStartedAt) / 1000);
    logger.info(
      "images",
      `Still generating '${path.basename(outputImagePath)}'... ${elapsedSeconds}s elapsed`
    );
  }, 15000);

  try {
    await downloadToFile(url, outputImagePath, 0);
  } finally {
    clearInterval(heartbeat);
  }
}

/**
 * Downloads a URL to a file path, following up to 5 redirects.
 *
 * @param {string} url - The URL to download.
 * @param {string} outputPath - The destination file path.
 * @param {number} redirectCount - The number of redirects followed so far.
 * @returns {Promise<void>} Resolves when the file is fully written.
 */
function downloadToFile(url, outputPath, redirectCount) {
  return new Promise((resolve, reject) => {
    if (redirectCount > 5) {
      reject(new Error("Too many redirects from Pollinations API"));
      return;
    }

    const protocol = url.startsWith("https") ? https : http;

    const request = protocol.get(url, (response) => {
      if (
        response.statusCode >= 300 &&
        response.statusCode < 400 &&
        response.headers.location
      ) {
        response.resume();
        downloadToFile(response.headers.location, outputPath, redirectCount + 1)
          .then(resolve)
          .catch(reject);
        return;
      }

      if (response.statusCode !== 200) {
        response.resume();
        reject(
          new Error(
            `Pollinations API returned HTTP ${response.statusCode} for prompt request`
          )
        );
        return;
      }

      const fileStream = fs.createWriteStream(outputPath);

      response.pipe(fileStream);
      fileStream.on("finish", resolve);
      fileStream.on("error", reject);
      response.on("error", reject);
    });

    request.on("error", reject);
    request.setTimeout(120000, () => {
      request.destroy();
      reject(new Error("Pollinations API request timed out after 120s"));
    });
  });
}

/**
 * Verifies that the Pollinations API is reachable.
 * This is a no-op since Pollinations requires no local setup.
 *
 * @returns {Promise<void>} Always resolves.
 */
async function canGenerateImages() {
  // Pollinations is a free hosted API — no local model or setup required.
}

generateImageFromPrompt.canGenerateImages = canGenerateImages;
generateImageFromPrompt.defaultWidth = DEFAULT_WIDTH;
generateImageFromPrompt.defaultHeight = DEFAULT_HEIGHT;
generateImageFromPrompt.defaultModel = DEFAULT_MODEL;

module.exports = {
  generateImageFromPrompt
};
