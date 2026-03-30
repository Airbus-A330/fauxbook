const fs = require("fs/promises");
const path = require("path");
const puppeteer = require("puppeteer");

/**
 * Converts an HTML file into a PDF using Puppeteer.
 *
 * @param {string} inputHtmlPath - The absolute HTML input path.
 * @param {string} outputPdfPath - The absolute PDF output path.
 * @returns {Promise<void>} Resolves when the PDF is written.
 */
async function exportHtmlToPdf(inputHtmlPath, outputPdfPath) {
  // Launch a headless browser because Puppeteer already knows how to paginate HTML cleanly.
  const browser = await launchBrowser();

  try {
    // Open the local file URL directly so the rendered HTML matches the saved artifact.
    const page = await browser.newPage();
    const fileUrl = `file:///${inputHtmlPath.replace(/\\/g, "/")}`;

    await page.goto(fileUrl, {
      waitUntil: "networkidle0"
    });

    // Print the page with backgrounds enabled to preserve the visual design.
    await page.pdf({
      path: outputPdfPath,
      format: "A4",
      printBackground: true,
      margin: {
        top: "16px",
        right: "16px",
        bottom: "16px",
        left: "16px"
      }
    });
  } finally {
    await browser.close();
  }
}

/**
 * Launches the browser used for PDF export.
 *
 * @returns {Promise<import('puppeteer').Browser>} The active browser instance.
 */
async function launchBrowser() {
  const executablePath = await resolveBrowserExecutablePath();

  return puppeteer.launch({
    headless: true,
    executablePath
  });
}

/**
 * Resolves a working Chromium-compatible browser path for Puppeteer.
 *
 * @returns {Promise<string|undefined>} The browser executable path, if one is found.
 */
async function resolveBrowserExecutablePath() {
  const envConfiguredPath = process.env.PUPPETEER_EXECUTABLE_PATH;

  if (await fileExists(envConfiguredPath)) {
    return envConfiguredPath;
  }

  const puppeteerPath = getSafePuppeteerExecutablePath();

  if (await fileExists(puppeteerPath)) {
    return puppeteerPath;
  }

  const cachedChromePaths = [
    path.join(
      process.env.USERPROFILE || "",
      ".cache",
      "puppeteer",
      "chrome",
      "win64-146.0.7680.153",
      "chrome-win64",
      "chrome.exe"
    ),
    path.join(
      process.env.USERPROFILE || "",
      ".cache",
      "puppeteer",
      "chrome",
      "win64-130.0.6723.58",
      "chrome-win64",
      "chrome.exe"
    ),
    path.join(
      process.env.USERPROFILE || "",
      ".cache",
      "puppeteer",
      "chrome",
      "win64-126.0.6478.126",
      "chrome-win64",
      "chrome.exe"
    ),
    path.join(
      process.env.USERPROFILE || "",
      ".cache",
      "puppeteer",
      "chrome",
      "win64-1108766",
      "chrome-win",
      "chrome.exe"
    ),
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe"
  ];

  for (const candidatePath of cachedChromePaths) {
    if (await fileExists(candidatePath)) {
      return candidatePath;
    }
  }

  return undefined;
}

/**
 * Safely asks Puppeteer for its computed executable path.
 *
 * @returns {string|undefined} The Puppeteer-managed browser path when available.
 */
function getSafePuppeteerExecutablePath() {
  try {
    return puppeteer.executablePath();
  } catch (error) {
    return undefined;
  }
}

/**
 * Checks whether a file exists on disk.
 *
 * @param {string|undefined} filePath - The path to test.
 * @returns {Promise<boolean>} True when the file exists.
 */
async function fileExists(filePath) {
  if (!filePath) {
    return false;
  }

  try {
    await fs.access(filePath);
    return true;
  } catch (error) {
    return false;
  }
}

/**
 * Verifies whether Puppeteer can launch successfully in the current environment.
 *
 * @returns {Promise<void>} Resolves when launch succeeds.
 */
async function canLaunch() {
  const browser = await launchBrowser();

  await browser.close();
}

exportHtmlToPdf.canLaunch = canLaunch;

module.exports = {
  exportHtmlToPdf
};
