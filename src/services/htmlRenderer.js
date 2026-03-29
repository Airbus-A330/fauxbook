const fs = require("fs/promises");
const path = require("path");
const Handlebars = require("handlebars");

Handlebars.registerHelper("renderPostText", renderPostText);

/**
 * Renders a Facebook-inspired profile feed into an HTML file.
 *
 * @param {object} options - Render configuration.
 * @param {object} options.profile - The synthetic user profile.
 * @param {Array<object>} options.posts - The user's post list.
 * @param {Array<string>} [options.generationWarnings] - Non-fatal generation warnings to show in the HTML.
 * @param {string} options.outputHtmlPath - The absolute output HTML path.
 * @returns {Promise<void>} Resolves when the HTML file is written.
 */
async function renderProfileHtml(options) {
  // Load the template and stylesheet from disk so the HTML stays editable outside code.
  const templatePath = path.resolve(__dirname, "../../templates/profile.hbs");
  const stylePath = path.resolve(__dirname, "../../templates/styles.css");
  const templateSource = await fs.readFile(templatePath, "utf8");
  const styleSource = await fs.readFile(stylePath, "utf8");
  // Inject the profile data into the compiled template before writing the final file.
  const template = Handlebars.compile(templateSource);
  const html = template({
    css: styleSource,
    profile: options.profile,
    posts: options.posts,
    generationWarnings: options.generationWarnings || []
  });

  await fs.writeFile(options.outputHtmlPath, html, "utf8");
}

function renderPostText(text) {
  return new Handlebars.SafeString(Handlebars.escapeExpression(text || ""));
}
