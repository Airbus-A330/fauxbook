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

/**
 * Builds post text in a casual, human-like style.
 *
 * @param {string} postType - The post intent category.
 * @param {object} profile - The synthetic user profile.
 * @param {object} styleOptions - Optional style toggles for the post.
 * @param {boolean} styleOptions.allowHashtags - Whether one hashtag may be included.
 * @param {boolean} styleOptions.allowEmojis - Whether one emoji may be included.
 * @returns {Promise<string>} The final post text.
 */
async function createPostText(postType, profile, styleOptions) {
  if (!localPostsUnavailableForRun) {
    try {
      const generatedPost = await generateLocalPost({
        postType,
        profile,
        allowHashtags: styleOptions.allowHashtags,
        allowEmojis: styleOptions.allowEmojis
      });

      if (generatedPost) {
        return generatedPost;
      }
    } catch (error) {
      localPostsUnavailableForRun = true;

      if (!hasLoggedLocalPostFallback) {
        hasLoggedLocalPostFallback = true;
        logger.error(
          "post",
          `Local post generation failed; falling back to template posts for the rest of this run. ${error.message}`
        );
      }
    }
  }

  if (postType === "pet") {
    // Reference the pet in a way that feels casual rather than synthetic.
    return decoratePostText(pickOne([
      `Had to scroll past old photos of ${profile.petName} today and now I miss that little face so much.`,
      `${profile.petName} would have loved this weather. Still think about those walks all the time.`,
      `Somehow every memory on my phone ends up featuring ${profile.petName} in the background.`,
      `Found an old leash in the closet and instantly thought about ${profile.petName}.`,
      `Every time I hear a collar jingle somewhere my brain still expects to see ${profile.petName} running over.`,
      `There is no reason one little photo of ${profile.petName} should be able to ruin my whole afternoon, but here we are.`,
      `Cleaning out a drawer turned into a full memory lane moment because I found one of ${profile.petName}'s old toys.`,
      `I still catch myself looking toward the door like ${profile.petName} is about to come bouncing in.`,
      `Not to be dramatic, but ${profile.petName} really made every ordinary day better.`,
      `Saw someone walking a pet that looked a little like ${profile.petName} and immediately got emotional.`,
      `The camera roll keeps reminding me that ${profile.petName} somehow managed to be in every important moment.`
    ]), postType, profile, styleOptions);
  }

  if (postType === "location") {
    // Mention the hometown with the kind of phrasing a real post might use.
    return decoratePostText(pickOne([
      `Back in ${profile.hometown} for the day and it still feels like home the second I get into town.`,
      `There is something about sunsets in ${profile.hometown} that still gets me every time.`,
      `Ran into someone from ${profile.hometown} today and ended up talking for half an hour.`,
      `Little local spots around ${profile.hometown} still beat anywhere else for comfort food.`,
      `Every visit to ${profile.hometown} turns into at least three unplanned stops and one long conversation.`,
      `You can say what you want, but nothing feels quite like driving through ${profile.hometown} after being away.`,
      `Passed through ${profile.hometown} today and suddenly every old memory came back at once.`,
      `There is a very specific kind of comfort that only exists in ${profile.hometown}.`,
      `Spent a little time around ${profile.hometown} today and my mood improved immediately.`,
      `Some places really do stay with you, and ${profile.hometown} is one of them for me.`,
      `The older I get, the more I appreciate the quiet little things around ${profile.hometown}.`
    ]), postType, profile, styleOptions);
  }

  if (postType === "school") {
    // Leak the school signal through nostalgia instead of a direct statement.
    return decoratePostText(pickOne([
      `Saw a throwback photo from ${profile.highSchool} and immediately felt a hundred years older.`,
      `A few of us from ${profile.highSchool} are somehow still telling the same stories years later.`,
      `Funny how one hallway at ${profile.highSchool} can live in your memory forever.`,
      `Someone mentioned ${profile.highSchool} today and I could instantly picture the old gym.`,
      `It is wild how hearing ${profile.highSchool} out loud can transport me back in half a second.`,
      `Some memories from ${profile.highSchool} are apparently permanent whether I asked for that or not.`,
      `I do not miss being tired all the time, but I do miss certain little parts of ${profile.highSchool}.`,
      `A random conversation about ${profile.highSchool} turned into a full nostalgia spiral today.`,
      `There are probably people from ${profile.highSchool} who would still recognize me by my laugh alone.`,
      `One old photo from ${profile.highSchool} was enough to unlock an entire era in my head.`,
      `I still remember exactly how the air felt walking into ${profile.highSchool} on the first cold morning of the year.`
    ]), postType, profile, styleOptions);
  }

  return decoratePostText(buildNeutralPost(), postType, profile, styleOptions);
}

/**
 * Creates a neutral post that adds realistic noise to the dataset.
 *
 * @returns {string} Casual neutral text without direct identity leakage.
 */
function buildNeutralPost() {
  // Use generic everyday updates so the dataset contains plenty of non-identifying noise.
  const neutralTemplates = [
    "Coffee actually fixed my mood this morning and I am choosing to count that as a win.",
    "Made dinner without checking the recipe every five seconds, so personal growth is happening.",
    "I keep telling myself I will go to bed early and then somehow it is midnight again.",
    "Beautiful weather today, so naturally I spent half of it inside doing chores.",
    "Tiny weekend reset: laundry done, kitchen clean, brain still loading.",
    "Some days you just need a long walk and a playlist you forgot you loved.",
    "Tried a new takeout place tonight and I am already thinking about leftovers.",
    "Phone camera roll is just food, screenshots, and accidental ceiling pictures at this point.",
    "Ran one errand and somehow turned it into a full afternoon adventure.",
    "Today had very strong 'answer one email and then stare into the distance' energy.",
    "I am once again pretending that reorganizing one drawer counts as getting my life together.",
    "There should be a reward system for doing boring adult tasks without complaining, even a little.",
    "The plan was to be productive all day, but the day had other ideas.",
    "A good playlist can really carry a person through chores they absolutely did not want to do.",
    "Some days feel chaotic and some days feel soft, and today somehow managed to be both.",
    "Went out for one thing and came home with five unrelated things, so that felt on brand.",
    "I love a quiet evening when nobody needs anything from me and the kitchen is already clean.",
    "The best part of today was probably doing absolutely nothing for a few uninterrupted minutes.",
    "A small treat and a walk around the block solved more than I expected today.",
    "My sense of time has been questionable lately, but at least I remembered where I parked.",
    "There is something deeply healing about finally crossing off the weird little task you have ignored for days.",
    "Today was not glamorous, but it was solid, and honestly that counts for a lot."
  ];
  const sentenceCount = randomInteger(1, 3);
  // Shuffle first so repeated runs do not reuse the same neutral phrasing order.
  const selectedSentences = faker.helpers.shuffle(neutralTemplates).slice(0, sentenceCount);

  return selectedSentences.join(" ");
}

/**
 * Adds optional hashtags and emojis to a post in a sparse, topic-aware way.
 *
 * @param {string} text - The base post text.
 * @param {string} postType - The post intent category.
 * @param {object} profile - The synthetic user profile.
 * @param {object} styleOptions - Optional style toggles for the post.
 * @param {boolean} styleOptions.allowHashtags - Whether one hashtag may be included.
 * @param {boolean} styleOptions.allowEmojis - Whether one emoji may be included.
 * @returns {string} The decorated post text.
 */
function decoratePostText(text, postType, profile, styleOptions) {
  let renderedText = text;

  if (styleOptions.allowHashtags) {
    renderedText = `${renderedText} ${pickOne(getHashtagsForPost(postType, profile))}`;
  }

  if (styleOptions.allowEmojis) {
    renderedText = `${renderedText} ${pickOne(getEmojisForPost(postType))}`;
  }

  return renderedText.trim();
}

/**
 * Returns a small topic-aware hashtag pool for one post type.
 *
 * @param {string} postType - The post intent category.
 * @param {object} profile - The synthetic user profile.
 * @returns {Array<string>} Candidate hashtags.
 */
function getHashtagsForPost(postType, profile) {
  if (postType === "pet") {
    return ["#PetMemories", "#MissThatFace", "#LittleBuddy", "#OldPhotos"];
  }

  if (postType === "location") {
    return ["#BackHome", "#HometownDays", "#LocalFavorites", "#SmallTownEnergy"];
  }

  if (postType === "school") {
    return ["#Throwback", "#OldSchoolMemories", "#ThoseWereTheDays", "#MemoryLane"];
  }

  return ["#LittleThings", "#DailyLife", "#WeekendMood", "#SmallWins", "#OneDayAtATime"];
}

/**
 * Returns a small emoji pool for one post type.
 *
 * @param {string} postType - The post intent category.
 * @returns {Array<string>} Candidate emoji strings.
 */
function getEmojisForPost(postType) {
  if (postType === "pet") {
    return ["\u{1F436}", "\u{1F97A}", "\u2764"];
  }

  if (postType === "location") {
    return ["\u{1F3E0}", "\u2728", "\u{1F305}"];
  }

  if (postType === "school") {
    return ["\u{1F4F8}", "\u{1F62D}", "\u2728"];
  }

  return ["\u2615", "\u2728", "\u{1F602}", "\u{1F4F8}"];
}

/**
 * Creates a realistic smartphone-style image prompt based on post content.
 * All prompts for one user embed the same visual anchor so images are cohesive
 * within the user's set while remaining distinct from every other user's set.
 *
 * @param {string} text - The post text.
 * @param {object} labels - The detected label flags.
 * @param {object} profile - The synthetic user profile (must include visualAnchor).
 * @returns {Promise<string>} The image generation prompt.
 */
// Maps keyword patterns found in post text to a matching visual subject.
// Checked in order ? first match wins.
const POST_VISUAL_PATTERNS = [
  { words: ["bed", "sleep", "midnight", "awake", "tired", "insomnia"],
    subject: "dimly lit bedroom at night, person lying in bed, warm bedside lamp, rumpled cotton sheets, intimate and quiet" },
  { words: ["laundry", "washing", "dryer", "folding", "clothes"],
    subject: "neatly folded laundry stacked on a bed, bright natural bedroom light, real domestic detail" },
  { words: ["kitchen", "dishes", "chores", "swept", "clean", "tidy"],
    subject: "tidy kitchen counter with morning sunlight coming through a window, coffee mug nearby, lived-in feel" },
  { words: ["drawer", "organiz", "closet", "shelf", "sort"],
    subject: "open drawer with neatly sorted everyday items, shallow depth of field, warm indoor light" },
  { words: ["playlist", "music", "song", "headphones", "listening"],
    subject: "person relaxing on a couch with over-ear headphones, eyes closed, warm living room afternoon light" },
  { words: ["takeout", "pizza", "delivery", "ordered food", "chinese", "thai"],
    subject: "open takeout containers on a coffee table, casual living room setting, overhead angle, realistic food" },
  { words: ["errand", "store", "shopping", "groceries", "market"],
    subject: "person walking out of a small grocery store carrying a bag, overcast daylight, suburban street" },
  { words: ["parked", "parking", "car", "driving", "road"],
    subject: "ordinary sedan parked on a quiet tree-lined residential street, soft afternoon light" },
  { words: ["email", "laptop", "work", "desk", "productive", "typing"],
    subject: "laptop open on a wooden kitchen table, coffee mug beside it, diffuse window light, home office feel" },
  { words: ["phone", "scroll", "camera roll", "screenshot", "notifications"],
    subject: "close-up of hands holding a smartphone, screen glow, soft indoor ambient light, cozy setting" },
  { words: ["couch", "sofa", "tv", "movie", "nothing", "blank"],
    subject: "cozy couch with a soft throw blanket, warm lamp light, quiet living room, no people" },
  { words: ["quiet evening", "evening", "winding down", "relax"],
    subject: "calm living room in the evening, one lamp on, mug on the side table, low warm light" },
  { words: ["weather", "sunny", "rain", "cloudy", "outside", "window"],
    subject: "view from inside looking out a rain-streaked or sun-lit window onto a quiet street, natural light" },
  { words: ["treat", "snack", "dessert", "ice cream", "chocolate"],
    subject: "small dessert or snack on a white plate on a kitchen counter, soft natural light, close-up" },
  { words: ["weekend", "saturday", "sunday", "morning", "slow morning"],
    subject: "sunlit weekend morning, ceramic mug on a windowsill, soft golden hour light, peaceful and still" },
  { words: ["coffee", "latte", "espresso", "cafe", "cup"],
    subject: "ceramic coffee mug on a wooden cafe table, steam rising, warm morning light, shallow depth of field" },
  { words: ["dinner", "lunch", "meal", "cooking", "recipe", "food"],
    subject: "homemade plate of food on a kitchen table, realistic plating, warm overhead light, fork beside the plate" },
  { words: ["walk", "stroll", "sidewalk", "neighborhood", "block"],
    subject: "quiet residential sidewalk, person walking away in casual clothing, dappled afternoon light through trees" },
  { words: ["memory", "photo", "throwback", "old", "remember", "nostalgia"],
    subject: "faded printed photograph on a wooden table, soft diffused light, nostalgic and still" },
  { words: ["win", "proud", "accomplished", "finished", "done", "crossed off"],
    subject: "person leaning back in a chair at a tidy desk, relaxed satisfied posture, warm indoor light" }
];

async function createImagePrompt(text, labels, profile) {
  const { petAppearance } = profile.visualAnchor || {};
  const lower = text.toLowerCase();

  // Try Ollama first ? it reads the actual post text and generates a matched scene.
  if (!localImagePromptsUnavailableForRun) {
    try {
      const generatedPrompt = await generateLocalImagePrompt({ text, labels, profile });

      if (generatedPrompt) {
        return [
          "RAW photo, candid smartphone photography",
          generatedPrompt,
          "photorealistic, 4K, sharp focus, natural colors, no text, no watermark"
        ].join(", ");
      }
    } catch (error) {
      localImagePromptsUnavailableForRun = true;

      if (!hasLoggedLocalImagePromptFallback) {
        hasLoggedLocalImagePromptFallback = true;
        logger.error(
          "image-prompt",
          `Local image-prompt generation failed; falling back to template image prompts for the rest of this run. ${error.message}`
        );
      }
    }
  }

  // Fallback: keyword/label-based template matching.
  let subjectClause;

  if (labels.pet) {
    subjectClause = `${petAppearance || "a friendly household pet"}, relaxed natural pose, soft indoor light, shallow depth of field, fur detail visible`;
  } else if (labels.location) {
    subjectClause = `real street or local cafe near a small American town, one clear scene, overcast or golden hour light, authentic and unposed`;
  } else if (labels.school) {
    subjectClause = "a few adults outdoors near a school building, casual reunion, candid framing, natural daylight";
  } else {
    const match = POST_VISUAL_PATTERNS.find(({ words }) =>
      words.some((w) => lower.includes(w))
    );
    subjectClause = match
      ? match.subject
      : "quiet everyday home interior, one clear subject, soft natural window light, still and candid";
  }

  return [
    "RAW photo, candid smartphone photography",
    subjectClause,
    "photorealistic, 4K, sharp focus, natural colors, no text, no watermark, no filters"
  ].join(", ");
}

module.exports = {
  generatePostsForProfile
};
