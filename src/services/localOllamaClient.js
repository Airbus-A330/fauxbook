const DEFAULT_OLLAMA_URL = process.env.LOCAL_OLLAMA_URL || "http://127.0.0.1:11434";

/**
 * Fetches the available Ollama models from the configured local server.
 *
 * @returns {Promise<Array<string>>} Installed Ollama model names.
 */
async function listModels() {
  const response = await fetch(`${DEFAULT_OLLAMA_URL}/api/tags`);

  if (!response.ok) {
    throw new Error(`Ollama tags request failed with ${response.status} ${response.statusText}`);
  }

  const payload = await response.json();
  const models = Array.isArray(payload.models) ? payload.models : [];

  return models.map((model) => model.name).filter(Boolean);
}

async function ensureModelAvailable(modelName) {
  return;
}
