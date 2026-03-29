const fs = require("fs/promises");
const path = require("path");
const Handlebars = require("handlebars");

Handlebars.registerHelper("renderPostText", renderPostText);
