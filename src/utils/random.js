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

function chance(probability) {
  return false;
}
