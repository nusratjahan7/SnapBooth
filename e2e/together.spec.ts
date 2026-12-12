import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function downloadPngHash(page: Page): Promise<string> {
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "PNG", exact: true }).click(),
  ]);
  const path = await download.path();
  expect(path).toBeTruthy();
  const bytes = await readFile(path!);
  return createHash("sha256").update(bytes).digest("hex");
}

test("together strip settings sync, lock, and export identically", async ({
  page: host,
}) => {
  const browser = host.context().browser();
  expect(browser).toBeTruthy();
  const guestContext = await browser!.newContext();
  const guest = await guestContext.newPage();

  const websocketPayloads: string[] = [];
  for (const page of [host, guest]) {
    page.on("websocket", (socket) => {
      socket.on("framereceived", (frame) => {
        if (typeof frame.payload === "string") {
          websocketPayloads.push(frame.payload);
        }
      });
    });
  }

  try {
    await host.goto("/together");
    await host.getByRole("button", { name: /Squad/i }).click();
    await host.waitForURL("**/r/**");
    const roomUrl = host.url();

    await guest.goto(roomUrl);
    await expect(guest.getByText("2 of 4 here")).toBeVisible();

    // A guest can suggest a frame from the strip sheet.
    await guest.getByRole("button", { name: "Style", exact: true }).click();
    const guestSheet = guest.getByRole("dialog", {
      name: "Choose your strip",
    });
    await guestSheet
      .getByRole("button", { name: "Suggest this" })
      .first()
      .click();
    await guest.keyboard.press("Escape");

    // Host sees the suggestion, changes the strip, and the guest receives it.
    await host.getByRole("button", { name: "Style", exact: true }).click();
    const hostSheet = host.getByRole("dialog", { name: "Choose your strip" });
    await expect(hostSheet.getByText(/Suggested by/).first()).toBeVisible();

    await hostSheet
      .locator('input[name="together-layout"][value="grid"]')
      .click({ force: true });
    await hostSheet
      .locator('input[name="together-frame"][value="grid-grid3"]')
      .click({ force: true });

    const axe = await new AxeBuilder({ page: host })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(
      axe.violations,
      axe.violations.map((violation) => violation.id).join(", "),
    ).toEqual([]);
    await host.keyboard.press("Escape");

    await guest.getByRole("button", { name: "Style", exact: true }).click();
    await expect(
      guest
        .getByRole("dialog", { name: "Choose your strip" })
        .getByText("Contact Sheet")
        .first(),
    ).toBeVisible();
    await guest.keyboard.press("Escape");

    // Filters are local to each sender but the frames they share are identical
    // for everyone, so the exported strip still matches byte for byte.
    await host.getByRole("button", { name: "Filters", exact: true }).click();
    await host
      .getByRole("dialog", { name: "Your filter" })
      .getByRole("button", { name: "B&W", exact: true })
      .click();

    // Start locks the selection for both sides.
    const start = host.getByRole("button", { name: "Capture", exact: true });
    await expect(start).toBeEnabled({ timeout: 30_000 });
    await start.click();
    await expect(host.getByText(/Capturing/i).first()).toBeVisible();
    await expect(host.locator('input[name="together-layout"]')).toHaveCount(0);

    await expect(host.getByText(/Capture skew/i)).toBeVisible({
      timeout: 45_000,
    });
    await expect(guest.getByText(/Capture skew/i)).toBeVisible({
      timeout: 45_000,
    });

    const hostPreview = await host
      .locator('img[alt="Combined booth strip"]')
      .getAttribute("src");
    const guestPreview = await guest
      .locator('img[alt="Combined booth strip"]')
      .getAttribute("src");
    expect(hostPreview).toBeTruthy();
    expect(guestPreview).toBe(hostPreview);

    const [hostHash, guestHash] = await Promise.all([
      downloadPngHash(host),
      downloadPngHash(guest),
    ]);
    expect(hostHash).toBe(guestHash);

    // Frame bytes travel over WebRTC data channels, never the signaling socket.
    expect(
      websocketPayloads.some(
        (payload) => payload.includes("data:image") || payload.includes("jpeg"),
      ),
    ).toBe(false);
  } finally {
    await guestContext.close();
  }
});
