import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

function createMemoryStorage({ shouldThrow = false } = {}) {
  const store = new Map();
  return {
    store,
    get length() {
      if (shouldThrow) throw new Error("Storage blocked");
      return store.size;
    },
    key(index) {
      if (shouldThrow) throw new Error("Storage blocked");
      return Array.from(store.keys())[index] ?? null;
    },
    getItem(key) {
      if (shouldThrow) throw new Error("Storage blocked");
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      if (shouldThrow) throw new Error("Storage blocked");
      store.set(key, String(value));
    },
    removeItem(key) {
      if (shouldThrow) throw new Error("Storage blocked");
      store.delete(key);
    },
  };
}

function loadAnalyticsFixture(options = {}) {
  const source = readFileSync("src/lib/analytics.ts", "utf8");
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  }).outputText;

  const vercelCalls = [];
  const gaCalls = [];
  const timers = [];
  const sessionStorage = createMemoryStorage({ shouldThrow: options.blockStorage });
  const localStorage = createMemoryStorage({ shouldThrow: options.blockStorage });

  const win = options.ssr
    ? undefined
    : {
        location: {
          origin: options.origin ?? "https://pairfect.site",
          href: options.href ?? "https://pairfect.site/onboarding?code=9876&uid=secret#s=LEGACYSECRET",
          search: options.search ?? "?code=9876&uid=secret",
          hash: options.hash ?? "#s=LEGACYSECRET",
        },
        setTimeout(fn, delay) {
          timers.push({ fn, delay, ran: false });
          return timers.length;
        },
        va: options.vaBlocked ? undefined : () => {},
        gtag: options.gtagBlocked
          ? undefined
          : (...args) => {
              gaCalls.push(JSON.parse(JSON.stringify(args)));
            },
      };

  if (win) {
    if (options.throwingStorageGetters) {
      Object.defineProperty(win, "sessionStorage", {
        get() {
          throw new Error("SecurityError: sessionStorage access denied");
        },
      });
      Object.defineProperty(win, "localStorage", {
        get() {
          throw new Error("SecurityError: localStorage access denied");
        },
      });
    } else {
      win.sessionStorage = sessionStorage;
      win.localStorage = localStorage;
    }
  }

  const mod = { exports: {} };
  const context = {
    module: mod,
    exports: mod.exports,
    URL,
    ...(options.ssr
      ? {}
      : options.throwingStorageGetters
        ? { window: win }
        : { window: win, sessionStorage, localStorage }),
    console: { warn() {}, error() {} },
    process: { env: { NODE_ENV: options.nodeEnv ?? "production" } },
    require(name) {
      if (name === "@vercel/analytics") {
        return {
          track(...args) {
            const [eventName, params] = args;
            vercelCalls.push(
              args.length > 1
                ? { eventName, params: JSON.parse(JSON.stringify(params)), argCount: args.length }
                : { eventName, argCount: args.length },
            );
          },
        };
      }
      throw new Error(`Unexpected require: ${name}`);
    },
  };

  vm.runInNewContext(transpiled, context);

  function flushNextTimer() {
    const next = timers.find((t) => !t.ran);
    if (!next) return false;
    next.ran = true;
    next.fn();
    return true;
  }

  function flushAllTimers() {
    let safety = 0;
    while (flushNextTimer()) {
      safety += 1;
      if (safety > 50) throw new Error("Infinite timer loop detected");
    }
  }

  return {
    api: mod.exports,
    window: win,
    vercelCalls,
    gaCalls,
    timers,
    sessionStorage,
    localStorage,
    flushNextTimer,
    flushAllTimers,
  };
}

function loadResolveOnboardingStep() {
  const source = readFileSync("src/app/onboarding/page.tsx", "utf8");
  const sf = ts.createSourceFile("src/app/onboarding/page.tsx", source, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TSX);
  let helperNode = null;
  sf.forEachChild((node) => {
    if (ts.isFunctionDeclaration(node) && node.name?.text === "resolveOnboardingStep") {
      helperNode = node;
    }
  });
  assert(helperNode, "resolveOnboardingStep helper must exist in src/app/onboarding/page.tsx");

  const helperSource = source.slice(helperNode.getStart(sf), helperNode.getEnd());
  const wrapped = `
    type OnboardingStep = 1 | 2 | 3 | 4;
    interface ResolveOnboardingStepInput {
      connected: boolean;
      hosting: boolean;
      hasDisplayName: boolean;
      hasInviteLinkCode: boolean;
      manualStep: OnboardingStep | null;
    }
    ${helperSource}
    export { resolveOnboardingStep };
  `;
  const transpiled = ts.transpileModule(wrapped, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;

  const mod = { exports: {} };
  vm.runInNewContext(transpiled, { module: mod, exports: mod.exports });
  return mod.exports.resolveOnboardingStep;
}

test("sanitizeAnalyticsUrl and scrubVercelAnalyticsEvent strip query strings and hash fragments", () => {
  const f = loadAnalyticsFixture({ nodeEnv: "production" });

  assert.equal(
    f.api.sanitizeAnalyticsUrl("https://pairfect.site/onboarding?code=9876#s=SECRET"),
    "https://pairfect.site/onboarding",
  );
  assert.equal(
    f.api.sanitizeAnalyticsUrl("https://pairfect.site/signup?redirect=%2Fonboarding%3Fcode%3D9876"),
    "https://pairfect.site/signup",
  );
  assert.equal(
    f.api.sanitizeAnalyticsUrl("/onboarding?code=9876#s=SECRET"),
    "https://pairfect.site/onboarding",
  );
  assert.equal(
    f.api.sanitizeAnalyticsUrl("http://[invalid?code=9876#s=SECRET"),
    "http://[invalid",
  );

  const scrubbed = JSON.parse(
    JSON.stringify(
      f.api.scrubVercelAnalyticsEvent({
        type: "pageview",
        url: "https://pairfect.site/onboarding?code=9876#s=SECRET",
      }),
    ),
  );
  assert.deepEqual(scrubbed, {
    type: "pageview",
    url: "https://pairfect.site/onboarding",
  });
});

test("trackEvent and trackSignUp scrub GA4 page_location/referrer and never pass them to Vercel", () => {
  const f = loadAnalyticsFixture({
    nodeEnv: "production",
    href: "https://pairfect.site/signup?redirect=%2Fonboarding%3Fcode%3D9876#frag",
  });

  f.api.trackSignUp("google", false);
  f.api.trackEvent("custom_ping", {
    page_location: "https://pairfect.site/onboarding?code=9876#s=SECRET",
    page_referrer: "https://referrer.example/secret?token=123",
  });

  assert.deepEqual(f.gaCalls, [
    [
      "event",
      "sign_up",
      {
        method: "google",
        is_beta_tester: false,
        page_location: "https://pairfect.site/signup",
        page_referrer: "",
      },
    ],
    [
      "event",
      "custom_ping",
      {
        page_location: "https://pairfect.site/onboarding",
        page_referrer: "",
      },
    ],
  ]);

  assert.deepEqual(f.vercelCalls, [
    { eventName: "sign_up", params: { method: "google", is_beta_tester: false }, argCount: 2 },
    { eventName: "custom_ping", argCount: 1 },
  ]);
});

test("blocked window.gtag still dispatches Vercel Analytics immediately when window.va is ready", () => {
  const f = loadAnalyticsFixture({ gtagBlocked: true, nodeEnv: "production" });

  f.api.trackActivationEvent("partner_invite_opened", "1234");

  assert.equal(f.vercelCalls.length, 1);
  assert.deepEqual(f.vercelCalls[0], {
    eventName: "partner_invite_opened",
    argCount: 1,
  });
  assert.equal(f.gaCalls.length, 0);

  f.flushAllTimers();
  assert.deepEqual(
    f.timers.map((t) => t.delay),
    [200, 400, 800, 1600],
  );
  assert.equal(f.vercelCalls.length, 1);
  assert.equal(f.gaCalls.length, 0);
});

test("duplicate calls before window.gtag or window.va loads schedule only 1 timer chain per channel and wait for window.va", () => {
  const f = loadAnalyticsFixture({ gtagBlocked: true, vaBlocked: true, nodeEnv: "production" });

  f.api.trackActivationEvent("partner_invite_created", "pair-111");
  f.api.trackActivationEvent("partner_invite_created", "pair-111");

  // Neither channel fired yet; only 1 timer scheduled for vercel + 1 for ga
  assert.equal(f.vercelCalls.length, 0);
  assert.equal(f.gaCalls.length, 0);
  assert.equal(f.timers.length, 2);
  assert.deepEqual(
    f.timers.map((t) => t.delay),
    [200, 200],
  );
  // Vercel must NOT have falsely claimed dedupe before window.va existed
  assert.equal(f.localStorage.store.size, 0);

  // First retry at 200ms while both still absent -> schedules 400ms for each
  assert.equal(f.flushNextTimer(), true);
  assert.equal(f.flushNextTimer(), true);
  assert.equal(f.vercelCalls.length, 0);
  assert.equal(f.gaCalls.length, 0);
  assert.equal(f.timers.length, 4);

  // window.va loads first, gtag still absent
  f.window.va = () => {};
  assert.equal(f.flushNextTimer(), true);
  assert.equal(f.vercelCalls.length, 1);
  assert.deepEqual(f.vercelCalls[0], { eventName: "partner_invite_created", argCount: 1 });
  assert.equal(f.gaCalls.length, 0);

  // Now window.gtag loads
  f.window.gtag = (...args) => {
    f.gaCalls.push(JSON.parse(JSON.stringify(args)));
  };

  f.flushAllTimers();

  assert.equal(f.vercelCalls.length, 1);
  assert.equal(f.gaCalls.length, 1);
  assert.deepEqual(f.gaCalls[0], [
    "event",
    "partner_invite_created",
    {
      page_location: "https://pairfect.site/onboarding",
      page_referrer: "",
    },
  ]);

  // Subsequent repeat calls are deduplicated on both channels with zero new timers
  const timerCountBeforeRepeat = f.timers.length;
  f.api.trackActivationEvent("partner_invite_created", "pair-111");
  assert.equal(f.timers.length, timerCountBeforeRepeat);
  assert.equal(f.vercelCalls.length, 1);
  assert.equal(f.gaCalls.length, 1);
});

test("storage keys hash onceKey, respect sessionStorage vs localStorage scopes, and clearAnalyticsDedupeState sweeps all state", () => {
  const f = loadAnalyticsFixture({ nodeEnv: "production" });
  const rawInviteCode = "9876";
  const rawPairUuid = "pair-uuid-123";

  for (const sessionEvent of ["partner_invite_opened", "partner_invite_shared"]) {
    f.api.trackActivationEvent(sessionEvent, rawInviteCode);
    f.api.trackActivationEvent(sessionEvent, rawInviteCode);
  }
  for (const localEvent of ["partner_invite_created", "partner_pair_completed", "first_duo_strip_created"]) {
    f.api.trackActivationEvent(localEvent, rawPairUuid);
    f.api.trackActivationEvent(localEvent, rawPairUuid);
  }

  assert.equal(f.vercelCalls.length, 5);
  assert.equal(f.gaCalls.length, 5);
  assert.equal(f.sessionStorage.store.size, 4);
  assert.equal(f.localStorage.store.size, 6);

  const sessionKeys = Array.from(f.sessionStorage.store.keys());
  const localKeys = Array.from(f.localStorage.store.keys());

  for (const key of [...sessionKeys, ...localKeys]) {
    assert.equal(key.includes(rawInviteCode), false, `Storage key leaked raw invite code: ${key}`);
    assert.equal(key.includes(rawPairUuid), false, `Storage key leaked raw pairId: ${key}`);
    assert.match(key, /^pairfect\.analytics\.(vercel|ga)\.[a-z_]+\.[0-9a-f]{16}$/);
  }
  assert.equal(sessionKeys.every((k) => k.includes("partner_invite_opened") || k.includes("partner_invite_shared")), true);
  assert.equal(
    localKeys.every(
      (k) =>
        k.includes("partner_invite_created") ||
        k.includes("partner_pair_completed") ||
        k.includes("first_duo_strip_created"),
    ),
    true,
  );

  // Scoped clear removes only partner_invite_opened keys
  f.api.clearAnalyticsDedupeState({ onlyEvent: "partner_invite_opened" });
  assert.equal(f.sessionStorage.store.size, 2);
  assert.equal(f.localStorage.store.size, 6);
  f.api.trackActivationEvent("partner_invite_opened", rawInviteCode);
  assert.equal(f.vercelCalls.length, 6);
  assert.equal(f.gaCalls.length, 6);

  // Full clear sweeps both sessionStorage, localStorage, and in-memory sets
  f.api.clearAnalyticsDedupeState();
  assert.equal(f.sessionStorage.store.size, 0);
  assert.equal(f.localStorage.store.size, 0);
  f.api.trackActivationEvent("partner_pair_completed", rawPairUuid);
  assert.equal(f.vercelCalls.length, 7);
  assert.equal(f.gaCalls.length, 7);
});

test("activation payloads never leak onceKey, invite codes, user IDs, hashes, or query strings", () => {
  const f = loadAnalyticsFixture({
    nodeEnv: "production",
    href: "https://pairfect.site/onboarding?code=9876&user_id=usr_999#s=TOPSECRET",
  });

  const events = [
    ["partner_invite_created", "pair-uuid-secret-1", "https://pairfect.site/onboarding"],
    ["partner_invite_shared", "9876", "https://pairfect.site/onboarding"],
    ["partner_invite_opened", "9876", "https://pairfect.site/onboarding"],
    ["partner_pair_completed", "pair-uuid-secret-2", "https://pairfect.site/onboarding"],
    ["first_duo_strip_created", "pair-uuid-secret-3", "https://pairfect.site/photo-booth"],
  ];

  for (const [eventName, onceKey, expectedLocation] of events) {
    f.api.trackActivationEvent(eventName, onceKey);
    const vercelCall = f.vercelCalls.at(-1);
    const gaPayload = f.gaCalls.at(-1)[2];

    assert.equal(vercelCall.argCount, 1);
    assert.deepEqual(Object.keys(gaPayload).sort(), ["page_location", "page_referrer"]);
    assert.equal(gaPayload.page_location, expectedLocation);
    assert.equal(gaPayload.page_referrer, "");
    const serialized = JSON.stringify({ vercelCall, gaPayload });
    assert.equal(serialized.includes(onceKey), false);
    assert.equal(serialized.includes("9876"), false);
    assert.equal(serialized.includes("usr_999"), false);
    assert.equal(serialized.includes("TOPSECRET"), false);
    assert.equal(serialized.includes("?"), false);
    assert.equal(serialized.includes("#"), false);
  }
});

test("throwing window.sessionStorage/localStorage getters stay throw-safe and deduplicate in-memory", () => {
  const f = loadAnalyticsFixture({ nodeEnv: "production", throwingStorageGetters: true });

  assert.doesNotThrow(() => f.api.clearAnalyticsDedupeState());
  assert.doesNotThrow(() => f.api.trackActivationEvent("partner_pair_completed", "pair-sec-1"));
  assert.doesNotThrow(() => f.api.trackActivationEvent("partner_pair_completed", "pair-sec-1"));
  assert.equal(f.vercelCalls.length, 1);
  assert.equal(f.gaCalls.length, 1);

  assert.doesNotThrow(() => f.api.trackPaymentConfirmed("ord-sec-1", "INR", 499));
  assert.doesNotThrow(() => f.api.trackPaymentConfirmed("ord-sec-1", "INR", 499));
  assert.equal(f.vercelCalls.length, 2);
  assert.equal(f.gaCalls.length, 2);

  assert.doesNotThrow(() => f.api.clearAnalyticsDedupeState());
  assert.doesNotThrow(() => f.api.trackActivationEvent("partner_pair_completed", "pair-sec-1"));
  assert.equal(f.vercelCalls.length, 3);
  assert.equal(f.gaCalls.length, 3);
});

test("blocked storage still deduplicates in-memory; non-production skips Vercel; SSR is a safe no-op", () => {
  const blocked = loadAnalyticsFixture({ nodeEnv: "production", blockStorage: true });
  blocked.api.trackActivationEvent("partner_pair_completed", "pair-999");
  blocked.api.trackActivationEvent("partner_pair_completed", "pair-999");
  assert.equal(blocked.vercelCalls.length, 1);
  assert.equal(blocked.gaCalls.length, 1);

  // Clearing dedupe state resets in-memory dedupe even when storage is blocked
  blocked.api.clearAnalyticsDedupeState();
  blocked.api.trackActivationEvent("partner_pair_completed", "pair-999");
  assert.equal(blocked.vercelCalls.length, 2);
  assert.equal(blocked.gaCalls.length, 2);

  const dev = loadAnalyticsFixture({ nodeEnv: "development" });
  dev.api.trackActivationEvent("partner_invite_opened", "1234");
  assert.equal(dev.vercelCalls.length, 0);
  assert.equal(dev.gaCalls.length, 1);

  const ssr = loadAnalyticsFixture({ ssr: true, nodeEnv: "production" });
  assert.doesNotThrow(() => ssr.api.trackActivationEvent("partner_invite_opened", "1234"));
  assert.doesNotThrow(() => ssr.api.clearAnalyticsDedupeState());
  assert.equal(ssr.vercelCalls.length, 0);
  assert.equal(ssr.gaCalls.length, 0);
});

test("trackRitualCompleted dispatches letter_sent, letter_opened, and whisper_sent cleanly", () => {
  const f = loadAnalyticsFixture({
    nodeEnv: "production",
    href: "https://pairfect.site/love-letter?draft=1#secret",
  });

  f.api.trackRitualCompleted("letter_sent", { scheduled: true, style: "classic", ignored: undefined });
  f.api.trackRitualCompleted("letter_opened");
  f.api.trackRitualCompleted("whisper_sent", { mood: "romantic" });

  assert.deepEqual(f.vercelCalls, [
    { eventName: "ritual_completed", params: { ritual: "letter_sent", scheduled: true, style: "classic" }, argCount: 2 },
    { eventName: "ritual_completed", params: { ritual: "letter_opened" }, argCount: 2 },
    { eventName: "ritual_completed", params: { ritual: "whisper_sent", mood: "romantic" }, argCount: 2 },
  ]);
  assert.deepEqual(f.gaCalls, [
    [
      "event",
      "ritual_completed",
      {
        ritual: "letter_sent",
        scheduled: true,
        style: "classic",
        page_location: "https://pairfect.site/love-letter",
        page_referrer: "",
      },
    ],
    [
      "event",
      "ritual_completed",
      {
        ritual: "letter_opened",
        page_location: "https://pairfect.site/love-letter",
        page_referrer: "",
      },
    ],
    [
      "event",
      "ritual_completed",
      {
        ritual: "whisper_sent",
        mood: "romantic",
        page_location: "https://pairfect.site/love-letter",
        page_referrer: "",
      },
    ],
  ]);
});

test("resolveOnboardingStep skips Step 1 when display_name exists unless user clicked Back", () => {
  const resolveOnboardingStep = loadResolveOnboardingStep();

  assert.equal(
    resolveOnboardingStep({
      connected: false,
      hosting: false,
      hasDisplayName: true,
      hasInviteLinkCode: false,
      manualStep: null,
    }),
    2,
  );

  assert.equal(
    resolveOnboardingStep({
      connected: false,
      hosting: false,
      hasDisplayName: true,
      hasInviteLinkCode: true,
      manualStep: null,
    }),
    3,
  );

  assert.equal(
    resolveOnboardingStep({
      connected: false,
      hosting: false,
      hasDisplayName: true,
      hasInviteLinkCode: false,
      manualStep: 1,
    }),
    1,
  );

  assert.equal(
    resolveOnboardingStep({
      connected: false,
      hosting: false,
      hasDisplayName: false,
      hasInviteLinkCode: true,
      manualStep: null,
    }),
    1,
  );

  assert.equal(
    resolveOnboardingStep({
      connected: false,
      hosting: true,
      hasDisplayName: true,
      hasInviteLinkCode: false,
      manualStep: 1,
    }),
    3,
  );
  assert.equal(
    resolveOnboardingStep({
      connected: true,
      hosting: false,
      hasDisplayName: true,
      hasInviteLinkCode: false,
      manualStep: 1,
    }),
    4,
  );
});

test("layout, privacy-safe-analytics, partner-invite, auth-provider, onboarding, signup, love-letter, and whisper invariants", () => {
  const layoutSrc = readFileSync("src/app/layout.tsx", "utf8");
  assert.match(layoutSrc, /<PrivacySafeAnalytics\b/);
  assert.match(layoutSrc, /send_page_view:\s*false/);
  assert.match(layoutSrc, /page_location:\s*window\.location\.origin\s*\+\s*window\.location\.pathname/);
  assert.match(layoutSrc, /page_referrer:\s*''/);
  assert.equal(layoutSrc.includes("<GoogleAnalytics"), false);

  const privacyAnalyticsSrc = readFileSync("src/components/privacy-safe-analytics.tsx", "utf8");
  assert.match(privacyAnalyticsSrc, /beforeSend=\{scrubVercelAnalyticsEvent\}/);
  assert.match(privacyAnalyticsSrc, /usePathname\(\)/);
  const gtagSetIdx = privacyAnalyticsSrc.indexOf('window.gtag("set"');
  const gtagPageViewIdx = privacyAnalyticsSrc.indexOf('window.gtag("event", "page_view"');
  assert(gtagSetIdx > 0 && gtagPageViewIdx > gtagSetIdx, 'window.gtag("set", ...) must run before page_view');

  const partnerInviteSrc = readFileSync("src/lib/partner-invite.ts", "utf8");
  assert.equal(partnerInviteSrc.includes("@/lib/analytics"), false);

  const authProviderSrc = readFileSync("src/components/providers/auth-provider.tsx", "utf8");
  assert.match(authProviderSrc, /clearPendingPartnerInvite\(\)/);
  assert.match(authProviderSrc, /clearAnalyticsDedupeState\(\)/);

  const onboardingSrc = readFileSync("src/app/onboarding/page.tsx", "utf8");
  assert.match(onboardingSrc, /useSearchParams\(\)/);
  assert.match(onboardingSrc, /<Suspense\b/);
  assert.equal(onboardingSrc.includes("new URLSearchParams(typeof window"), false);
  assert.equal(/if\s*\(\s*secret\s*\|\|\s*legacyKey\s*\)/.test(onboardingSrc), false);
  assert.match(onboardingSrc, /readPendingPartnerInvite\(inviteLinkCode\)/);
  assert.match(onboardingSrc, /detectedSecretBytes\.current\s*=\s*secret\s*\?\s*decodeCrockfordBase32\(secret\)\s*:\s*null/);
  assert.match(onboardingSrc, /trackActivationEvent\("partner_invite_opened",\s*inviteLinkCode\)/);
  assert.match(onboardingSrc, /trackActivationEvent\("partner_invite_created",\s*createdPair\.id\)/);
  assert.match(onboardingSrc, /trackActivationEvent\("partner_invite_shared",/);
  assert.match(onboardingSrc, /trackActivationEvent\("partner_pair_completed",\s*data\.pairId\)/);
  assert.equal(
    (onboardingSrc.match(/clearAnalyticsDedupeState\(\{\s*onlyEvent:\s*"partner_invite_opened"\s*\}\)/g) || []).length,
    4,
  );
  // Invite-link path keeps inviteLinkCode intact across refreshSession(false)
  const refreshIdx = onboardingSrc.indexOf("await refreshSession(false);", onboardingSrc.indexOf("handleJoinPair"));
  const dismissAfterRefreshIdx = onboardingSrc.indexOf("setDismissedInviteCode(urlInviteCode);", refreshIdx);
  assert(refreshIdx > 0 && dismissAfterRefreshIdx > refreshIdx, "setDismissedInviteCode must run after refreshSession(false) in handleJoinPair");

  // Ensure Next.js App Router page.tsx does not introduce illegal named exports
  const sf = ts.createSourceFile("src/app/onboarding/page.tsx", onboardingSrc, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TSX);
  const namedExports = [];
  sf.forEachChild((node) => {
    const mods = ts.canHaveModifiers(node) ? ts.getModifiers(node) : undefined;
    const isExported = mods?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
    const isDefault = mods?.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword);
    if (isExported && !isDefault) namedExports.push(node.getText(sf).slice(0, 40));
  });
  assert.deepEqual(namedExports, []);

  const signupSrc = readFileSync("src/app/signup/page.tsx", "utf8");
  assert.match(signupSrc, /trackSignUp\("google",\s*betaEnabled\)/);
  assert.match(signupSrc, /trackSignUp\("email",\s*betaEnabled\)/);

  const loveLetterSrc = readFileSync("src/app/love-letter/page.tsx", "utf8");
  assert.match(loveLetterSrc, /trackRitualCompleted\("letter_sent",\s*\{/);
  assert.match(loveLetterSrc, /activeLetter\.is_opened/);
  assert.match(loveLetterSrc, /setActiveLetter\(/);
  assert.match(loveLetterSrc, /trackRitualCompleted\("letter_opened"\)/);

  const whisperSrc = readFileSync("src/components/whisper/whisper-recorder-modal.tsx", "utf8");
  assert.match(whisperSrc, /trackRitualCompleted\("whisper_sent",\s*\{\s*mood:\s*moodTag\s*\}\)/);
});
