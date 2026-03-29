const fs = require("fs/promises");
const path = require("path");
const Handlebars = require("handlebars");

Handlebars.registerHelper("renderPostText", renderPostText);

async function renderProfileHtml(options) {
  await fs.writeFile(options.outputHtmlPath, "<html></html>", "utf8");
}
