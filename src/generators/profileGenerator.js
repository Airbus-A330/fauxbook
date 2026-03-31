const { faker } = require("@faker-js/faker");
const { generateLocalBio } = require("../services/localBioGenerator");
const logger = require("../utils/logger");
let localBioUnavailableForRun = false;
let hasLoggedLocalBioFallback = false;
