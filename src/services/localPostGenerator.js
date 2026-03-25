const { ensureModelAvailable, generateText, ollamaSettings } = require("./localOllamaClient");

const LOCAL_POSTS_ENABLED = parseBooleanEnv(process.env.LOCAL_POSTS_ENABLED, true);
const LOCAL_POST_MODEL = process.env.LOCAL_POST_MODEL || "llama3.2:3b";
let availabilityPromise = null;

/**
 * Generates a short synthetic post through a local Ollama model.
 *
 * @param {object} options - Post generation context.
 * @param {string} options.postType - One of neutral, pet, location, or school.
 * @param {object} options.profile - The synthetic profile.
 * @returns {Promise<string|null>} Generated post text, or null when disabled.
 */
async function generateLocalPost(options) {
  if (!LOCAL_POSTS_ENABLED) {
    return null;
  }

  await canGenerateLocalPosts();

  const rawText = await generateText({
    model: LOCAL_POST_MODEL,
    prompt: buildPostPrompt(options),
    generationOptions: {
      temperature: 0.95,
      top_p: 0.95
    }
  });

  return normalizeGeneratedText(rawText);
}

/**
 * Verifies whether the configured local post model is available.
 *
 * @returns {Promise<void>} Resolves when the local post model is available.
 */
async function canGenerateLocalPosts() {
  if (!LOCAL_POSTS_ENABLED) {
    return;
  }

  if (!availabilityPromise) {
    availabilityPromise = ensureModelAvailable(LOCAL_POST_MODEL).catch((error) => {
      availabilityPromise = null;
      throw error;
    });
  }

  await availabilityPromise;
}

function buildPostPrompt(options) {
  return "Temporary post prompt";
}
