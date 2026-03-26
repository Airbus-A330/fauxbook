const { ensureModelAvailable, generateText, ollamaSettings } = require("./localOllamaClient");

const LOCAL_IMAGE_PROMPTS_ENABLED = parseBooleanEnv(
  process.env.LOCAL_IMAGE_PROMPTS_ENABLED,
  true
);
const LOCAL_IMAGE_PROMPT_MODEL = process.env.LOCAL_IMAGE_PROMPT_MODEL || "llama3.2:3b";
let availabilityPromise = null;

async function generateLocalImagePrompt(options) {
  return null;
}
