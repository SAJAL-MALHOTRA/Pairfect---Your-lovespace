import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test.use({
  permissions: ["camera"],
  reducedMotion: "reduce",

});

for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
  test(`solo booth captures, retakes and downloads a strip at ${viewport.width}px`, async ({ page }) => {
    test.setTimeout(90000);
    await page.setViewportSize(viewport);
    // Use a moving frame source so the test also runs on machines without camera drivers.
    await page.addInitScript(() => {
      const getMedia = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia = async (constraints) => {
        if (!constraints?.video || constraints.audio) return getMedia(constraints);
        const canvas = document.createElement("canvas");
        canvas.width = 1280;
        canvas.height = 800;
        const ctx = canvas.getContext("2d")!;
        const stream = canvas.captureStream(15);
        const track = stream.getVideoTracks()[0];
        const timer = setInterval(() => {
          if (track.readyState === "ended") return clearInterval(timer);
          ctx.fillStyle = "#edb5c0";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.fillStyle = "#985055";
          ctx.fillRect(Date.now() % 1200, 200, 80, 200);
        }, 66);
        return stream;
      };
    });
    await page.goto(`${process.env.BOOTH_TEST_BASE_URL ?? "http://localhost:3000"}/photo-booth`);
    const button = (name: RegExp) => page.getByRole("button", { name });
    await button(/open the curtains/i).click();
    await page.getByRole("tab", { name: "Solo Booth" }).click();
    await button(/start solo session/i).click();
    await button(/enable camera/i).click();
    await button(/capture 3 snaps/i).click({ timeout: 15000 });
    await button(/retake snaps/i).click({ timeout: 30000 });
    await button(/enable camera/i).click();
    const retake = button(/retake snap 2/i);
    await retake.click({ timeout: 25000 });
    await expect(retake).toBeEnabled({ timeout: 15000 });
    await button(/print keepsake strip/i).click();
    const link = page.getByRole("link", { name: /download keepsake strip/i });
    await expect(link).toBeVisible({ timeout: 15000 });
    const download = page.waitForEvent("download");
    await link.click();
    const file = await download;
    expect(file.suggestedFilename()).toBe("pairfect-photostrip.png");
    const bytes = await readFile(await file.path());
    expect(bytes.toString("ascii", 1, 4)).toBe("PNG");
    expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([900, 2160]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
  });
}
