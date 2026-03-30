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

function downloadToFile(url, outputPath, redirectCount) {
  return;
}
