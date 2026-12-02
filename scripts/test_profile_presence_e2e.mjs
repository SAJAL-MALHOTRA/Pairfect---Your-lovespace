import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";

const envPath = path.resolve(process.cwd(), ".env.local");
const env = {};
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith("#") && trimmed.includes("=")) {
      const idx = trimmed.indexOf("=");
      const k = trimmed.slice(0, idx).trim();
      const v = trimmed.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
      env[k] = v;
    }
  }
}

const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!supabaseUrl || !serviceKey) {
  throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
}

const admin = createClient(supabaseUrl, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const ARTIFACT_DIR =
  "C:/Users/2006s/.gemini/antigravity/brain/d62feefa-3bfe-49f3-b7fe-da7d05850d16";
const BASE_URL = process.env.TEST_BASE_URL || "http://localhost:3000";

function logPass(msg) {
  console.log(`[PASS] ${msg}`);
}

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const ok = await new Promise((resolve) => {
        const req = http.get(`${url}/login`, (res) => {
          res.resume();
          resolve(res.statusCode < 500);
        });
        req.on("error", () => resolve(false));
        req.setTimeout(1500, () => {
          req.destroy();
          resolve(false);
        });
      });
      if (ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Next.js server did not respond at ${url} within ${timeoutMs}ms`);
}

async function loginThroughUI(page, email, password, targetUrl = `${BASE_URL}/dashboard`) {
  await page.goto(`${BASE_URL}/login`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('input[type="email"]', { timeout: 15000 });
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', password);
  await page.click('button[type="submit"]');
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 20000 });
  if (!page.url().includes(new URL(targetUrl).pathname)) {
    await page.goto(targetUrl, { waitUntil: "domcontentloaded" });
  }
}

async function run() {
  console.log("=== PAIRFECT PROFILE & PRESENCE E2E SUITE ===\n");
  await waitForServer(BASE_URL);
  logPass(`Connected to local server at ${BASE_URL}`);

  const ts = Date.now();
  const aliceEmail = `test.presence.alice.${ts}@pairfect.internal`;
  const bobEmail = `test.presence.bob.${ts}@pairfect.internal`;
  const password = "TestPassword123!";
  const createdUserIds = [];
  let pairId = null;
  let browser = null;

  try {
    // Provision two clean verified test users
    const { data: aData, error: aErr } = await admin.auth.admin.createUser({
      email: aliceEmail,
      password,
      email_confirm: true,
      user_metadata: { display_name: "Alice" },
    });
    if (aErr) throw aErr;
    createdUserIds.push(aData.user.id);

    const { data: bData, error: bErr } = await admin.auth.admin.createUser({
      email: bobEmail,
      password,
      email_confirm: true,
      user_metadata: { display_name: "Bob" },
    });
    if (bErr) throw bErr;
    createdUserIds.push(bData.user.id);

    const aliceId = aData.user.id;
    const bobId = bData.user.id;

    await admin.from("users").upsert([
      { id: aliceId, display_name: "Alice", avatar_url: null },
      { id: bobId, display_name: "Bob", avatar_url: null },
    ]);
    logPass("Provisioned Alice and Bob test accounts with clean missing avatar_url");

    browser = await chromium.launch({ headless: true });

    // -------------------------------------------------------------------------
    // 1. SIGNED-OUT VISITOR (Desktop + Mobile)
    // -------------------------------------------------------------------------
    const guestDesktopCtx = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: 2,
    });
    const guestPage = await guestDesktopCtx.newPage();
    await guestPage.goto(`${BASE_URL}/profile`, { waitUntil: "networkidle" });

    const guestDesktopCard = guestPage.locator('[data-testid="desktop-profile-card"]');
    await guestDesktopCard.waitFor({ state: "visible", timeout: 15000 });
    await guestPage.waitForSelector(
      '[data-testid="desktop-profile-card"][data-profile-state="signed_out"]',
      { timeout: 15000 }
    );
    const guestCardText = await guestDesktopCard.innerText();
    assert.ok(guestCardText.includes("Sign in"), `Expected "Sign in", got "${guestCardText}"`);
    assert.ok(!guestCardText.includes("Connected"), "Signed-out card must not say Connected");
    assert.equal(
      await guestDesktopCard.locator(".animate-ping").count(),
      0,
      "Signed-out card must not pulse green"
    );

    await guestPage.screenshot({
      path: `${ARTIFACT_DIR}/pairfect_e2e_desktop_signed_out.png`,
      clip: { x: 0, y: 0, width: 1280, height: 800 },
    });
    logPass("1a. Signed-out desktop /profile renders Sign in state with zero green pulse");
    await guestDesktopCtx.close();

    const guestMobileCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
    });
    const guestMobilePage = await guestMobileCtx.newPage();
    await guestMobilePage.goto(`${BASE_URL}/profile`, { waitUntil: "networkidle" });
    await guestMobilePage.locator('[data-testid="mobile-header-avatar"] + button').click();
    await guestMobilePage.waitForSelector(
      '[data-testid="mobile-profile-card"][data-profile-state="signed_out"]',
      { timeout: 15000 }
    );
    const guestMobileCardText = await guestMobilePage
      .locator('[data-testid="mobile-profile-card"]')
      .innerText();
    assert.ok(guestMobileCardText.includes("Sign in"), guestMobileCardText);
    assert.equal(
      await guestMobilePage.locator('[data-testid="mobile-profile-card"] .animate-ping').count(),
      0
    );
    await guestMobilePage.screenshot({
      path: `${ARTIFACT_DIR}/pairfect_e2e_mobile_signed_out.png`,
      clip: { x: 0, y: 0, width: 390, height: 844 },
    });
    logPass("1b. Signed-out mobile drawer /profile renders Sign in state with zero green pulse");
    await guestMobileCtx.close();

    // -------------------------------------------------------------------------
    // 2. AUTH HYDRATION (Zero Guest/Sign in flicker while session resolves)
    // -------------------------------------------------------------------------
    const aliceCtx = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: 2,
    });
    const alicePage = await aliceCtx.newPage();
    alicePage.on("pageerror", (err) => {
      throw new Error(`Uncaught pageerror on Alice page: ${err.message}`);
    });
    await loginThroughUI(alicePage, aliceEmail, password);

    // Delay Supabase /auth/v1/user + /rest/v1/users on next load of /profile to inspect loading skeleton
    let releaseAuthRoute = null;
    const authDelayGate = new Promise((resolve) => {
      releaseAuthRoute = resolve;
    });
    const routePattern = /\/(auth\/v1\/user|rest\/v1\/users)/;
    await alicePage.route(routePattern, async (route) => {
      await authDelayGate;
      await route.continue().catch(() => {});
    });

    await alicePage.goto(`${BASE_URL}/profile`, { waitUntil: "domcontentloaded" });
    await alicePage.waitForSelector('[data-testid="desktop-profile-card-skeleton"]', {
      timeout: 10000,
    });
    const skeletonCardText = await alicePage
      .locator('[data-testid="desktop-profile-card-skeleton"]')
      .innerText();
    assert.ok(!skeletonCardText.includes("Guest"), "Must not flash Guest during auth hydration");
    assert.ok(!skeletonCardText.includes("Sign in"), "Must not flash Sign in during auth hydration");
    releaseAuthRoute();
    await alicePage.waitForSelector('[data-testid="desktop-profile-card"]', { timeout: 15000 });
    await alicePage.unrouteAll({ behavior: "wait" });
    logPass("2. Auth hydration displays neutral skeleton without Guest or Sign in flicker");

    // -------------------------------------------------------------------------
    // 3. SIGNED-IN UNPAIRED USER + MISSING AVATAR INITIAL FALLBACK
    // -------------------------------------------------------------------------
    await alicePage.goto(`${BASE_URL}/profile`, { waitUntil: "networkidle" });
    try {
      await alicePage.waitForSelector(
        '[data-testid="desktop-profile-card"][data-profile-state="unpaired"]',
        { timeout: 15000 }
      );
    } catch (err) {
      const diag = await alicePage.evaluate(() => ({
        url: location.href,
        card: document.querySelector('[data-testid="desktop-profile-card"]')?.outerHTML || null,
        skel: document.querySelector('[data-testid="desktop-profile-card-skeleton"]')?.outerHTML || null,
      }));
      console.error("DIAG Step 3:", JSON.stringify(diag, null, 2));
      throw err;
    }
    const unpairedSidebar = await alicePage.locator('[data-testid="desktop-profile-card"]').innerText();
    const unpairedBanner = await alicePage.locator('[data-testid="profile-banner-status"]').innerText();
    const unpairedCard = await alicePage.locator('[data-testid="profile-partner-card"]').innerText();
    assert.ok(unpairedSidebar.includes("Not paired"), `Sidebar expected Not paired: ${unpairedSidebar}`);
    assert.ok(unpairedBanner.includes("Not paired"), `Banner expected Not paired: ${unpairedBanner}`);
    assert.ok(unpairedCard.includes("Not paired yet"), `Card expected Not paired yet: ${unpairedCard}`);
    assert.ok(!unpairedSidebar.includes("Connected"), `Sidebar must not say Connected: ${unpairedSidebar}`);
    assert.equal(
      await alicePage.locator('[data-testid="desktop-profile-card"] .animate-ping').count(),
      0
    );
    assert.equal(
      await alicePage.locator('[data-testid="desktop-profile-card"] [data-testid="user-avatar-initial"]').innerText(),
      "A",
      "Missing avatar_url must fall back to uppercase initial 'A'"
    );
    logPass("3. Unpaired state shows 'Not paired', initial fallback 'A', and zero green pulse");

    // -------------------------------------------------------------------------
    // 4. USER WITH PENDING INVITATION
    // -------------------------------------------------------------------------
    const inviteCode = `TST${String(ts).slice(-5)}`;
    const { data: pendingPair, error: pErr } = await admin
      .from("pairs")
      .insert({
        user_a_id: aliceId,
        user_b_id: null,
        invite_code: inviteCode,
        status: "pending",
      })
      .select()
      .single();
    if (pErr) throw pErr;
    pairId = pendingPair.id;

    await alicePage.reload({ waitUntil: "networkidle" });
    await alicePage.waitForSelector(
      '[data-testid="desktop-profile-card"][data-profile-state="invite_pending"]',
      { timeout: 15000 }
    );
    const pendingSidebar = await alicePage.locator('[data-testid="desktop-profile-card"]').innerText();
    const pendingCard = await alicePage.locator('[data-testid="profile-partner-card"]').innerText();
    assert.ok(pendingSidebar.includes("Invite pending"), `Expected Invite pending: ${pendingSidebar}`);
    assert.ok(pendingCard.includes("Invite pending"), `Profile card expected Invite pending: ${pendingCard}`);
    assert.equal(
      await alicePage.locator('[data-testid="desktop-profile-card"] .animate-ping').count(),
      0
    );
    logPass("4. Pending invitation shows 'Invite pending' with zero green pulse");

    // -------------------------------------------------------------------------
    // 5. ACTIVE PAIR WITH PARTNER ONLINE (Desktop + Mobile)
    // -------------------------------------------------------------------------
    const { error: activateErr } = await admin
      .from("pairs")
      .update({
        user_b_id: bobId,
        status: "active",
      })
      .eq("id", pairId);
    if (activateErr) throw activateErr;

    // Reload Alice (Desktop 1280x800) and open Bob (Mobile 390x844)
    const bobCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
    });
    const bobPage = await bobCtx.newPage();

    await Promise.all([
      alicePage.goto(`${BASE_URL}/dashboard`, { waitUntil: "networkidle" }),
      loginThroughUI(bobPage, bobEmail, password),
    ]);

    await alicePage.waitForSelector(
      '[data-testid="desktop-profile-card"][data-profile-state="partner_online"]',
      { timeout: 20000 }
    );
    await bobPage.waitForSelector(
      '[data-testid="dashboard-partner-presence"][data-presence-state="partner_online"]',
      { timeout: 20000 }
    );

    const aliceOnlineSidebar = await alicePage.locator('[data-testid="desktop-profile-card"]').innerText();
    const aliceOnlineDash = await alicePage.locator('[data-testid="dashboard-partner-presence"]').innerText();
    const aliceOnlineHero = await alicePage.locator('[data-testid="dashboard-hero-presence"]').innerText();
    assert.ok(aliceOnlineSidebar.includes("Partner online"), aliceOnlineSidebar);
    assert.ok(aliceOnlineDash.includes("Partner online"), aliceOnlineDash);
    assert.ok(aliceOnlineHero.includes("Live"), aliceOnlineHero);
    assert.ok(
      (await alicePage.locator('[data-testid="desktop-profile-card"] .animate-ping').count()) >= 1,
      "Confirmed online partner must render emerald pulse"
    );

    await alicePage.screenshot({
      path: `${ARTIFACT_DIR}/pairfect_e2e_desktop_partner_online.png`,
      clip: { x: 0, y: 0, width: 1280, height: 800 },
    });

    // Verify Bob Mobile header avatar + open mobile drawer card consistency
    await bobPage.screenshot({
      path: `${ARTIFACT_DIR}/pairfect_e2e_mobile_dashboard_partner_online.png`,
      clip: { x: 0, y: 0, width: 390, height: 844 },
    });
    const mobileHeaderAvatar = bobPage.locator('[data-testid="mobile-header-avatar"]');
    assert.ok(await mobileHeaderAvatar.isVisible(), "Mobile header avatar should be visible");
    assert.ok(
      (await mobileHeaderAvatar.locator(".animate-ping").count()) >= 1,
      "Mobile header avatar shows live online dot when partner online"
    );
    await bobPage.locator('[data-testid="mobile-header-avatar"] + button').click();
    await bobPage.waitForSelector(
      '[data-testid="mobile-profile-card"][data-profile-state="partner_online"]',
      { timeout: 10000 }
    );
    const mobileDrawerText = await bobPage.locator('[data-testid="mobile-profile-card"]').innerText();
    assert.ok(mobileDrawerText.includes("Partner online"), mobileDrawerText);
    await bobPage.screenshot({
      path: `${ARTIFACT_DIR}/pairfect_e2e_mobile_drawer_partner_online.png`,
      clip: { x: 0, y: 0, width: 390, height: 844 },
    });
    // Close mobile drawer or test clicking mobile card navigates cleanly to /profile
    await bobPage.locator('[data-testid="mobile-profile-card"]').click();
    await bobPage.waitForURL("**/profile", { timeout: 10000 });
    await bobPage.goto(`${BASE_URL}/dashboard`, { waitUntil: "networkidle" });
    await bobPage.waitForSelector(
      '[data-testid="dashboard-partner-presence"][data-presence-state="partner_online"]',
      { timeout: 20000 }
    );
    logPass("5. Active pair with partner online confirmed on desktop sidebar, dashboard, mobile header, and mobile drawer");

    // -------------------------------------------------------------------------
    // 6. PROFILE CARD SEMANTIC LINK, ZERO NESTED INTERACTIVES & KEYBOARD ACCESSIBILITY
    // -------------------------------------------------------------------------
    const cardAudit = await alicePage.evaluate(() => {
      const card = document.querySelector('[data-testid="desktop-profile-card"]');
      if (!card) return { found: false };
      return {
        found: true,
        tagName: card.tagName,
        href: card.getAttribute("href"),
        nestedInteractives: card.querySelectorAll("a, button").length,
      };
    });
    assert.equal(cardAudit.found, true);
    assert.equal(cardAudit.tagName, "A", "Desktop profile card must be a semantic <a> link");
    assert.equal(cardAudit.href, "/profile");
    assert.equal(cardAudit.nestedInteractives, 0, "Profile card must have zero nested interactive elements");

    await alicePage.locator('[data-testid="desktop-profile-card"]').focus();
    await alicePage.keyboard.press("Enter");
    await alicePage.waitForURL("**/profile", { timeout: 10000 });
    await alicePage.goto(`${BASE_URL}/dashboard`, { waitUntil: "networkidle" });
    await alicePage.waitForSelector(
      '[data-testid="desktop-profile-card"][data-profile-state="partner_online"]',
      { timeout: 20000 }
    );
    logPass("6. Profile card is semantic <Link href='/profile'>, zero nested interactives, keyboard accessible");

    // -------------------------------------------------------------------------
    // 7. REALTIME DISCONNECTION & RECONNECTION
    // -------------------------------------------------------------------------
    await aliceCtx.setOffline(true);
    await alicePage.waitForSelector(
      '[data-testid="desktop-profile-card"][data-profile-state="presence_unavailable"]',
      { timeout: 15000 }
    );
    const offlineNetDashState = await alicePage
      .locator('[data-testid="dashboard-partner-presence"]')
      .getAttribute("data-presence-state");
    assert.equal(offlineNetDashState, "presence_unavailable");
    assert.equal(
      await alicePage.locator('[data-testid="desktop-profile-card"] .animate-ping').count(),
      0,
      "Disconnected state must clear emerald online pulse"
    );
    await alicePage.screenshot({
      path: `${ARTIFACT_DIR}/pairfect_e2e_desktop_presence_unavailable.png`,
      clip: { x: 0, y: 0, width: 1280, height: 800 },
    });
    logPass("7a. Realtime disconnection transitions sidebar & dashboard cleanly to 'Presence unavailable'");

    await aliceCtx.setOffline(false);
    await alicePage.waitForSelector(
      '[data-testid="desktop-profile-card"][data-profile-state="partner_online"]',
      { timeout: 20000 }
    );
    logPass("7b. Network/Realtime reconnection recovers cleanly back to 'Partner online'");

    // -------------------------------------------------------------------------
    // 8. ACTIVE PAIR WITH PARTNER OFFLINE
    // -------------------------------------------------------------------------
    await bobCtx.close();
    await alicePage.waitForSelector(
      '[data-testid="desktop-profile-card"][data-profile-state="partner_offline"]',
      { timeout: 20000 }
    );
    const offlinePartnerText = await alicePage.locator('[data-testid="desktop-profile-card"]').innerText();
    const offlineDashState = await alicePage
      .locator('[data-testid="dashboard-partner-presence"]')
      .getAttribute("data-presence-state");
    assert.ok(offlinePartnerText.includes("Partner offline"), offlinePartnerText);
    assert.equal(offlineDashState, "partner_offline");
    assert.equal(
      await alicePage.locator('[data-testid="desktop-profile-card"] .animate-ping').count(),
      0,
      "Partner offline must remove emerald pulse"
    );
    await alicePage.screenshot({
      path: `${ARTIFACT_DIR}/pairfect_e2e_desktop_partner_offline.png`,
      clip: { x: 0, y: 0, width: 1280, height: 800 },
    });
    logPass("8. Closing partner session transitions desktop sidebar & dashboard to 'Partner offline'");

    // -------------------------------------------------------------------------
    // 9. CHIBI AVATAR RENDERING + BROKEN IMAGE FALLBACK + PROFILE PAGE SYNC
    // -------------------------------------------------------------------------
    const chibiConfigJson = JSON.stringify({
      skin: "#F8D5C2",
      hairStyle: "wavy",
      hairColor: "#2C222B",
      eyeStyle: "happy",
      glasses: "none",
      beard: "none",
      accessories: "none",
      sweater: "sage",
      shirt: "crew",
    });

    await admin.from("users").update({ avatar_url: chibiConfigJson }).eq("id", aliceId);
    await admin
      .from("users")
      .update({ avatar_url: "/__nonexistent_broken_avatar_test__.png" })
      .eq("id", bobId);

    await alicePage.reload({ waitUntil: "networkidle" });
    await alicePage.waitForSelector(
      '[data-testid="desktop-profile-card"][data-profile-state="partner_offline"]',
      { timeout: 15000 }
    );

    const aliceAvatarKind = await alicePage
      .locator('[data-testid="desktop-profile-card"] [data-avatar-kind]')
      .getAttribute("data-avatar-kind");
    assert.equal(aliceAvatarKind, "chibi", "Configured Chibi JSON must render Chibi avatar");

    // Wait for broken partner image to trigger onError -> fallback initial 'B'
    await alicePage.waitForSelector(
      '[data-testid="dashboard-partner-presence"] [data-avatar-img-state="error"]',
      { timeout: 10000 }
    );
    const brokenFallbackInitial = await alicePage
      .locator('[data-testid="dashboard-partner-presence"] [data-testid="user-avatar-initial"]')
      .innerText();
    assert.equal(brokenFallbackInitial, "B", "Broken partner image must fall back to initial 'B'");

    // Navigate to /profile and verify paired partner card reflects Partner offline truthfully
    await alicePage.locator('[data-testid="desktop-profile-card"]').click();
    await alicePage.waitForURL("**/profile", { timeout: 10000 });
    await alicePage.waitForSelector(
      '[data-testid="profile-partner-card"][data-presence-state="partner_offline"]',
      { timeout: 15000 }
    );
    const profileBannerText = await alicePage.locator('[data-testid="profile-banner-status"]').innerText();
    const profilePartnerCardText = await alicePage.locator('[data-testid="profile-partner-card"]').innerText();
    assert.ok(profileBannerText.includes("Partner offline"), profileBannerText);
    assert.ok(profilePartnerCardText.includes("Paired with Bob"), profilePartnerCardText);
    assert.ok(!profilePartnerCardText.includes("Invite partner"), "Paired user must not see Invite partner CTA");

    await alicePage.screenshot({
      path: `${ARTIFACT_DIR}/pairfect_e2e_desktop_profile_paired.png`,
      clip: { x: 0, y: 0, width: 1280, height: 800 },
    });
    logPass("9. Chibi avatar, broken-image fallback ('B'), and /profile synced partner state all verified");

    await aliceCtx.close();
    console.log("\nALL 9 E2E SCENARIO GROUPS PASSED!");
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
    if (pairId) {
      await admin.from("pairs").delete().eq("id", pairId);
    }
    for (const uid of createdUserIds) {
      await admin.from("pairs").delete().or(`user_a_id.eq.${uid},user_b_id.eq.${uid}`);
      await admin.from("users").delete().eq("id", uid);
      await admin.auth.admin.deleteUser(uid).catch(() => {});
    }
    console.log("Cleaned up temporary test accounts and pair records.");
  }
}

run().catch((err) => {
  console.error("E2E SUITE FAILED:", err);
  process.exit(1);
});
