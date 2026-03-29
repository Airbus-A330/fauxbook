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

async function resolveBrowserExecutablePath() {
  return undefined;
}
