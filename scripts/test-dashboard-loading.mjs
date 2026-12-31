import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { setTimeout as sleep } from "node:timers/promises";
import { chromium, expect } from "@playwright/test";

// From the repo root, run: node scripts/test-dashboard-loading.mjs
// Production mode expects a build with NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:4391.
const require = createRequire(import.meta.url);
const userId = "20000000-0000-4000-8000-000000000001";
const partnerId = "20000000-0000-4000-8000-000000000002";
const pairId = "10000000-0000-4000-8000-000000000000";
const createdAt = "2026-01-01T00:00:00Z";
const user = { id: userId, aud: "authenticated", role: "authenticated", email: "ash@example.test" };
const pair = { id: pairId, user_a_id: userId, user_b_id: partnerId, status: "active", created_at: createdAt };
const letter = { id: "40000000-0000-4000-8000-000000000001", sender_id: partnerId, sent_at: createdAt, content: "" };

let activityFault;
const fixture = createServer(async (request, response) => {
  const url = new URL(request.url, "http://127.0.0.1");
  const pathname = url.pathname;
  const json = (data, status = 200) => {
    response.writeHead(status, {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "*",
      "Access-Control-Expose-Headers": "Content-Range",
      "Content-Range": "0-0/1",
    });
    response.end(JSON.stringify(data));
  };
  if (request.method === "OPTIONS") return json(null);
  if (pathname === "/auth/v1/user") return json(user);
  if (request.method === "HEAD" && pathname === "/rest/v1/shared_moments" && activityFault) {
    if (activityFault === "hang") return;
    return json({ code: "XX000", message: "Fixture unavailable" }, 400);
  }
  if (pathname === "/rest/v1/pairs") return json([pair]);
  if (pathname === "/rest/v1/users") {
    const partner = url.searchParams.get("id")?.includes(partnerId);
    return json([{ id: partner ? partnerId : userId, display_name: partner ? "Lark" : "Ash" }]);
  }
  if (pathname === "/rest/v1/love_letters") return json([letter]);
  return json([]);
});

const base64url = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
function sessionCookie() {
  const expiresAt = Math.floor(Date.now() / 1000) + 900;
  const token = [
    base64url({ alg: "HS256", typ: "JWT" }),
    base64url({ sub: userId, exp: expiresAt, role: "authenticated" }),
    "YWJj",
  ].join(".");
  return "base64-" + base64url({
    access_token: token,
    refresh_token: "local-fixture",
    token_type: "bearer",
    expires_at: expiresAt,
    expires_in: 900,
    user,
  });
}

async function listen(server, port = 0) {
  server.listen(port, "127.0.0.1");
  await once(server, "listening");
  return server.address().port;
}

async function waitForNext(url) {
  for (let attempt = 0; attempt < 120; attempt++) {
    try {
      const response = await fetch(url + "/robots.txt", { signal: AbortSignal.timeout(2000) });
      if (response.ok) return;
    } catch {
      // The dev server may still be booting or compiling the first route.
    }
    await sleep(500);
  }
  throw new Error("Local Next server did not start.");
}

let app;
let browser;
try {
  const production = process.env.PAIRFECT_DASHBOARD_PRODUCTION === "1";
  const fixturePort = await listen(fixture, production ? 4391 : 0);
  const portProbe = createServer();
  const appPort = await listen(portProbe, Number(process.env.PAIRFECT_DASHBOARD_PORT || 0));
  await new Promise((resolve, reject) => portProbe.close((error) => error ? reject(error) : resolve()));
  const origin = "http://127.0.0.1:" + appPort;
  app = spawn(process.execPath, [
    require.resolve("next/dist/bin/next"), production ? "start" : "dev", "--hostname", "127.0.0.1", "--port", String(appPort),
  ], {
    stdio: "inherit",
    windowsHide: true,
    env: {
      ...process.env,
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:" + fixturePort,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "local-fixture-anon",
      SUPABASE_SERVICE_ROLE_KEY: "local-fixture-admin",
      APP_ENCRYPTION_KEY: "local-fixture-only",
      NEXT_TELEMETRY_DISABLED: "1",
    },
  });
  await waitForNext(origin);
  browser = await chromium.launch(process.env.PAIRFECT_BROWSER_CHANNEL ? { channel: process.env.PAIRFECT_BROWSER_CHANNEL } : {});
  const context = await browser.newContext({ hasTouch: true });
  const localOrigins = new Set([origin, "http://127.0.0.1:" + fixturePort]);
  await context.route("**/*", async route => {
    const requestOrigin = new URL(route.request().url()).origin;
    if (!localOrigins.has(requestOrigin)) return route.abort();
    // Only this browser fixture needs to reach the loopback Supabase stub.
    if (requestOrigin === origin && route.request().resourceType() === "document") {
      const response = await route.fetch({ maxRedirects: 0 });
      const headers = response.headers();
      const csp = headers["content-security-policy"];
      if (csp) headers["content-security-policy"] = csp.replace("connect-src ", "connect-src http://127.0.0.1:" + fixturePort + " ");
      return route.fulfill({ response, headers });
    }
    if (requestOrigin !== origin) return route.fulfill({ response: await route.fetch({ maxRedirects: 0 }) });
    return route.continue();
  });
  await context.addCookies([{ name: "sb-127-auth-token", value: sessionCookie(), url: origin }]);
  const page = await context.newPage();
  const heading = page.getByRole("heading", { name: /^Good (morning|afternoon|evening), Ash$/ });
  const activity = page.getByText("Lark sent you a letter", { exact: true });
  const retry = page.getByRole("button", { name: "Try again", exact: true });
  const summaryStatus = (status) => page.waitForResponse((response) =>
    new URL(response.url()).pathname === "/api/dashboard-summary" && response.status() === status,
    { timeout: 60_000 }
  );

  // Compile the dashboard and its supporting routes before exercising deadlines.
  await page.goto(origin + "/dashboard", { timeout: 60_000 });
  await expect(heading).toBeVisible({ timeout: 60_000 });
  await expect(activity.or(retry)).toBeVisible({ timeout: 60_000 });
  if (await retry.isVisible()) await retry.click();
  await expect(activity).toBeVisible({ timeout: 60_000 });

  const rooms = page.locator("main [data-object]");
  await expect(rooms).toHaveCount(2);
  await expect(rooms.first()).toHaveAttribute("href", "/photo-booth");
  await expect(rooms.last()).toHaveAttribute("href", "/cinema");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await rooms.first().hover();
  await expect(rooms.locator("video")).toHaveCount(0);
  for (const width of [320, 375, 390, 430, 768, 1024, 1280, 1536]) {
    await page.setViewportSize({ width, height: width < 500 ? 844 : 960 });
    await expect(page.locator("main h1")).toHaveCount(1);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    for (const room of await rooms.all()) {
      await expect(room).toBeVisible();
      assert.ok(await room.locator("img").evaluate(async img => { await img.decode(); return img.naturalWidth > 0; }));
    }
  }

  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.mouse.move(0, 0);
  for (const room of await rooms.all()) {
    await room.hover();
    await expect(room.locator("video")).toHaveCount(1);
    await expect(room.locator("img")).toBeHidden();
    await page.mouse.move(0, 0);
    await expect(room.locator("img")).toBeVisible();
  }

  for (const [fault, status] of [["error", 502], ["hang", 504]]) {
    activityFault = fault;
    const failure = summaryStatus(status);
    await page.reload();
    await expect(heading).toBeVisible({ timeout: 10_000 });
    await failure;
    await expect(retry).toBeVisible();
    await expect(heading).toBeVisible();

    activityFault = undefined;
    const recovered = summaryStatus(200);
    await retry.click();
    await recovered;
    await expect(activity).toBeVisible();
    await expect(retry).toBeHidden();
  }
  assert.equal(page.url(), origin + "/dashboard");
  console.log("Dashboard stayed usable and recovered from Supabase errors and stalls.");
  // Keep Home and the catalog navigable with touch, keyboard and Back.
  await page.setViewportSize({ width: 390, height: 844 });
  const main = page.locator("main");
  const gamesLink = main.getByRole("link", { name: /^Games\b/ });
  await expect(gamesLink).toHaveAttribute("href", "/play?show=games");
  await expect(main.getByRole("link", { name: "See all games" })).toHaveAttribute("href", "/play?show=games");
  const mobile = page.getByRole("navigation", { name: "Mobile Navigation" });
  const filter = name => main.getByRole("button", { name, exact: true });
  const touch = await context.newCDPSession(page);
  await gamesLink.scrollIntoViewIfNeeded();
  const box = await gamesLink.boundingBox();
  const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
  await expect(gamesLink).toHaveAttribute("data-pressed", "");
  await touch.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
  await expect(gamesLink).not.toHaveAttribute("data-pressed");
  await expect(page).toHaveURL(origin + "/dashboard");
  await gamesLink.tap();
  await expect(filter("Games")).toHaveAttribute("aria-pressed", "true");
  await expect(rooms).toHaveCount(0);
  await expect(main.locator("section li a")).toHaveCount(6);
  await filter("All").tap();
  await expect(rooms).toHaveCount(2);
  await expect(main.locator("section li a")).toHaveCount(14);
  const mood = main.getByLabel("Browse by mood");
  for (const value of ["quick", "romantic", "coop", "debate"]) {
    await mood.selectOption(value);
    await expect(mood).toHaveValue(value);
    await expect(page).toHaveURL(origin + "/play?show=" + value);
  }
  await filter("Games").click();
  await page.reload();
  await expect(filter("Games")).toHaveAttribute("aria-pressed", "true");
  await main.locator('a[href="/play/love-match"]').focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(origin + "/play/love-match");
  await page.goBack();
  await expect(filter("Games")).toHaveAttribute("aria-pressed", "true");
  await mobile.getByRole("link", { name: "Keepsakes" }).tap();
  await expect(main.locator('a[href="/moments"]')).toBeVisible();
  await expect(mobile.locator('[aria-current="page"]')).toHaveText("Keepsakes");
  await mobile.getByRole("link", { name: "Activities" }).tap();
  await expect(rooms).toHaveCount(2);
  await expect(mobile.locator('[aria-current="page"]')).toHaveText("Activities");
  await mobile.getByRole("link", { name: "Home" }).tap();
  await expect(gamesLink).toBeVisible();
  console.log("Touch cancellation, filters, history, keyboard activation and navigation passed.");

  await mobile.getByRole("link", { name: "Keepsakes" }).tap();
  const wallRows = Array.from({ length: 16 }, (_, index) => ({
    id: "demo" + index, pair_id: pairId, created_by: userId, title: "Note " + index,
    description: "A short memory", created_at: new Date(2026, 11, 27 - index).toISOString(),
    moment_date: null, photo_url: null,
  }));
  await page.route("**/api/love-letters?*", route => route.fulfill({ json: [] }));
  await page.route("**/rest/v1/shared_moments?*", route => route.fulfill({
    headers: { "Access-Control-Allow-Origin": "*" }, json: wallRows,
  }));
  await page.route("**/rest/v1/photo_strips?*", route => route.fulfill({
    headers: { "Access-Control-Allow-Origin": "*" }, json: [],
  }));
  await main.locator('a[href="/moments"]').tap();
  const pins = main.locator("[data-wall-card]");
  await expect(pins).toHaveCount(wallRows.length);
  const firstPin = pins.first();
  const grip = firstPin.locator("[data-grip]");
  await expect(grip).toBeVisible();
  const savedPosition = () => page.evaluate(id =>
    JSON.parse(localStorage.getItem("pairfect_shared_wall_v1_" + id)).positions.m_demo0, pairId);
  const initial = await savedPosition();
  const handle = await grip.boundingBox();
  const x = handle.x + handle.width / 2;
  const y = handle.y + handle.height / 2;
  const drag = async end => {
    await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y + 36 }] });
    await touch.send("Input.dispatchTouchEvent", { type: end, touchPoints: [] });
  };
  await drag("touchCancel");
  assert.deepEqual(await savedPosition(), initial);
  await drag("touchEnd");
  await expect.poll(async () => (await savedPosition()).y).toBe(initial.y + 36);
  const preview = page.getByRole("dialog", { name: "Inspect memory" });
  await expect(preview).toBeHidden();
  await filter("Open Note 0").press("ArrowDown");
  await expect.poll(async () => (await savedPosition()).y).toBe(initial.y + 48);
  await main.getByRole("searchbox").fill("Note 15");
  await expect(pins).toHaveCount(1);
  await expect(pins.first()).toBeInViewport();
  await filter("Clear filters").tap();
  await expect(pins).toHaveCount(wallRows.length);
  await filter("Archive").tap();
  await expect(page).toHaveURL(/view=archive/);
  await filter("Open Note 0").tap();
  await expect(preview).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(preview).toBeHidden();
  console.log("Shared Wall drag, cancel, keyboard, search and Archive preview passed.");
} finally {
  await browser?.close();
  app?.kill();
  fixture.closeAllConnections();
  fixture.close();
}
