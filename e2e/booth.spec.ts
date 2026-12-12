import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const AA_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function chooseClassicAndAdvance(page: Page) {
  await page.goto("/booths");
  await page.locator("label").filter({ hasText: "Classic Strip" }).click();
  await page.getByRole("button", { name: /^Next$/i }).click();
  await expect(page.getByRole("heading", { name: /design the frame/i })).toBeVisible();
  await page.getByRole("button", { name: /^Next$/i }).click();
  await expect(page.getByRole("heading", { name: /take your shots/i })).toBeVisible();
}

async function captureAllShots(page: Page) {
  const start = page.getByRole("button", { name: /start shooting/i });
  await expect(start).toBeEnabled({ timeout: 30_000 });
  await start.click();

  // The countdown is announced assertively.
  await expect(page.locator('[aria-live="assertive"]').first()).toBeVisible();

  await expect(page.getByRole("button", { name: /retake all/i })).toBeVisible({
    timeout: 45_000,
  });
}

async function goToResult(page: Page) {
  await chooseClassicAndAdvance(page);
  await captureAllShots(page);
  await page.getByRole("button", { name: /^Next$/i }).click();
  await expect(page.getByRole("heading", { name: /your shots/i })).toBeVisible();
  await page.getByRole("button", { name: /^Next$/i }).click();
  await expect(page.getByRole("heading", { name: /print preview/i })).toBeVisible();
}

test("full flow: experience to PNG download", async ({ page }) => {
  await goToResult(page);

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "PNG", exact: true }).click();
  const download = await downloadPromise;

  expect(download.suggestedFilename()).toMatch(/^snapbooth-.+\.png$/);
  await expect(page.getByRole("button", { name: /retake all|png/i }).first()).toBeVisible();
});

test("retake flow returns to review with four shots", async ({ page }) => {
  await chooseClassicAndAdvance(page);
  await captureAllShots(page);
  await page.getByRole("button", { name: /^Next$/i }).click();
  await expect(page.getByRole("heading", { name: /your shots/i })).toBeVisible();

  await page.getByRole("button", { name: "Retake", exact: true }).first().click();
  await expect(page.getByRole("button", { name: /shoot this shot/i })).toBeVisible();
  await page.getByRole("button", { name: /shoot this shot/i }).click();

  // One countdown, then the wizard drops back to review.
  await expect(page.getByRole("heading", { name: /your shots/i })).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.getByRole("img", { name: /shot 1/i }).first()).toBeVisible();
});

test("denied camera shows the recovery card", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
      configurable: true,
      value: () =>
        Promise.reject(
          new DOMException("Permission denied", "NotAllowedError"),
        ),
    });
  });

  await chooseClassicAndAdvance(page);
  await expect(page.getByText(/camera access is blocked/i)).toBeVisible();
});

test("accessibility: axe is clean on public pages", async ({ page }) => {
  const paths = [
    "/",
    "/booths",
    "/studio",
    "/how-it-works",
    "/blog",
    "/blog/field-notes",
    "/contact",
    "/together",
    "/offline",
    "/r/not-a-code",
    "/no-such-page",
  ];

  for (const path of paths) {
    await page.goto(path);
    await page.waitForTimeout(300);
    const results = await new AxeBuilder({ page }).withTags(AA_TAGS).analyze();
    expect(
      results.violations,
      `${path}: ${results.violations.map((v) => v.id).join(", ")}`,
    ).toEqual([]);
  }
});

test("accessibility: axe is clean through the wizard steps", async ({ page }) => {
  await chooseClassicAndAdvance(page);
  let results = await new AxeBuilder({ page }).withTags(AA_TAGS).analyze();
  expect(results.violations.map((v) => v.id)).toEqual([]);

  await captureAllShots(page);
  results = await new AxeBuilder({ page }).withTags(AA_TAGS).analyze();
  expect(results.violations.map((v) => v.id)).toEqual([]);

  await page.getByRole("button", { name: /^Next$/i }).click();
  await expect(page.getByRole("heading", { name: /your shots/i })).toBeVisible();
  results = await new AxeBuilder({ page }).withTags(AA_TAGS).analyze();
  expect(results.violations.map((v) => v.id)).toEqual([]);

  await page.getByRole("button", { name: /^Next$/i }).click();
  await expect(page.getByRole("heading", { name: /print preview/i })).toBeVisible();
  results = await new AxeBuilder({ page }).withTags(AA_TAGS).analyze();
  expect(results.violations.map((v) => v.id)).toEqual([]);
});

test("focus order starts with the skip link and lands on main", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: /skip to content/i })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main")).toBeFocused();
});
