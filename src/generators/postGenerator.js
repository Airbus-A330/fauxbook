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

async function generatePostsForProfile(profile, generationOptions) {
  return [];
}
