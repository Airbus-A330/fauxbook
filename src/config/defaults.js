/**
 * Default values used by the CLI prompts.
 */
const DEFAULT_GENERATION_OPTIONS = {
  numberOfUsers: 5,
  minimumPostsPerUser: 10,
  maximumPostsPerUser: 20,
  includeImages: true,
  imagePercentage: 35,
  outputDirectoryName: "dataset",
  includeEngagementMetrics: true
};

module.exports = {
  DEFAULT_GENERATION_OPTIONS
};
