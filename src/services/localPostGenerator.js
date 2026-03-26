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

/**
 * Builds the Ollama prompt for one social post.
 *
 * @param {object} options - Post generation context.
 * @returns {string} The prompt text.
 */
function buildPostPrompt(options) {
  const workplaceLine = options.profile.workplace
    ? `- workplace: ${options.profile.workplace}`
    : "- workplace: none listed";
  const postInstructions = {
    neutral:
      "Write a casual everyday post with no direct identity leakage. It can mention errands, dinner, weather, work, chores, or small daily observations.",
    pet:
      `Write a casual post that subtly references the person's pet named ${options.profile.petName} without sounding like a security-question answer.`,
    location:
      `Write a casual post that naturally references the person's hometown ${options.profile.hometown} without listing it like a profile field.`,
    school:
      `Write a nostalgic post that naturally references the person's school ${options.profile.highSchool} without sounding formal or explicit.`
  };

  return [
    "Write one synthetic Facebook post for a fully fake person.",
    postInstructions[options.postType],
    "Keep it to 1-3 short sentences.",
    "It should read like a normal personal post; informal, not a biography or summary.",
    "Avoid bullet points, quotation marks, and direct lists of facts.",
    options.allowHashtags
      ? "Optionally include one short natural hashtag if it feels organic."
      : "Do not include hashtags.",
    options.allowEmojis
      ? "Optionally include at most one emoji if it feels natural."
      : "Do not include emojis.",
    "Leak at most one personal clue unless the post type is neutral.",
    "",
    "Synthetic profile facts:",
    `- full name: ${options.profile.fullName}`,
    `- hometown: ${options.profile.hometown}`,
    `- high school: ${options.profile.highSchool}`,
    workplaceLine,
    `- pet name: ${options.profile.petName}`
  ].join("\n");
}

/**
 * Cleans a generated one-line or multi-line post.
 *
 * @param {string} rawText - Raw model output.
 * @returns {string} Normalized post text.
 */
function normalizeGeneratedText(rawText) {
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
  generateLocalPost,
  canGenerateLocalPosts,
  localPostSettings: {
    enabled: LOCAL_POSTS_ENABLED,
    model: LOCAL_POST_MODEL,
    ollamaUrl: ollamaSettings.url
  }
};
