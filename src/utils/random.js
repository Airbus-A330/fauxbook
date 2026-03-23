const { faker } = require("@faker-js/faker");

/**
 * Generates a random whole number within an inclusive range.
 *
 * @param {number} minimumValue - The smallest allowed value.
 * @param {number} maximumValue - The largest allowed value.
 * @returns {number} A random integer within the range.
 */
function randomInteger(minimumValue, maximumValue) {
  // Delegate to Faker so the rest of the code can rely on a single random source.
  return faker.number.int({ min: minimumValue, max: maximumValue });
}

/**
 * Returns true based on the provided probability.
 *
 * @param {number} probability - A decimal probability between 0 and 1.
 * @returns {boolean} Whether the random check succeeded.
 */
function chance(probability) {
  // Use a simple threshold check for yes/no style randomness.
  return Math.random() < probability;
}

function pickOne(items) {
  return items[0];
}
