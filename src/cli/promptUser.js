const readline = require("readline/promises");
const { stdin: input, stdout: output } = require("node:process");
const { DEFAULT_GENERATION_OPTIONS } = require("../config/defaults");

/**
 * Prompts the user for all dataset generation settings.
 *
 * @returns {Promise<object>} The validated generation settings.
 */
async function promptForGenerationOptions() {
  // Keep the CLI interactive state isolated to a single readline instance.
  const commandLineInterface = readline.createInterface({ input, output });

  try {
    // Show a simple header so the user knows the generator has started.
    console.log("Synthetic Social Dataset Generator");
    console.log("----------------------------------");

    // Ask for the core scale of the dataset first.
    const numberOfUsers = await promptForInteger(commandLineInterface, {
      label: "Number of users to generate",
      defaultValue: DEFAULT_GENERATION_OPTIONS.numberOfUsers,
      minimumValue: 1,
      maximumValue: 100
    });

    // Collect the lower bound before asking for the upper bound that depends on it.
    const minimumPostsPerUser = await promptForInteger(commandLineInterface, {
      label: "Minimum posts per user",
      defaultValue: DEFAULT_GENERATION_OPTIONS.minimumPostsPerUser,
      minimumValue: 1,
      maximumValue: 100
    });

    // Constrain the maximum so the generated range always stays valid.
    const maximumPostsPerUser = await promptForInteger(commandLineInterface, {
      label: "Maximum posts per user",
      defaultValue: DEFAULT_GENERATION_OPTIONS.maximumPostsPerUser,
      minimumValue: minimumPostsPerUser,
      maximumValue: 100
    });

    // Let the user decide whether the dataset should include visual assets.
    const includeImages = await promptForYesNo(commandLineInterface, {
      label: "Include images",
      defaultValue: DEFAULT_GENERATION_OPTIONS.includeImages
    });

    let imagePercentage = 0;

    if (includeImages) {
      // Only ask about image coverage when image generation is enabled.
      imagePercentage = await promptForInteger(commandLineInterface, {
        label: "Percentage of posts with images",
        defaultValue: DEFAULT_GENERATION_OPTIONS.imagePercentage,
        minimumValue: 0,
        maximumValue: 100
      });
    }

    const outputDirectoryName = await promptForText(commandLineInterface, {
      label: "Output directory name",
      defaultValue: DEFAULT_GENERATION_OPTIONS.outputDirectoryName
    });

    const includeEngagementMetrics = await promptForYesNo(commandLineInterface, {
      label: "Include engagement metrics (likes/comments)",
      defaultValue: DEFAULT_GENERATION_OPTIONS.includeEngagementMetrics
    });

    return {
      numberOfUsers,
      minimumPostsPerUser,
      maximumPostsPerUser,
      includeImages,
      imagePercentage,
      outputDirectoryName,
      includeEngagementMetrics
    };
  } finally {
    commandLineInterface.close();
  }
}

/**
 * Prompts for a whole number within a specific range.
 *
 * @param {readline.Interface} commandLineInterface - The active readline interface.
 * @param {object} options - Prompt configuration.
 * @param {string} options.label - The user-facing prompt label.
 * @param {number} options.defaultValue - The fallback value when the user presses enter.
 * @param {number} options.minimumValue - The minimum accepted integer.
 * @param {number} options.maximumValue - The maximum accepted integer.
 * @returns {Promise<number>} The validated integer value.
 */
async function promptForInteger(commandLineInterface, options) {
  while (true) {
    // Present the default inline so pressing Enter preserves the existing value.
    const rawAnswer = await commandLineInterface.question(
      `${options.label} [${options.defaultValue}]: `
    );

    if (rawAnswer.trim() === "") {
      return options.defaultValue;
    }

    const parsedValue = Number.parseInt(rawAnswer, 10);

    if (Number.isNaN(parsedValue)) {
      console.log("Please enter a valid whole number.");
      continue;
    }

    if (parsedValue < options.minimumValue || parsedValue > options.maximumValue) {
      console.log(
        `Please enter a value between ${options.minimumValue} and ${options.maximumValue}.`
      );
      continue;
    }

    return parsedValue;
  }
}

/**
 * Prompts for a yes or no answer and returns a boolean.
 *
 * @param {readline.Interface} commandLineInterface - The active readline interface.
 * @param {object} options - Prompt configuration.
 * @param {string} options.label - The user-facing prompt label.
 * @param {boolean} options.defaultValue - The fallback value when the user presses enter.
 * @returns {Promise<boolean>} The validated boolean answer.
 */
async function promptForYesNo(commandLineInterface, options) {
  // Render the default as a human-friendly yes/no label.
  const defaultLabel = options.defaultValue ? "yes" : "no";

  while (true) {
    // Normalize the answer so short and long forms are treated the same.
    const rawAnswer = await commandLineInterface.question(`${options.label} [${defaultLabel}]: `);
    const normalizedAnswer = rawAnswer.trim().toLowerCase();

    if (normalizedAnswer === "") {
      return options.defaultValue;
    }

    if (["y", "yes"].includes(normalizedAnswer)) {
      return true;
    }

    if (["n", "no"].includes(normalizedAnswer)) {
      return false;
    }

    console.log("Please answer yes or no.");
  }
}

/**
 * Prompts for free text while still supporting a default value.
 *
 * @param {readline.Interface} commandLineInterface - The active readline interface.
 * @param {object} options - Prompt configuration.
 * @param {string} options.label - The user-facing prompt label.
 * @param {string} options.defaultValue - The fallback value when the user presses enter.
 * @returns {Promise<string>} The resolved text input.
 */
async function promptForText(commandLineInterface, options) {
  while (true) {
    // Let the user keep the suggested directory name by pressing Enter.
    const rawAnswer = await commandLineInterface.question(`${options.label} [${options.defaultValue}]: `);
    const trimmedAnswer = rawAnswer.trim();

    if (trimmedAnswer === "") {
      return options.defaultValue;
    }

    // Restrict the folder name to characters that are safe and predictable on disk.
    if (!/^[a-zA-Z0-9-_]+$/.test(trimmedAnswer)) {
      console.log("Use only letters, numbers, hyphens, or underscores for the directory name.");
      continue;
    }

    return trimmedAnswer;
  }
}

module.exports = {
  promptForGenerationOptions
};
