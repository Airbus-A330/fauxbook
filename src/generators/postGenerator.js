const { faker } = require("@faker-js/faker");
const { createLabelsFromText } = require("../utils/labels");
const { randomInteger, chance, pickOne } = require("../utils/random");
const { formatRelativeTimeFromDate } = require("../utils/time");
const { generateLocalPost } = require("../services/localPostGenerator");
const { generateLocalImagePrompt } = require("../services/localImagePromptGenerator");
const logger = require("../utils/logger");
