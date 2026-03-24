const readline = require("readline/promises");
const { stdin: input, stdout: output } = require("node:process");
const { DEFAULT_GENERATION_OPTIONS } = require("../config/defaults");

async function promptForGenerationOptions() {
  return { ...DEFAULT_GENERATION_OPTIONS };
}
