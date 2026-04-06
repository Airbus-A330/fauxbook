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
        `ComfyUI rejected the workflow — ${submitResponse.error?.message || "validation failed"}. ${nodeErrs}`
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

/**
 * Builds the ComfyUI API workflow for FLUX.1-schnell using separate UNET,
 * DualCLIP, and VAE loaders.
 *
 * @param {object} params - Generation parameters.
 * @returns {object} The ComfyUI prompt workflow object.
 */
function buildFluxWorkflow({ prompt, width, height, steps, seed }) {
  return {
    unet: {
      class_type: "UNETLoader",
      inputs: {
        unet_name: UNET_NAME,
        weight_dtype: "fp8_e4m3fn"
      }
    },
    clip: {
      class_type: "DualCLIPLoader",
      inputs: {
        clip_name1: CLIP1_NAME,
        clip_name2: CLIP2_NAME,
        type: "flux"
      }
    },
    vae: {
      class_type: "VAELoader",
      inputs: {
        vae_name: VAE_NAME
      }
    },
    positive: {
      class_type: "CLIPTextEncode",
      inputs: {
        clip: ["clip", 0],
        text: prompt
      }
    },
    negative: {
      class_type: "CLIPTextEncode",
      inputs: {
        clip: ["clip", 0],
        text: ""
      }
    },
    latent: {
      class_type: "EmptySD3LatentImage",
      inputs: {
        width,
        height,
        batch_size: 1
      }
    },
    sampler: {
      class_type: "KSampler",
      inputs: {
        model: ["unet", 0],
        positive: ["positive", 0],
        negative: ["negative", 0],
        latent_image: ["latent", 0],
        seed,
        steps,
        cfg: 1,
        sampler_name: "euler",
        scheduler: "simple",
        denoise: 1.0
      }
    },
    decode: {
      class_type: "VAEDecode",
      inputs: {
        samples: ["sampler", 0],
        vae: ["vae", 0]
      }
    },
    save: {
      class_type: "SaveImage",
      inputs: {
        filename_prefix: "playground",
        images: ["decode", 0]
      }
    }
  };
}

/**
 * Polls the ComfyUI history endpoint until the prompt finishes,
 * then returns the first output image descriptor.
 *
 * @param {string} promptId - The prompt ID returned by /prompt.
 * @param {number} [timeoutMs] - Maximum wait time in milliseconds (default 5 min).
 * @returns {Promise<object>} The image descriptor { filename, subfolder, type }.
 */
async function pollForOutput(promptId, timeoutMs = 300000) {
  const startedAt = Date.now();

  while (Date.now() - startedAt < timeoutMs) {
    await sleep(1000);

    const history = await getJson(`${COMFYUI_BASE_URL}/history/${promptId}`);

    if (history[promptId]) {
      const { outputs } = history[promptId];

      for (const nodeId of Object.keys(outputs)) {
        const images = outputs[nodeId].images;

        if (images && images.length > 0) {
          return images[0];
        }
      }
    }
  }

  throw new Error(`ComfyUI generation timed out after ${timeoutMs / 1000}s`);
}

/**
 * Downloads a generated image from ComfyUI's /view endpoint and saves it to disk.
 *
 * @param {object} imageInfo - The image descriptor from ComfyUI history.
 * @param {string} outputPath - The destination file path.
 * @returns {Promise<void>}
 */
function downloadImage(imageInfo, outputPath) {
  const url = `${COMFYUI_BASE_URL}/view?filename=${encodeURIComponent(imageInfo.filename)}&subfolder=${encodeURIComponent(imageInfo.subfolder || "")}&type=${imageInfo.type || "output"}`;

  return new Promise((resolve, reject) => {
    const protocol = url.startsWith("https") ? https : http;

    protocol.get(url, (response) => {
      if (response.statusCode !== 200) {
        response.resume();
        reject(new Error(`Failed to download ComfyUI output: HTTP ${response.statusCode}`));
        return;
      }

      const fileStream = fs.createWriteStream(outputPath);
      response.pipe(fileStream);
      fileStream.on("finish", resolve);
      fileStream.on("error", reject);
      response.on("error", reject);
    }).on("error", reject);
  });
}

/**
 * Posts a JSON body to a URL and returns the parsed response.
 *
 * @param {string} url - The target URL.
 * @param {object} data - The request body.
 * @returns {Promise<object>} The parsed JSON response.
 */
function postJson(url, data) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify(data);
    const urlObj = new URL(url);
    const protocol = url.startsWith("https") ? https : http;

    const request = protocol.request(
      {
        hostname: urlObj.hostname,
        port: urlObj.port,
        path: urlObj.pathname + urlObj.search,
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(body)
        }
      },
      (response) => {
        let responseBody = "";
        response.on("data", (chunk) => { responseBody += chunk; });
        response.on("end", () => {
          try {
            resolve(JSON.parse(responseBody));
          } catch {
            reject(new Error(`Could not parse ComfyUI response: ${responseBody}`));
          }
        });
      }
    );

    request.on("error", reject);
    request.write(body);
    request.end();
  });
}

/**
 * GETs a URL and returns the parsed JSON response.
 *
 * @param {string} url - The target URL.
 * @returns {Promise<object>} The parsed JSON response.
 */
function getJson(url) {
  return new Promise((resolve, reject) => {
    const protocol = url.startsWith("https") ? https : http;

    protocol.get(url, (response) => {
      let body = "";
      response.on("data", (chunk) => { body += chunk; });
      response.on("end", () => {
        try {
          resolve(JSON.parse(body));
        } catch {
          reject(new Error(`Could not parse response from ${url}: ${body}`));
        }
      });
    }).on("error", reject);
  });
}

function sleep(ms) {
  return new Promise((resolve) => { setTimeout(resolve, ms); });
}

/**
 * Verifies that ComfyUI is reachable and the required models are present.
 *
 * @returns {Promise<void>} Resolves if ComfyUI is ready, rejects otherwise.
 */
async function canGenerateImages() {
  const stats = await getJson(`${COMFYUI_BASE_URL}/system_stats`).catch(() => null);

  if (!stats || !stats.system) {
    throw new Error(
      `ComfyUI is not reachable at ${COMFYUI_BASE_URL}. Make sure ComfyUI is running.`
    );
  }
}

generateImageFromPrompt.canGenerateImages = canGenerateImages;
generateImageFromPrompt.defaultWidth = DEFAULT_WIDTH;
generateImageFromPrompt.defaultHeight = DEFAULT_HEIGHT;
generateImageFromPrompt.defaultSteps = DEFAULT_STEPS;
generateImageFromPrompt.baseUrl = COMFYUI_BASE_URL;

module.exports = {
  generateImageFromPrompt
};
