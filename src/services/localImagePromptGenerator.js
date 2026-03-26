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

function buildImagePromptPrompt(options) {
  return "temporary image prompt";
}
