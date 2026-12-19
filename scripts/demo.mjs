// Record the real production UI. Only the captions and focus rings are added.
import { chromium } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const browser = await chromium.launch();
const size = { width: 1440, height: 980 };
const context = await browser.newContext({
  viewport: size,
  recordVideo: { dir: mkdtempSync(join(tmpdir(), "raceglass-")), size },
});
const page = await context.newPage();
const video = page.video();
const pause = (n) => page.waitForTimeout(n);
const click = async (text) => {
  const target = page.getByText(text, { exact: true });
  await target.evaluate((el) => (el.style.boxShadow = "0 0 0 5px #ffae36"));
  await pause(560);
  await target.evaluate((el) => (el.style.boxShadow = ""));
  await target.click();
};
async function caption(text) {
  await page.evaluate((t) => {
    document.querySelectorAll(".video-caption").forEach((el) => el.remove());
    const el = document.createElement("div");
    el.className = "video-caption";
    el.style.cssText =
      "position:fixed;inset:auto 0 0;background:#141d36;color:#fff;padding:22px;text-align:center;font-size:23px;font-weight:700;letter-spacing:-.3px;z-index:99";
    el.textContent = t;
    (document.querySelector("dialog[open]") || document.body).append(el);
  }, text);
}
try {
  await page.goto(process.env.DEMO_URL || "http://127.0.0.1:4173/");
  await page.getByText("Race detected").waitFor();
  await page.evaluate(() => document.fonts.ready);
  await caption(
    "Two people have tickets for seat 12A. The database never went below zero.",
  );
  await pause(3400);
  await click("Replay");
  await caption(
    "Both requests read one seat. Each writes zero and confirms a booking.",
  );
  await pause(6200);
  await click("Isolate the critical swap");
  await caption(
    "One swap decides the outcome. Did B read before or after A wrote?",
  );
  await pause(4800);
  await page.keyboard.press("Escape");
  await caption("Check the same order against a real SQLite database.");
  await pause(1200);
  await click("View SQL");
  await page.getByText("SQLite matched all 6 steps").waitFor();
  await caption(
    "The last two writes each changed one row. Both callers reported success.",
  );
  await pause(4400);
  await click("Atomic fix");
  await caption(
    "The fix checks stock inside the update. B changes zero rows and gets no ticket.",
  );
  await pause(4700);
  await page.keyboard.press("Escape");
  await caption("Check every legal order of the same six steps.");
  await click("Apply atomic fix");
  await caption("18 failures drop to zero. All 20 orderings pass.");
  await pause(3600);
  await click("Export test");
  await caption(
    "Take the regression into CI with a standalone Python test and separate SQLite connections.",
  );
  await pause(3600);
  await click("Download .py");
  await pause(900);
  await page.keyboard.press("Escape");
  await caption("Raceglass     /     unrolldev.github.io/raceglass");
  await pause(2500);
} finally {
  await context.close();
  await browser.close();
}
execFileSync("ffmpeg", [
  "-loglevel",
  "error",
  "-y",
  "-i",
  await video.path(),
  "-vcodec",
  "libx264",
  "-pix_fmt",
  "yuv420p",
  "-crf",
  "17",
  "-movflags",
  "+faststart",
  "raceglass-demo.mp4",
]);
