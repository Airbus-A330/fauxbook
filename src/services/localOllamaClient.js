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

/**
 * Verifies whether the named Ollama model is available locally.
 *
 * @param {string} modelName - The model name to check.
 * @returns {Promise<void>} Resolves when the model is available.
 */
async function ensureModelAvailable(modelName) {
  const modelNames = await listModels();

  if (!modelNames.includes(modelName)) {
    throw new Error(
      `Ollama is reachable, but model '${modelName}' is not installed. Available models: ${modelNames.join(", ") || "none"}`
    );
  }
}

/**
 * Generates a response from a local Ollama model using the HTTP API directly.
 *
 * @param {object} options - The generation request.
 * @param {string} options.model - The Ollama model name.
 * @param {string} options.prompt - The generation prompt.
 * @param {object} [options.generationOptions] - Optional Ollama generation parameters.
 * @returns {Promise<string>} The generated text response.
 */
async function generateText(options) {
  const response = await fetch(`${DEFAULT_OLLAMA_URL}/api/generate`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: options.model,
      prompt: options.prompt,
      stream: false,
      options: options.generationOptions || {}
    })
  });

  if (!response.ok) {
    throw new Error(`Ollama generate request failed with ${response.status} ${response.statusText}`);
  }

  const payload = await response.json();
  const generatedText = typeof payload.response === "string" ? payload.response.trim() : "";

  if (!generatedText) {
    throw new Error("Ollama returned an empty response.");
  }

  return generatedText;
}

module.exports = {
  listModels,
  ensureModelAvailable,
  generateText,
  ollamaSettings: {
    url: DEFAULT_OLLAMA_URL
  }
};
