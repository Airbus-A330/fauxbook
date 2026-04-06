const { faker } = require("@faker-js/faker");
const { generateLocalBio } = require("../services/localBioGenerator");
const logger = require("../utils/logger");
let localBioUnavailableForRun = false;
let hasLoggedLocalBioFallback = false;

// Each entry describes a specific pet appearance in enough detail to keep images consistent.
const PET_APPEARANCES = [
  { species: "dog", description: "a golden retriever with warm amber fur, soft floppy ears, and a white blaze on the chest" },
  { species: "dog", description: "a black labrador with a sleek short coat, a broad forehead, and gentle brown eyes" },
  { species: "dog", description: "a white and tan beagle with long droopy ears, a brown patch around one eye, and a white-tipped tail" },
  { species: "dog", description: "a small tan chihuahua with large upright ears, a round apple-shaped head, and a narrow white stripe down the nose" },
  { species: "dog", description: "a tricolor corgi with short legs, an orange-and-white face, and large bat-like ears" },
  { species: "dog", description: "a shaggy brown-and-white border collie with a long narrow snout, bright blue eyes, and a thick wavy coat" },
  { species: "dog", description: "a slate-grey miniature schnauzer with a bushy beard, wiry eyebrows, and a compact square build" },
  { species: "dog", description: "a rust-and-black German shepherd with a deep chest, erect ears, and a long saddle-pattern coat" },
  { species: "cat", description: "an orange tabby cat with bold mackerel stripes, white paws, and bright green eyes" },
  { species: "cat", description: "a tuxedo cat with a glossy black coat, a white bib on the chest, and white-tipped feet" },
  { species: "cat", description: "a pale grey British shorthair with a dense plush coat, round amber eyes, and a broad flat face" },
  { species: "cat", description: "a calico cat with patches of orange, black, and white across the body and a small pink nose" },
  { species: "cat", description: "a seal-point Siamese with a cream body, dark chocolate face mask, vivid blue eyes, and dark ears and tail" },
  { species: "cat", description: "a fluffy Maine Coon with a tawny brown coat, a long bushy tail, tufted ears, and large golden eyes" },
  { species: "rabbit", description: "a small white rabbit with a grey-spotted back, upright ears, and pale pink eyes" },
  { species: "rabbit", description: "a lop rabbit with tan and white patches, long drooping ears, and a round fluffy body" },
  { species: "bird", description: "a bright blue and yellow parakeet with a white face, blue cheek patches, and yellow wing accents" },
  { species: "hamster", description: "a small golden hamster with a cream belly, round black eyes, and chubby cheek pouches" }
];


/**
 * Creates one synthetic user profile with realistic-looking background details.
 *
 * @param {number} userIndex - The one-based user index.
 * @returns {Promise<object>} A synthetic social media profile.
 */
async function generateProfile(userIndex) {
  // Generate names first so the rest of the profile can stay internally consistent.
  const firstName = faker.person.firstName();
  const lastName = faker.person.lastName();
  const hometown = `${faker.location.city()}, ${faker.location.state({ abbreviated: true })}`;
  const highSchool = `${faker.location.city()} ${pickHighSchoolSuffix()}`;
  const workplace = faker.datatype.boolean(0.65) ? faker.company.name() : null;
  const petName = faker.animal.petName();
  const fullName = `${firstName} ${lastName}`;
  const visualAnchor = generateVisualAnchor(userIndex);
  const bio = await createProfileBio({
    firstName,
    fullName,
    hometown,
    highSchool,
    workplace,
    petName
  });

  return {
    // Give each profile a stable synthetic identifier for downstream file names.
    user_id: `user_${userIndex}`,
    fullName,
    hometown,
    highSchool,
    workplace,
    bio,
    petName,
    visualAnchor,
    profileImageRelativePath: null
  };
}

/**
 * Builds a per-user visual anchor that keeps all images for one user cohesive
 * while ensuring each user's images are visually distinct from every other user's.
 *
 * @param {number} userIndex - The one-based user index.
 * @returns {object} A visual anchor with seed and pet appearance.
 */
function generateVisualAnchor(userIndex) {
  // Spread seeds far apart so users never share a visual style neighborhood.
  const seed = (userIndex * 73856 + 12347) % 999983;

  // Pick a pet appearance that differs per user by rotating through the pool.
  const petEntry = PET_APPEARANCES[(userIndex - 1) % PET_APPEARANCES.length];

  return {
    seed,
    petSpecies: petEntry.species,
    petAppearance: petEntry.description
  };
}

/**
 * Creates a short profile bio through local AI when available, otherwise falls back to templates.
 *
 * @param {object} profileSeed - Synthetic profile facts.
 * @returns {Promise<string>} The generated or fallback bio.
 */
async function createProfileBio(profileSeed) {
  if (localBioUnavailableForRun) {
    return createShortBio(profileSeed.firstName);
  }

  try {
    const generatedBio = await generateLocalBio({
      fullName: profileSeed.fullName,
      hometown: profileSeed.hometown,
      highSchool: profileSeed.highSchool,
      workplace: profileSeed.workplace,
      petName: profileSeed.petName
    });

    if (generatedBio) {
      return generatedBio;
    }
  } catch (error) {
    localBioUnavailableForRun = true;

    if (!hasLoggedLocalBioFallback) {
      hasLoggedLocalBioFallback = true;
      logger.error(
        "bio",
        `Local bio generation failed; falling back to template bios for the rest of this run. ${error.message}`
      );
    }
  }

  return createShortBio(profileSeed.firstName);
}

/**
 * Creates a short, casual profile bio.
 *
 * @param {string} firstName - The user's first name.
 * @returns {string} A short social media bio.
 */
function createShortBio(firstName) {
  // Keep bios short and casual so they read like ordinary social media profiles.
  const bioTemplates = [
    `${firstName} sharing little moments, local favorites, and weekend snapshots.`,
    "Trying to enjoy the everyday things and keep life simple.",
    "Coffee, family time, and way too many photos on my phone.",
    "Usually posting about food, hometown memories, and random daily wins.",
    "Keeping up with friends and documenting the small stuff.",
    `${firstName} posting bits of daily life, comfort food, and the occasional hometown thought.`,
    "Mostly here for family updates, casual photos, and everyday chaos.",
    "Collecting little memories, local recommendations, and too many camera-roll moments.",
    "Small-town nostalgia, weekend errands, and random life updates live here.",
    "Sharing ordinary days, favorite spots, and whatever is on my mind lately.",
    "Trying to slow down, stay in touch, and remember to take more pictures.",
    "Local hangouts, food photos, and tiny personal wins are basically the theme here.",
    "Equal parts daily check-in, soft nostalgia, and accidental photo dump.",
    "Mostly posting life lately: familiar places, good meals, and small happy moments.",
    "A little bit of home, a little bit of now, and a lot of everyday updates.",
    "Just keeping track of life one photo, memory, and random thought at a time."
  ];

  return faker.helpers.arrayElement(bioTemplates);
}

/**
 * Selects a natural-sounding high school suffix.
 *
 * @returns {string} A school suffix phrase.
 */
function pickHighSchoolSuffix() {
  // Mix several school name styles so the generated profiles do not feel uniform.
  return faker.helpers.arrayElement([
    "High School",
    "Central High",
    "West High School",
    "Northview High School",
    "Academy"
  ]);
}

module.exports = {
  generateProfile
};
