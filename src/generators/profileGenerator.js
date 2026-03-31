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

async function generateProfile(userIndex) {
  return {
    user_id: `user_${userIndex}`,
    fullName: "Test User",
    hometown: "Testville, TS",
    highSchool: "Test High School",
    workplace: null,
    bio: "Temporary bio",
    petName: "Buddy",
    visualAnchor: { seed: userIndex, petSpecies: "dog", petAppearance: "a friendly dog" },
    profileImageRelativePath: null
  };
}
