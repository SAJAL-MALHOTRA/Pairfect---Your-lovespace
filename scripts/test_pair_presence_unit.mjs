import assert from "node:assert/strict";
import {
  MAX_PRESENCE_AGE_MS,
  deriveProfilePresenceUI,
  extractPartnerOnline,
  getAvatarInitial,
  getPairPresenceChannelName,
  resolveAvatarSource,
} from "../src/lib/presence/pair-presence.ts";

let passed = 0;

function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`[PASS] ${name}`);
  } catch (err) {
    console.error(`[FAIL] ${name}`);
    throw err;
  }
}

console.log("=== PAIR PRESENCE & AVATAR UNIT TESTS ===\n");

test("getPairPresenceChannelName preserves canonical pair channel convention", () => {
  assert.equal(getPairPresenceChannelName("abc-123"), "pair-presence-abc-123");
});

test("deriveProfilePresenceUI handles auth loading and pairing loading without Guest/Sign-in flicker", () => {
  const authLoading = deriveProfilePresenceUI({
    authStatus: "loading",
    pairingStatus: "none",
    presenceStatus: "idle",
    partnerOnline: true,
    partnerDisplayName: "Milo",
  });
  assert.equal(authLoading.key, "loading");
  assert.equal(authLoading.dotTone, "skeleton");
  assert.equal(authLoading.showOnlinePulse, false);
  assert.ok(!authLoading.label.includes("Guest"));
  assert.ok(!authLoading.label.includes("Connected"));

  const pairLoading = deriveProfilePresenceUI({
    authStatus: "authenticated",
    pairingStatus: "loading",
    presenceStatus: "subscribed",
    partnerOnline: true,
    partnerDisplayName: "Milo",
  });
  assert.equal(pairLoading.key, "loading");
  assert.equal(pairLoading.showOnlinePulse, false);
});

test("deriveProfilePresenceUI signed_out shows Sign in with zero green pulse", () => {
  const signedOut = deriveProfilePresenceUI({
    authStatus: "signed_out",
    pairingStatus: "active",
    presenceStatus: "subscribed",
    partnerOnline: true,
    partnerDisplayName: "Milo",
  });
  assert.equal(signedOut.key, "signed_out");
  assert.equal(signedOut.label, "Sign in");
  assert.equal(signedOut.dotTone, "signed_out");
  assert.equal(signedOut.showOnlinePulse, false);
});

test("deriveProfilePresenceUI separates authenticated unpaired from invite pending and pair inactive", () => {
  const unpaired = deriveProfilePresenceUI({
    authStatus: "authenticated",
    pairingStatus: "none",
    presenceStatus: "idle",
    partnerOnline: true,
  });
  assert.equal(unpaired.key, "unpaired");
  assert.equal(unpaired.label, "Not paired");
  assert.equal(unpaired.dotTone, "muted");
  assert.equal(unpaired.showOnlinePulse, false);

  const pending = deriveProfilePresenceUI({
    authStatus: "authenticated",
    pairingStatus: "pending",
    presenceStatus: "idle",
    partnerOnline: true,
  });
  assert.equal(pending.key, "invite_pending");
  assert.equal(pending.label, "Invite pending");
  assert.equal(pending.dotTone, "pending");
  assert.equal(pending.showOnlinePulse, false);

  const inactive = deriveProfilePresenceUI({
    authStatus: "authenticated",
    pairingStatus: "inactive",
    presenceStatus: "idle",
    partnerOnline: false,
  });
  assert.equal(inactive.key, "pair_inactive");
  assert.equal(inactive.label, "Pair inactive");
  assert.equal(inactive.showOnlinePulse, false);
});

test("deriveProfilePresenceUI never shows online pulse while connecting or when presence/pair is unavailable", () => {
  const connecting = deriveProfilePresenceUI({
    authStatus: "authenticated",
    pairingStatus: "active",
    presenceStatus: "connecting",
    partnerOnline: true,
    partnerDisplayName: "Milo",
  });
  assert.equal(connecting.key, "presence_connecting");
  assert.equal(connecting.showOnlinePulse, false);

  const unavailablePresence = deriveProfilePresenceUI({
    authStatus: "authenticated",
    pairingStatus: "active",
    presenceStatus: "unavailable",
    partnerOnline: true,
    partnerDisplayName: "Milo",
  });
  assert.equal(unavailablePresence.key, "presence_unavailable");
  assert.equal(unavailablePresence.label, "Presence unavailable");
  assert.equal(unavailablePresence.dotTone, "unavailable");
  assert.equal(unavailablePresence.showOnlinePulse, false);

  const unavailablePair = deriveProfilePresenceUI({
    authStatus: "authenticated",
    pairingStatus: "unavailable",
    presenceStatus: "idle",
    partnerOnline: false,
  });
  assert.equal(unavailablePair.key, "presence_unavailable");
  assert.equal(unavailablePair.showOnlinePulse, false);
});

test("deriveProfilePresenceUI active pair transitions accurately between offline and confirmed online", () => {
  const offline = deriveProfilePresenceUI({
    authStatus: "authenticated",
    pairingStatus: "active",
    presenceStatus: "subscribed",
    partnerOnline: false,
    partnerDisplayName: "Milo",
  });
  assert.equal(offline.key, "partner_offline");
  assert.equal(offline.label, "Partner offline");
  assert.equal(offline.dotTone, "muted");
  assert.equal(offline.showOnlinePulse, false);
  assert.equal(offline.dashboardTooltip, "Milo is offline");

  const online = deriveProfilePresenceUI({
    authStatus: "authenticated",
    pairingStatus: "active",
    presenceStatus: "subscribed",
    partnerOnline: true,
    partnerDisplayName: "Milo",
  });
  assert.equal(online.key, "partner_online");
  assert.equal(online.label, "Partner online");
  assert.equal(online.dotTone, "online");
  assert.equal(online.showOnlinePulse, true);
  assert.equal(online.dashboardTooltip, "Milo is online");
});

test("extractPartnerOnline ignores self tabs, handles stale presence, and detects live partner", () => {
  const now = Date.UTC(2026, 5, 1, 12, 0, 0);
  const freshIso = new Date(now - 30_000).toISOString();
  const staleIso = new Date(now - MAX_PRESENCE_AGE_MS - 1_000).toISOString();

  // Self presence only -> false
  assert.equal(
    extractPartnerOnline(
      { "user-a": [{ user_id: "user-a", online_at: freshIso }] },
      "user-a",
      "user-b",
      now
    ),
    false
  );

  // Stale partner presence only -> false
  assert.equal(
    extractPartnerOnline(
      { "user-b": [{ user_id: "user-b", online_at: staleIso }] },
      "user-a",
      "user-b",
      now
    ),
    false
  );

  // Fresh partner tab alongside stale partner tab -> true
  assert.equal(
    extractPartnerOnline(
      {
        "user-a": [{ user_id: "user-a", online_at: freshIso }],
        "user-b": [
          { user_id: "user-b", online_at: staleIso },
          { user_id: "user-b", online_at: freshIso },
        ],
      },
      "user-a",
      "user-b",
      now
    ),
    true
  );

  // Matched via record.user_id when presence key is custom ref -> true
  assert.equal(
    extractPartnerOnline(
      { "tab-ref-1": [{ user_id: "user-b", online_at: freshIso }] },
      "user-a",
      "user-b",
      now
    ),
    true
  );
});

test("resolveAvatarSource and getAvatarInitial handle Chibi JSON, URLs, malformed inputs, and unsafe URIs", () => {
  assert.equal(getAvatarInitial("sara"), "S");
  assert.equal(getAvatarInitial("   ", "G"), "G");

  const chibi = resolveAvatarSource(
    JSON.stringify({ skin: "#F8D5C2", hairStyle: "wavy" }),
    "Alice"
  );
  assert.equal(chibi.kind, "chibi");
  assert.equal(chibi.config.hairStyle, "wavy");

  const imgHttps = resolveAvatarSource("https://lh3.googleusercontent.com/a/photo.png", "Alice");
  assert.equal(imgHttps.kind, "image");
  assert.equal(imgHttps.src, "https://lh3.googleusercontent.com/a/photo.png");

  const malformed = resolveAvatarSource("{not-valid-json", "alice");
  assert.deepEqual(malformed, { kind: "initial", initial: "A" });

  const nonChibiJson = resolveAvatarSource('{"hello":"world"}', "bob");
  assert.deepEqual(nonChibiJson, { kind: "initial", initial: "B" });

  const unsafeScheme = resolveAvatarSource("javascript:alert(1)", "eve");
  assert.deepEqual(unsafeScheme, { kind: "initial", initial: "E" });

  const missing = resolveAvatarSource(null, null, "G");
  assert.deepEqual(missing, { kind: "initial", initial: "G" });
});

console.log(`\nAll ${passed} unit test suites passed.`);
