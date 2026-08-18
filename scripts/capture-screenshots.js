const fs = require("fs");
const path = require("path");
const puppeteer = require("puppeteer");

const BASE = "http://localhost:3000";
const OUT = path.join(__dirname, "..", "docs", "screenshots");

async function shot(page, name) {
  await page.screenshot({
    path: path.join(OUT, name),
    fullPage: true,
  });
  console.log("saved", name);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await puppeteer.launch({ headless: "new" });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });

  await page.goto(`${BASE}/`, { waitUntil: "networkidle2" });
  await shot(page, "01-home.png");

  await page.goto(`${BASE}/manual`, { waitUntil: "networkidle2" });
  await shot(page, "02-user-manual.png");

  await page.goto(`${BASE}/`, { waitUntil: "networkidle2" });
  const samplePdf = path.join(__dirname, "..", "test-sample.pdf");
  if (fs.existsSync(samplePdf)) {
    const input = await page.waitForSelector("#file-input");
    await input.uploadFile(samplePdf);
    await page.waitForFunction(
      () => {
        const status = document.getElementById("status");
        return status && !status.hidden && status.textContent.includes("Converting");
      },
      { timeout: 15000 }
    );
    await shot(page, "03-converting.png");
    await page.waitForFunction(
      () => {
        const result = document.getElementById("result");
        return result && !result.hidden;
      },
      { timeout: 30000 }
    );
    await new Promise((r) => setTimeout(r, 500));
    await shot(page, "04-conversion-done.png");
  }

  await browser.close();
})();
