const { ensureModelAvailable, generateText, ollamaSettings } = require("./localOllamaClient");

const LOCAL_BIO_ENABLED = parseBooleanEnv(process.env.LOCAL_BIO_ENABLED, true);
const LOCAL_BIO_MODEL = process.env.LOCAL_BIO_MODEL || "llama3.2:3b";
let availabilityPromise = null;

/**
 * Generates a short synthetic bio through a local Ollama model.
 *
 * @param {object} profileSeed - Synthetic attributes used to condition the bio.
 * @param {string} profileSeed.fullName - Synthetic full name.
 * @param {string} profileSeed.hometown - Synthetic hometown.
 * @param {string|null} profileSeed.workplace - Synthetic workplace.
 * @param {string} profileSeed.highSchool - Synthetic high school.
 * @param {string} profileSeed.petName - Synthetic pet name.
 * @returns {Promise<string|null>} Generated bio text, or null when disabled.
 */
async function generateLocalBio(profileSeed) {
  if (!LOCAL_BIO_ENABLED) {
    return null;
  }

  await canGenerateLocalBio();

  const rawText = await generateText({
    model: LOCAL_BIO_MODEL,
    prompt: buildBioPrompt(profileSeed),
    generationOptions: {
      temperature: 0.9,
      top_p: 0.95
    }
  });

  return normalizeGeneratedText(rawText);
}

/**
 * Verifies whether the configured bio model is available.
 *
 * @returns {Promise<void>} Resolves when the local bio model is available.
 */
async function canGenerateLocalBio() {
  if (!LOCAL_BIO_ENABLED) {
    return;
  }

  if (!availabilityPromise) {
    availabilityPromise = ensureModelAvailable(LOCAL_BIO_MODEL).catch((error) => {
      availabilityPromise = null;
      throw error;
    });
  }

  await availabilityPromise;
}

/**
 * Builds the Ollama prompt for a short, leaky synthetic bio.
 *
 * @param {object} profileSeed - Synthetic profile attributes.
 * @returns {string} The prompt text.
 */
function buildBioPrompt(profileSeed) {
  const workplaceLine = profileSeed.workplace
    ? `- workplace: ${profileSeed.workplace}`
    : "- workplace: none listed";

  return [
    "Write one short social media bio for a fully synthetic person.",
    "The tone should feel casual and human, not robotic.",
    "Subtly leak one or two personal clues, but do not list every fact directly.",
    "Keep it to one sentence under 28 words.",
    "Do not use labels, bullet points, or quotation marks.",
    "Add emojis if it fits the style, but don't force them in.",
    "",
    "Synthetic profile facts:",
    `- name: ${profileSeed.fullName}`,
    `- hometown: ${profileSeed.hometown}`,
    `- high school: ${profileSeed.highSchool}`,
    workplaceLine,
    `- pet name: ${profileSeed.petName}`
  ].join("\n");
}

/**
 * Cleans a generated one-line bio.
 *
 * @param {string} rawText - Raw model output.
 * @returns {string} Normalized bio text.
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
  generateLocalBio,
  canGenerateLocalBio,
  localBioSettings: {
    enabled: LOCAL_BIO_ENABLED,
    model: LOCAL_BIO_MODEL,
    ollamaUrl: ollamaSettings.url
  }
};
