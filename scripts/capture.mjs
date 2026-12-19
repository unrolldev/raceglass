import { chromium } from "@playwright/test";
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  page.on("pageerror", console.error);
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(process.env.DEMO_URL || "http://127.0.0.1:4173/");
    await page.getByText("Race detected").waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: "docs/raceglass-" + width + ".png",
      fullPage: true,
    });
  }
} finally {
  await browser.close();
}
