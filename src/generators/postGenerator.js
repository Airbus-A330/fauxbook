const { faker } = require("@faker-js/faker");
const { createLabelsFromText } = require("../utils/labels");
const { randomInteger, chance, pickOne } = require("../utils/random");
const { formatRelativeTimeFromDate } = require("../utils/time");
const { generateLocalPost } = require("../services/localPostGenerator");
const { generateLocalImagePrompt } = require("../services/localImagePromptGenerator");
const logger = require("../utils/logger");

const HASHTAG_PROBABILITY = 0.18;
const EMOJI_PROBABILITY = 0.28;
let localPostsUnavailableForRun = false;
let hasLoggedLocalPostFallback = false;
let localImagePromptsUnavailableForRun = false;
let hasLoggedLocalImagePromptFallback = false;

/**
 * Generates a realistic list of synthetic posts for one profile.
 *
 * @param {object} profile - The user profile used to personalize posts.
 * @param {object} generationOptions - Runtime settings from the CLI.
 * @returns {Promise<Array<object>>} The generated post list.
 */
async function generatePostsForProfile(profile, generationOptions) {
  // Pick a post count inside the configured range so each profile feels varied.
  const totalPosts = randomInteger(
    generationOptions.minimumPostsPerUser,
    generationOptions.maximumPostsPerUser
  );
  const postIndexesWithImages = selectPostIndexesWithImages(totalPosts, generationOptions);
  const posts = [];

  for (let postIndex = 1; postIndex <= totalPosts; postIndex += 1) {
    // Build each post from a timestamp, a content type, and optional image metadata.
    const timestamp = faker.date.recent({ days: 30 });
    const postType = choosePostType(postIndex, totalPosts);
    const allowHashtags = chance(HASHTAG_PROBABILITY);
    const allowEmojis = chance(EMOJI_PROBABILITY);
    const text = await createPostText(postType, profile, { allowHashtags, allowEmojis });
    const labels = createLabelsFromText(text, profile);
    const shouldIncludeImage = postIndexesWithImages.has(postIndex);
    const imagePrompt = shouldIncludeImage
      ? await createImagePrompt(text, labels, profile)
      : null;

    posts.push({
      post_id: `${profile.user_id}_post_${postIndex}`,
      text,
      imagePrompt,
      imageRelativePath: null,
      timestamp: timestamp.toISOString(),
      displayTimestamp: formatRelativeTimeFromDate(timestamp),
      likesCount: generationOptions.includeEngagementMetrics ? randomInteger(0, 420) : null,
      commentsCount: generationOptions.includeEngagementMetrics ? randomInteger(0, 65) : null,
      labels
    });
  }

  return posts.sort((leftPost, rightPost) =>
    new Date(rightPost.timestamp).getTime() - new Date(leftPost.timestamp).getTime()
  );
}

/**
 * Picks which post indexes should receive images for one profile.
 *
 * @param {number} totalPosts - The number of posts created for the profile.
 * @param {object} generationOptions - Runtime settings from the CLI.
 * @returns {Set<number>} The one-based post indexes that should receive images.
 */
function selectPostIndexesWithImages(totalPosts, generationOptions) {
  if (!generationOptions.includeImages || generationOptions.imagePercentage <= 0) {
    return new Set();
  }

  const desiredImageCount = Math.min(
    totalPosts,
    Math.round((totalPosts * generationOptions.imagePercentage) / 100)
  );

  if (desiredImageCount <= 0) {
    return new Set();
  }

  const shuffledIndexes = faker.helpers.shuffle(
    Array.from({ length: totalPosts }, (_, index) => index + 1)
  );

  return new Set(shuffledIndexes.slice(0, desiredImageCount));
}

/**
 * Selects whether a post should be neutral or leak a specific identity signal.
 *
 * @param {number} postIndex - The one-based post number.
 * @param {number} totalPosts - The total number of posts for the profile.
 * @returns {string} The selected post type.
 */
function choosePostType(postIndex, totalPosts) {
  // Bias the earliest posts toward neutral content to avoid front-loading identity clues.
  const earlyPostBias = postIndex <= Math.ceil(totalPosts / 3);

  if (earlyPostBias && chance(0.55)) {
    return "neutral";
  }

  return pickOne(["neutral", "pet", "location", "school"]);
}

async function createPostText(postType, profile, styleOptions) {
  return "Temporary post.";
}
