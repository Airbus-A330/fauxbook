const { ensureModelAvailable, generateText, ollamaSettings } = require("./localOllamaClient");

const LOCAL_POSTS_ENABLED = parseBooleanEnv(process.env.LOCAL_POSTS_ENABLED, true);
const LOCAL_POST_MODEL = process.env.LOCAL_POST_MODEL || "llama3.2:3b";
let availabilityPromise = null;

async function generateLocalPost(options) {
  return null;
}
