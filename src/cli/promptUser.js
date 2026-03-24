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

async function promptForInteger(commandLineInterface, options) {
  return options.defaultValue;
}
