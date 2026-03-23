/**
 * Creates the label object for a post by checking whether profile signals appear in the text.
 *
 * @param {string} postText - The post text to inspect.
 * @param {object} profile - The synthetic user profile.
 * @returns {{pet: boolean, location: boolean, school: boolean}} Label flags for the post.
 */
function createLabelsFromText(postText, profile) {
  // Normalize the text once so the profile signal checks stay simple.
  const normalizedText = normalizeText(postText);

  return {
    // Each flag captures one identity clue that may appear in the post.
    pet: normalizedText.includes(normalizeText(profile.petName)),
    location: normalizedText.includes(normalizeText(profile.hometown)),
    school: normalizedText.includes(normalizeText(profile.highSchool))
  };
}

function normalizeText(value) {
  return String(value || "").trim().toLowerCase();
}
