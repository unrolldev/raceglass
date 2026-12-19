import { chromium } from "@playwright/test";
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  page.on("pageerror", console.error);
  for (const width of [1440, 390, 1100]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("http://127.0.0.1:4173/");
    await page.getByText("Race detected").waitFor({ timeout: 4000 });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: "/private/tmp/raceglass-" + width + ".png",
      fullPage: true,
    });
  }
} finally {
  await browser.close();
}
