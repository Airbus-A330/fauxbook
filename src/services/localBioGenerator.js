const { ensureModelAvailable, generateText, ollamaSettings } = require("./localOllamaClient");

const LOCAL_BIO_ENABLED = parseBooleanEnv(process.env.LOCAL_BIO_ENABLED, true);
const LOCAL_BIO_MODEL = process.env.LOCAL_BIO_MODEL || "llama3.2:3b";
let availabilityPromise = null;

async function generateLocalBio(profileSeed) {
  return null;
}
