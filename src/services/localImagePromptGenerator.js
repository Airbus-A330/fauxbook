const { ensureModelAvailable, generateText, ollamaSettings } = require("./localOllamaClient");

const LOCAL_IMAGE_PROMPTS_ENABLED = parseBooleanEnv(
  process.env.LOCAL_IMAGE_PROMPTS_ENABLED,
  true
);
const LOCAL_IMAGE_PROMPT_MODEL = process.env.LOCAL_IMAGE_PROMPT_MODEL || "llama3.2:3b";
let availabilityPromise = null;

/**
 * Generates a concise Stable Diffusion prompt for a synthetic post image.
 *
 * @param {object} options - Image prompt generation context.
 * @param {string} options.text - The generated post text.
 * @param {object} options.labels - The detected label flags.
 * @param {object} options.profile - The synthetic profile.
 * @returns {Promise<string|null>} The generated prompt or null when disabled.
 */
async function generateLocalImagePrompt(options) {
  if (!LOCAL_IMAGE_PROMPTS_ENABLED) {
    return null;
  }

  await canGenerateLocalImagePrompts();

  const rawText = await generateText({
    model: LOCAL_IMAGE_PROMPT_MODEL,
    prompt: buildImagePromptPrompt(options),
    generationOptions: {
      temperature: 0.55,
      top_p: 0.9
    }
  });

  return normalizeImagePrompt(rawText);
}

/**
 * Verifies whether the configured local image-prompt model is available.
 *
 * @returns {Promise<void>} Resolves when the model is available.
 */
async function canGenerateLocalImagePrompts() {
  if (!LOCAL_IMAGE_PROMPTS_ENABLED) {
    return;
  }

  if (!availabilityPromise) {
    availabilityPromise = ensureModelAvailable(LOCAL_IMAGE_PROMPT_MODEL).catch((error) => {
      availabilityPromise = null;
      throw error;
    });
  }

  await availabilityPromise;
}

/**
 * Builds the Ollama prompt for a concise Stable Diffusion image prompt.
 *
 * @param {object} options - Image prompt generation context.
 * @returns {string} Prompt for the local Ollama model.
 */
function buildImagePromptPrompt(options) {
  const topicHint = options.labels.pet
    ? `The image must show: ${options.profile.visualAnchor?.petAppearance || "a household pet"}, relaxed and natural.`
    : options.labels.location
      ? `The image must show: a real-looking outdoor scene that matches the post — street, pier, park, cafe, or neighborhood near ${options.profile.hometown}.`
      : options.labels.school
        ? `The image must show: an outdoor scene near a school or campus, nostalgic and candid.`
        : "The image must show: the specific everyday scene described in the post — match it closely.";

  return [
    "Write a photorealistic image prompt that directly matches what is described in the post below.",
    "The prompt is for FLUX, a high-quality photorealistic image model.",
    "Rules:",
    "- 15 to 25 words maximum",
    "- Comma-separated visual phrases only",
    "- Describe the exact location, subject, and lighting visible in the scene",
    "- Be specific: 'wooden pier at sunset, fishing nets, saltwater mist' not 'outdoor scene'",
    "- Do not add quality words, camera names, or any explanation",
    "- Return the prompt only, nothing else",
    "",
    `Post: "${options.text}"`,
    "",
    topicHint
  ].join("\n");
}

/**
 * Normalizes a generated Stable Diffusion prompt into one short line.
 *
 * @param {string} rawText - The raw model output.
 * @returns {string} The cleaned prompt.
 */
function normalizeImagePrompt(rawText) {
  return rawText
    .replace(/\r?\n+/g, " ")
    .replace(/^["'\-\s]+|["'\s]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Parses a boolean-like environment variable with a default fallback.
 *
 * @param {string|undefined} rawValue - The raw environment variable value.
 * @param {boolean} fallbackValue - The default when unset.
 * @returns {boolean} Parsed boolean value.
 */
function parseBooleanEnv(rawValue, fallbackValue) {
  if (!rawValue) {
    return fallbackValue;
  }

  return ["true", "1", "yes", "y", "on"].includes(rawValue.trim().toLowerCase());
}

module.exports = {
  generateLocalImagePrompt,
  canGenerateLocalImagePrompts,
  localImagePromptSettings: {
    enabled: LOCAL_IMAGE_PROMPTS_ENABLED,
    model: LOCAL_IMAGE_PROMPT_MODEL,
    ollamaUrl: ollamaSettings.url
  }
};
