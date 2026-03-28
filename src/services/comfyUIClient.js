const http = require("http");
const https = require("https");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const logger = require("../utils/logger");

const COMFYUI_BASE_URL = process.env.COMFYUI_URL || "http://127.0.0.1:8188";
const DEFAULT_WIDTH = Number.parseInt(process.env.COMFYUI_WIDTH || "1024", 10);
const DEFAULT_HEIGHT = Number.parseInt(process.env.COMFYUI_HEIGHT || "1024", 10);
const DEFAULT_STEPS = Number.parseInt(process.env.COMFYUI_STEPS || "4", 10);
const UNET_NAME = process.env.COMFYUI_UNET || "flux1-schnell-fp8.safetensors";
const CLIP1_NAME = process.env.COMFYUI_CLIP1 || "t5xxl_fp8_e4m3fn.safetensors";
const CLIP2_NAME = process.env.COMFYUI_CLIP2 || "clip_l.safetensors";
const VAE_NAME = process.env.COMFYUI_VAE || "ae.safetensors";

/**
 * Generates an image via a local ComfyUI instance running FLUX.1-schnell
 * and saves it to disk.
 *
 * @param {string} prompt - The text prompt.
 * @param {string} outputImagePath - The absolute file path for the output image.
 * @param {object} [options] - Optional generation settings.
 * @param {number} [options.width] - Image width in pixels.
 * @param {number} [options.height] - Image height in pixels.
 * @param {number} [options.steps] - Number of diffusion steps (default 4 for schnell).
 * @param {number} [options.seed] - Seed for reproducible output.
 * @returns {Promise<void>} Resolves when the image is written to disk.
 */
async function generateImageFromPrompt(prompt, outputImagePath, options = {}) {
  const width = options.width || DEFAULT_WIDTH;
  const height = options.height || DEFAULT_HEIGHT;
  const steps = options.steps || DEFAULT_STEPS;
  const seed = options.seed !== undefined ? options.seed : Math.floor(Math.random() * 999999999);
  const clientId = crypto.randomUUID();

  const workflow = buildFluxWorkflow({ prompt, width, height, steps, seed });

  const imageStartedAt = Date.now();
  const heartbeat = setInterval(() => {
    const elapsedSeconds = Math.floor((Date.now() - imageStartedAt) / 1000);
    logger.info(
      "images",
      `Still generating '${path.basename(outputImagePath)}'... ${elapsedSeconds}s elapsed`
    );
  }, 15000);

  try {
    const submitResponse = await postJson(`${COMFYUI_BASE_URL}/prompt`, {
      client_id: clientId,
      prompt: workflow
    });

    if (submitResponse.error || Object.keys(submitResponse.node_errors || {}).length > 0) {
      const nodeErrs = Object.entries(submitResponse.node_errors || {})
        .map(([node, info]) => `${node}: ${info.errors.map(e => e.details).join(", ")}`)
        .join(" | ");
      throw new Error(
        `ComfyUI rejected the workflow ? ${submitResponse.error?.message || "validation failed"}. ${nodeErrs}`
      );
    }

    const promptId = submitResponse.prompt_id;

    if (!promptId) {
      throw new Error(`ComfyUI did not return a prompt_id. Response: ${JSON.stringify(submitResponse)}`);
    }

    const imageInfo = await pollForOutput(promptId);
    await downloadImage(imageInfo, outputImagePath);
  } finally {
    clearInterval(heartbeat);
  }
}

function buildFluxWorkflow({ prompt, width, height, steps, seed }) {
  return {};
}
