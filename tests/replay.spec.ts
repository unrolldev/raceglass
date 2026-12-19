import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
test.beforeEach(async ({ page }) => {
  await page.goto("./");
  await expect(page.getByText("Race detected")).toBeVisible();
});
test("critical pair, pass filter and replay controls", async ({ page }) => {
  await page.getByText("Isolate the critical swap").click();
  await expect(page.locator(".pair")).toHaveCount(2);
  await page.getByText("Open passing replay").click();
  await expect(page.getByText("Schedule passed")).toBeVisible();
  await page.getByRole("button", { name: "Passed 2", exact: true }).click();
  await expect(page.locator(".tiles button")).toHaveCount(2);
  await page.getByRole("button", { name: "Replay", exact: true }).click();
  await page.getByText("Pause", { exact: true }).click();
  await expect(page.getByLabel("Replay position")).toHaveValue("0");
  await page.getByLabel("Next step").click();
  await expect(page.getByLabel("Replay position")).toHaveValue("1");
});
test("SQL matches model before and after the patch", async ({ page }) => {
  await page.getByText("View SQL").click();
  await expect(page.getByText("SQLite matched all 6 steps")).toBeVisible();
  await expect(page.locator(".log li").last()).toContainText("2 confirmed");
  await page.getByRole("button", { name: "Atomic fix", exact: true }).click();
  await expect(page.locator(".log li").last()).toContainText("1 confirmed");
  await page.keyboard.press("Escape");
  await page.getByText("Apply atomic fix").click();
  await expect(page.getByText("Passed 20", { exact: true })).toBeVisible();
  await page.getByText("Restore original").click();
  await expect(page.getByText("Failed 18", { exact: true })).toBeVisible();
});
test("configured orders can be shared and exported", async ({ page }) => {
  await page.getByText("Configure").click();
  await page.getByText("Add request").click();
  await page.getByLabel("Initial stock").fill("3");
  await page.getByLabel("Request B quantity").fill("2");
  await page.getByText("Run simulation").click();
  await page.getByLabel("Jump to step 5").click();
  await page.getByText("Share", { exact: false }).first().click();
  const url = await page.getByLabel("Replay link").inputValue();
  await page.reload();
  await page.goto(url);
  await expect(page.getByLabel("Replay position")).toHaveValue("5");
  await expect(page.getByText("Qty 2")).toBeVisible();
  await page.getByText("Export test").click();
  const download = page.waitForEvent("download");
  await page.getByText("Download .py").click();
  const content = await readFile(await (await download).path(), "utf8");
  expect(content).toContain('ORDER = "ABCABCABC"');
  expect(content).toContain("WANTS = [1,2,1]");
});
test("invalid replay, keyboard and four-caller pagination", async ({
  page,
}) => {
  await page.goto("./#broken");
  await expect(page.getByRole("alert")).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByLabel("Replay position")).toHaveValue("5");
  await page.getByRole("heading", { name: "Double booking" }).click();
  await page.getByRole("button", { name: "API quota" }).click();
  await expect(page.getByText("369,600 orderings")).toBeVisible();
  await page.getByRole("button", { name: "Passed 24" }).click();
  await page.getByLabel("Next page").click();
  await expect(page.locator(".tiles button")).toHaveCount(4);
  await page.locator(".tiles button").last().click();
  await expect(page.getByText("Schedule passed")).toBeVisible();
});
test("phone shows every step and controls without horizontal scrolling", async ({
  page,
}) => {
  for (const width of [320, 390, 660]) {
    await page.setViewportSize({ width, height: 820 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    expect(
      await page
        .locator(".scroll")
        .evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBe(0);
    await expect(page.locator(".event")).toHaveCount(6);
  }
  await page.getByText("Apply atomic fix").click();
  await expect(page.getByText("One seat, one booking")).toBeVisible();
});
test("an interrupted SQLite download can be retried", async ({ page }) => {
  await page.route("**/*.wasm", (route) => route.abort());
  await page.reload();
  await page.getByText("View SQL").click();
  await expect(
    page.getByText("SQLite verification failed.", { exact: false }),
  ).toBeVisible();
  await page.unroute("**/*.wasm");
  await page.getByText("Retry", { exact: true }).click();
  await expect(page.getByText("SQLite matched all 6 steps")).toBeVisible();
});
