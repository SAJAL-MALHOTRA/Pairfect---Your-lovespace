// Run from the project root against a local production build, with Chrome installed.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { readFile } from "node:fs/promises";

const base = process.argv[2] ?? "http://127.0.0.1:3000";
const note = "PAIRFECT_LOCAL_ONLY_93871";
const leaks = [];
const browser = await chromium.launch({
  channel: "chrome",
});

async function exportImage(page, width, height) {
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.locator("a[download]").click(),
  ]);
  const data = await readFile(await file.path());
  assert.equal(data.toString("ascii", 1, 4), "PNG");
  assert.equal(data.readUInt32BE(16), width);
  assert.equal(data.readUInt32BE(20), height);
  return data;
}

try {
  const context = await browser.newContext({ viewport: { width: 375, height: 812 } });
  await context.route("**/*", route => {
    const request = route.request();
    if (request.url().includes(note) || request.postData()?.includes(note) ||
        (request.method() !== "GET" && request.url().startsWith(base + "/api/"))) {
      leaks.push(new URL(request.url()).pathname);
    }
    return request.url().startsWith(base + "/") ? route.continue() : route.abort();
  });

  const page = await context.newPage();
  const button = name => page.getByRole("button", { name });
  const header = page.locator("header").filter({ has: page.getByRole("navigation", { name: "Account" }) });
  async function checkHeader() {
    assert.equal(await header.getByRole("link", { name: "Sign in" }).getAttribute("href"), "/login");
    assert.equal(await header.getByRole("link", { name: "Join free" }).getAttribute("href"), "/signup");
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  await page.addInitScript(() => {
    const fillText = CanvasRenderingContext2D.prototype.fillText;
    const baselines = new WeakMap();
    CanvasRenderingContext2D.prototype.fillText = function (text, x, y, ...rest) {
      if (this.canvas.height === 1350 && x === 540) {
        const rows = baselines.get(this) ?? [];
        rows.push(y);
        baselines.set(this, rows);
        if (text === "pairfect.site") window.cardBaselines = rows;
      }
      return fillText.call(this, text, x, y, ...rest);
    };
  });
  for (const tool of ["love-letter", "bouquet"]) {
    await page.goto(base + "/tools/" + tool);
    await checkHeader();
    if (tool === "love-letter") {
      assert.equal(await page.locator("a[download]").count(), 0);
      await page.getByText("Write your own letter", { exact: false }).waitFor();
      await page.locator("textarea").fill("x\n".repeat(11) + "y");
      await page.getByRole("alert").filter({ hasText: "paragraphs" }).waitFor();
      assert.equal(await page.locator("a[download]").count(), 0);
    }
    await page.locator("textarea").fill(note);
    const first = await exportImage(page, 1080, 1350);
    await page.locator("textarea").fill(note + " changed");
    const second = await exportImage(page, 1080, 1350);
    assert(!first.equals(second), "Stale " + tool + " image");
    await page.getByPlaceholder("Their name").fill("Alex");
    await page.getByPlaceholder("Your name").fill("Mira");
    const named = await exportImage(page, 1080, 1350);
    assert(!named.equals(second), "Names missing from " + tool);
    const hide = page.getByRole("checkbox", { name: "Hide names on the image" });
    await hide.check();
    const hidden = await exportImage(page, 1080, 1350);
    assert(hidden.equals(second), "Hidden names changed the " + tool + " export");
    await button("Story").click();
    await exportImage(page, 1080, 1920);
    if (tool === "bouquet") {
      await button("Original").click();
      await hide.uncheck();
      await page.locator("textarea").fill("One\nTwo\nThree");
      await exportImage(page, 1080, 1350);
      const rows = await page.evaluate(() => window.cardBaselines);
      assert.equal(rows.length, 6, "Heading, three lines, signature and branding");
      assert(rows[4] - rows[3] >= 60 && rows[5] - rows[4] >= 44, "Signature overlaps bouquet text");
    }
    assert(!page.url().includes(note));
  }

  // Drive the real video/canvas path without touching a device camera.
  await page.addInitScript(() => {
    const media = navigator.mediaDevices;
    if (!media) throw new Error("Use localhost or HTTPS");
    let requests = 0;
    media.getUserMedia = async () => {
      if (++requests === 3) throw new DOMException("Denied", "NotAllowedError");
      const source = document.createElement("canvas");
      source.width = 640;
      source.height = 480;
      const ctx = source.getContext("2d");
      const stream = source.captureStream(24);
      const track = stream.getVideoTracks()[0];
      function draw(time) {
        if (track.readyState === "ended") return;
        ctx.fillStyle = "#774863";
        ctx.fillRect(0, 0, source.width, source.height);
        ctx.fillStyle = "white";
        ctx.fillRect(time % 500, 40, 120, 320);
        requestAnimationFrame(draw);
      }
      draw(0);
      return stream;
    };
  });
  await page.goto(base + "/tools/photo-booth");
  await checkHeader();
  await page.locator('input[type="file"]').setInputFiles({
    name: "unreadable.heic", mimeType: "image/heic", buffer: Buffer.from("not an image"),
  });
  await page.getByRole("alert").filter({ hasText: "JPEG copy" }).waitFor();
  await button("Open camera").click();
  await page.waitForFunction(() => document.querySelector("video")?.videoWidth > 0, undefined, { timeout: 7000 });
  const track = await page.locator("video").evaluateHandle(video => video.srcObject.getVideoTracks()[0]);
  for (const number of [1, 2, 3]) await button("Take photo " + number).click();
  await exportImage(page, 900, 2160);
  assert.equal(await track.evaluate(t => t.readyState), "ended");
  await button("Undo last photo").click();
  assert.equal(await page.locator("a[download]").count(), 0);
  await page.locator('input[type="file"]').setInputFiles("public/booth/couple-heart.jpg");
  await exportImage(page, 900, 2160);
  await button("Story").click();
  await exportImage(page, 1080, 1920);
  await button("Clear strip").click();
  await button("Open camera").click();
  await page.waitForFunction(() => document.querySelector("video")?.videoWidth > 0, undefined, { timeout: 7000 });
  const secondTrack = await page.locator("video").evaluateHandle(video => video.srcObject.getVideoTracks()[0]);
  await button("Close").click();
  assert.equal(await secondTrack.evaluate(t => t.readyState), "ended");
  await button("Open camera").click();
  await page.getByText("Couldn’t start your camera", { exact: false }).waitFor();
  assert.deepEqual(leaks, []);
  console.log("Free tool checks passed for navigation, layout, privacy, PNG and Story exports, HEIC fallback and camera handling.");
} finally {
  await browser.close();
}
