import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

function loadDashboardDataModule() {
  const source = readFileSync("src/app/dashboard/dashboard-data.ts", "utf8");
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  }).outputText;

  const mod = { exports: {} };
  const context = {
    module: mod,
    exports: mod.exports,
    Date,
    Math,
    Number,
    Array,
    Set,
    Error,
    AbortController,
    AbortSignal,
    encodeURIComponent,
    require(name) {
      if (name === "react") {
        return {
          useEffect() {},
          useState(initial) {
            return [typeof initial === "function" ? initial() : initial, () => {}];
          },
          useSyncExternalStore(_sub, getSnap) {
            return getSnap();
          },
        };
      }
      throw new Error(`Unexpected require in dashboard-data.ts: ${name}`);
    },
  };

  vm.runInNewContext(transpiled, context);
  return mod.exports;
}

function loadNavigationRouteHelpers() {
  const source = readFileSync("src/components/navigation.tsx", "utf8");
  const sf = ts.createSourceFile(
    "src/components/navigation.tsx",
    source,
    ts.ScriptTarget.ES2022,
    true,
    ts.ScriptKind.TSX
  );

  const wantedNames = new Set([
    "DATE_NIGHT_ROUTES",
    "KEEPSAKES_ROUTES",
    "matchesRoute",
    "isHomeRoute",
    "isDateNightRoute",
    "isKeepsakesRoute",
    "isDesktopActivitiesRoute",
    "isDesktopSharedWallRoute",
  ]);
  const snippets = [];

  sf.forEachChild((node) => {
    if (ts.isFunctionDeclaration(node) && node.name && wantedNames.has(node.name.text)) {
      snippets.push(source.slice(node.getStart(sf), node.getEnd()));
    } else if (ts.isVariableStatement(node)) {
      const hasWanted = node.declarationList.declarations.some(
        (decl) => ts.isIdentifier(decl.name) && wantedNames.has(decl.name.text)
      );
      if (hasWanted) {
        snippets.push(source.slice(node.getStart(sf), node.getEnd()));
      }
    }
  });

  assert.equal(
    snippets.length,
    wantedNames.size,
    `Expected all ${wantedNames.size} exported route helpers in src/components/navigation.tsx`
  );

  const transpiled = ts.transpileModule(snippets.join("\n\n"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;

  const mod = { exports: {} };
  vm.runInNewContext(transpiled, { module: mod, exports: mod.exports });
  return mod.exports;
}

const plain = (value) => JSON.parse(JSON.stringify(value));

test("computeDaysTogether handles unset/invalid dates, same day, future dates, and multi-day spans", () => {
  const { computeDaysTogether } = loadDashboardDataModule();
  const nowMs = new Date(2026, 4, 15, 14, 30, 0).getTime(); // May 15, 2026

  assert.deepEqual(plain(computeDaysTogether(null, nowMs)), {
    daysTogether: 1,
    anniversaryNotSet: true,
    anniversaryDateFormatted: "",
  });
  assert.deepEqual(plain(computeDaysTogether("", nowMs)), {
    daysTogether: 1,
    anniversaryNotSet: true,
    anniversaryDateFormatted: "",
  });
  assert.deepEqual(plain(computeDaysTogether("not-a-date", nowMs)), {
    daysTogether: 1,
    anniversaryNotSet: true,
    anniversaryDateFormatted: "",
  });
  assert.deepEqual(plain(computeDaysTogether("2025-02-29", nowMs)), {
    daysTogether: 1,
    anniversaryNotSet: true,
    anniversaryDateFormatted: "",
  });

  const sameDay = computeDaysTogether("2026-05-15", nowMs);
  assert.equal(sameDay.daysTogether, 1);
  assert.equal(sameDay.anniversaryNotSet, false);
  assert.equal(sameDay.anniversaryDateFormatted, "May 15, 2026");

  const tenDays = computeDaysTogether("2026-05-06", nowMs);
  assert.equal(tenDays.daysTogether, 10);
  assert.equal(tenDays.anniversaryNotSet, false);
  assert.equal(tenDays.anniversaryDateFormatted, "May 6, 2026");

  const futureDate = computeDaysTogether("2026-06-01", nowMs);
  assert.equal(futureDate.daysTogether, 1);
  assert.equal(futureDate.anniversaryNotSet, false);
});

test("computeNextAnniversary resolves Day-1 roll, upcoming/past-year dates, leap days, and invalid inputs", () => {
  const { computeNextAnniversary } = loadDashboardDataModule();

  const may15 = new Date(2026, 4, 15, 18, 0, 0).getTime();

  // Day-1 couple paired today rolls to next year's 1st anniversary, NOT Today
  assert.deepEqual(plain(computeNextAnniversary("2026-05-15", may15)), {
    daysUntil: 365,
    dateFormatted: "May 15, 2027",
  });

  // Prior-year anniversary falling on today
  assert.deepEqual(plain(computeNextAnniversary("2023-05-15", may15)), {
    daysUntil: 0,
    dateFormatted: "May 15, 2026",
  });

  // Prior-year upcoming anniversary in current year
  assert.deepEqual(plain(computeNextAnniversary("2023-05-25", may15)), {
    daysUntil: 10,
    dateFormatted: "May 25, 2026",
  });

  // Past-in-year anniversary rolls cleanly to next year
  assert.deepEqual(plain(computeNextAnniversary("2023-05-14", may15)), {
    daysUntil: 364,
    dateFormatted: "May 14, 2027",
  });

  // Leap day (2024-02-29) observed Feb 28 in non-leap 2026 and Feb 29 in leap 2028
  const feb28NonLeap = new Date(2026, 1, 28, 9, 0, 0).getTime();
  assert.deepEqual(plain(computeNextAnniversary("2024-02-29", feb28NonLeap)), {
    daysUntil: 0,
    dateFormatted: "February 28, 2026",
  });

  const mar1BeforeLeap = new Date(2027, 2, 1, 9, 0, 0).getTime();
  assert.deepEqual(plain(computeNextAnniversary("2024-02-29", mar1BeforeLeap)), {
    daysUntil: 365,
    dateFormatted: "February 29, 2028",
  });

  const feb29Leap = new Date(2028, 1, 29, 9, 0, 0).getTime();
  assert.deepEqual(plain(computeNextAnniversary("2024-02-29", feb29Leap)), {
    daysUntil: 0,
    dateFormatted: "February 29, 2028",
  });

  // Day-1 leap-day couple rolls to Feb 28 of the following non-leap year
  assert.deepEqual(plain(computeNextAnniversary("2028-02-29", feb29Leap)), {
    daysUntil: 365,
    dateFormatted: "February 28, 2029",
  });

  // Invalid / unset strings return null
  assert.equal(computeNextAnniversary("2025-02-29", may15), null);
  assert.equal(computeNextAnniversary("2025-13-01", may15), null);
  assert.equal(computeNextAnniversary("invalid", may15), null);
  assert.equal(computeNextAnniversary(null, may15), null);
  assert.equal(computeNextAnniversary(undefined, may15), null);
});

test("computeDaysUntilAnniversary delegates cleanly for Day-1, exact today, same-year future, past-year roll, leap day, and invalid inputs", () => {
  const { computeDaysUntilAnniversary } = loadDashboardDataModule();

  // Exact today for prior-year couple = 0; Day-1 couple = 365
  const may15 = new Date(2026, 4, 15, 18, 0, 0).getTime();
  assert.equal(computeDaysUntilAnniversary("2023-05-15", may15), 0);
  assert.equal(computeDaysUntilAnniversary("2026-05-15", may15), 365);

  // Future date in same year (May 15 -> May 25 = 10 days)
  assert.equal(computeDaysUntilAnniversary("2023-05-25", may15), 10);

  // Past date in same year rolls cleanly to next year (May 15, 2026 -> May 14, 2027 = 364 days)
  assert.equal(computeDaysUntilAnniversary("2023-05-14", may15), 364);

  // Valid leap day (2024-02-29) observed on Feb 28 in non-leap year 2026 and Feb 29 in leap year 2028
  const feb28NonLeap = new Date(2026, 1, 28, 9, 0, 0).getTime();
  assert.equal(computeDaysUntilAnniversary("2024-02-29", feb28NonLeap), 0);
  const mar1BeforeLeap = new Date(2027, 2, 1, 9, 0, 0).getTime();
  assert.equal(computeDaysUntilAnniversary("2024-02-29", mar1BeforeLeap), 365);
  const feb29Leap = new Date(2028, 1, 29, 9, 0, 0).getTime();
  assert.equal(computeDaysUntilAnniversary("2024-02-29", feb29Leap), 0);

  // Invalid leap day (2025 is not a leap year) and invalid/unset strings return null
  assert.equal(computeDaysUntilAnniversary("2025-02-29", may15), null);
  assert.equal(computeDaysUntilAnniversary("2025-13-01", may15), null);
  assert.equal(computeDaysUntilAnniversary("invalid", may15), null);
  assert.equal(computeDaysUntilAnniversary(null, may15), null);
  assert.equal(computeDaysUntilAnniversary(undefined, may15), null);
});

test("getUpcomingMilestone calculates next milestone, daysToGo, and clamped percentage", () => {
  const { getUpcomingMilestone } = loadDashboardDataModule();

  assert.deepEqual(plain(getUpcomingMilestone(1)), {
    next: { days: 7, label: "1 Week" },
    daysToGo: 6,
    percent: 14,
  });

  assert.deepEqual(plain(getUpcomingMilestone(7)), {
    next: { days: 14, label: "2 Weeks" },
    daysToGo: 7,
    percent: 50,
  });

  assert.deepEqual(plain(getUpcomingMilestone(100)), {
    next: { days: 180, label: "6 Months" },
    daysToGo: 80,
    percent: 56,
  });

  assert.deepEqual(plain(getUpcomingMilestone(1000)), {
    next: { days: 1100, label: "1,100 Days" },
    daysToGo: 100,
    percent: 91,
  });

  // Floor guard for invalid / zero days
  const zeroResult = getUpcomingMilestone(0);
  assert.equal(zeroResult.next.days, 7);
  assert.ok(zeroResult.percent >= 5 && zeroResult.percent <= 100);
});

test("getTodayRitualPrompt matches all 4 spec dayparts (Morning, Afternoon, Evening, Late night)", () => {
  const { getTodayRitualPrompt } = loadDashboardDataModule();

  for (const hour of [5, 8, 11]) {
    assert.deepEqual(plain(getTodayRitualPrompt(hour)), {
      greeting: "Good morning",
      prompt: "What made you smile this morning?",
    });
  }

  for (const hour of [12, 15, 17]) {
    assert.deepEqual(plain(getTodayRitualPrompt(hour)), {
      greeting: "Good afternoon",
      prompt: "What made you smile today?",
    });
  }

  for (const hour of [18, 20, 22]) {
    assert.deepEqual(plain(getTodayRitualPrompt(hour)), {
      greeting: "Good evening",
      prompt: "One small thing you loved today?",
    });
  }

  for (const hour of [23, 0, 2, 4]) {
    assert.deepEqual(plain(getTodayRitualPrompt(hour)), {
      greeting: "Good evening",
      prompt: "Leave a quiet note for tomorrow morning?",
    });
  }
});

test("navigation route active-state helpers classify every Home, Date night, Keepsakes, and desktop sidebar route accurately", () => {
  const {
    matchesRoute,
    isHomeRoute,
    isDateNightRoute,
    isKeepsakesRoute,
    isDesktopActivitiesRoute,
    isDesktopSharedWallRoute,
  } = loadNavigationRouteHelpers();

  assert.equal(matchesRoute("/play", "/play"), true);
  assert.equal(matchesRoute("/play/love-match", "/play"), true);
  assert.equal(matchesRoute("/playground", "/play"), false);

  const homePaths = ["/dashboard", "/home"];
  const dateNightPaths = [
    "/play",
    "/play/love-match",
    "/photo-booth",
    "/cinema",
    "/roulette",
    "/quiz",
    "/iq-duel",
    "/riddle",
    "/vibe-judge",
    "/focus",
  ];
  const keepsakesPaths = [
    "/moments",
    "/moments/123",
    "/fridge",
    "/love-letter",
    "/bouquet",
    "/gratitude-jar",
    "/whisper",
    "/mixtape",
  ];

  for (const path of homePaths) {
    assert.equal(isHomeRoute(path), true, `Expected Home active for ${path}`);
    assert.equal(isDateNightRoute(path), false, `Expected Date night inactive for ${path}`);
    assert.equal(isKeepsakesRoute(path), false, `Expected Keepsakes inactive for ${path}`);
  }

  for (const path of dateNightPaths) {
    assert.equal(isDateNightRoute(path), true, `Expected Date night active for ${path}`);
    assert.equal(isHomeRoute(path), false, `Expected Home inactive for ${path}`);
    assert.equal(isKeepsakesRoute(path), false, `Expected Keepsakes inactive for ${path}`);
  }

  for (const path of keepsakesPaths) {
    assert.equal(isKeepsakesRoute(path), true, `Expected Keepsakes active for ${path}`);
    assert.equal(isHomeRoute(path), false, `Expected Home inactive for ${path}`);
    assert.equal(isDateNightRoute(path), false, `Expected Date night inactive for ${path}`);
  }

  for (const other of ["/settings", "/profile", "/calendar", "/journal"]) {
    assert.equal(isHomeRoute(other), false);
    assert.equal(isDateNightRoute(other), false);
    assert.equal(isKeepsakesRoute(other), false);
    assert.equal(isDesktopActivitiesRoute(other), false);
    assert.equal(isDesktopSharedWallRoute(other), false);
  }

  // Desktop sidebar Shared Wall and Activities are scoped to avoid duplicate aria-current="page"
  assert.equal(isDesktopActivitiesRoute("/play"), true);
  assert.equal(isDesktopActivitiesRoute("/play/love-match"), true);
  for (const path of ["/photo-booth", "/cinema", "/roulette", "/quiz", "/iq-duel", "/riddle", "/vibe-judge", "/focus"]) {
    assert.equal(
      isDesktopActivitiesRoute(path),
      false,
      `Desktop Activities link must not duplicate active state on ${path}`
    );
  }

  assert.equal(isDesktopSharedWallRoute("/moments"), true);
  assert.equal(isDesktopSharedWallRoute("/moments/123"), true);
  assert.equal(isDesktopSharedWallRoute("/fridge"), true);
  for (const path of ["/love-letter", "/bouquet", "/gratitude-jar", "/whisper", "/mixtape"]) {
    assert.equal(
      isDesktopSharedWallRoute(path),
      false,
      `Desktop Shared Wall link must not duplicate active state on ${path}`
    );
  }
});

test("dashboard/page.tsx satisfies unified DOM, zero-timer, WCAG contrast, modal mount, and Next.js export invariants", () => {
  const pageSrc = readFileSync("src/app/dashboard/page.tsx", "utf8");

  // Single MeanwhileCard mount
  const meanwhileMounts = pageSrc.match(/<MeanwhileCard\b/g) || [];
  assert.equal(meanwhileMounts.length, 1, "MeanwhileCard must be mounted exactly once");

  // Zero 1s countdown timer, dead visibility state, or removed gimmick/placeholder chrome
  const forbiddenTokens = [
    "LiveCountdownTimer",
    "computeCountdown",
    "setInterval",
    "tabActive",
    "subscribeVisibility",
    "KEEPSAKE_MEMORIES",
    "DATE_CARD_DECK",
    "BorderBeam",
    "CardFlip",
    "MorphingDialog",
    "JournalCard",
    "EnvelopePreview",
    "GratitudeJarPreview",
    "CoupleBeansMascot",
    "AvatarStack",
    "motion.main",
    "hidden lg:block",
    "#F0628C",
    "bg-[var(--burgundy)]",
    'backgroundColor: "var(--burgundy)"',
  ];
  for (const token of forbiddenTokens) {
    assert.equal(
      pageSrc.includes(token),
      false,
      `Forbidden token "${token}" must not appear in src/app/dashboard/page.tsx`
    );
  }
  assert.equal(
    /(?:^|[\s"'`])lg:hidden(?=$|[\s"'`])/.test(pageSrc),
    false,
    'Forbidden standalone class "lg:hidden" must not appear in src/app/dashboard/page.tsx'
  );

  // CitySelectorModal and PlusPaywallModal mounted once at root of <main> after </aside>
  const asideCloseIdx = pageSrc.indexOf("</aside>");
  const cityModalIdx = pageSrc.indexOf("<CitySelectorModal");
  const paywallModalIdx = pageSrc.indexOf("<PlusPaywallModal");
  assert.ok(asideCloseIdx > 0, "Expected </aside> companion rail in dashboard/page.tsx");
  assert.ok(
    cityModalIdx > asideCloseIdx,
    "CitySelectorModal must be mounted at root of <main> outside responsive wrappers"
  );
  assert.ok(
    paywallModalIdx > asideCloseIdx,
    "PlusPaywallModal must be mounted at root of <main>"
  );

  // Shared summary error banner + trial banner WCAG AA color (#B42555 on #FFE8F0)
  assert.match(pageSrc, /summary\.status === "error"/);
  assert.match(pageSrc, /Shared updates couldn&apos;t load\./);
  assert.match(pageSrc, /bg-\[#FFE8F0\]/);
  assert.match(pageSrc, /text-\[#B42555\]/);
  assert.match(pageSrc, /data-testid="dashboard-partner-presence"/);
  assert.match(pageSrc, /data-presence-state=\{profilePresence\.key\}/);
  assert.match(pageSrc, /computeNextAnniversary\(/);
  assert.match(pageSrc, /nextAnniversary\.dateFormatted/);

  // Zero illegal named exports in Next.js App Router page.tsx
  const sf = ts.createSourceFile(
    "src/app/dashboard/page.tsx",
    pageSrc,
    ts.ScriptTarget.ES2022,
    true,
    ts.ScriptKind.TSX
  );
  const namedExports = [];
  sf.forEachChild((node) => {
    const mods = ts.canHaveModifiers(node) ? ts.getModifiers(node) : undefined;
    const isExported = mods?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
    const isDefault = mods?.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword);
    if (isExported && !isDefault) {
      namedExports.push(node.getText(sf).slice(0, 60));
    }
    if (ts.isExportDeclaration(node)) {
      namedExports.push(node.getText(sf).slice(0, 60));
    }
  });
  assert.deepEqual(namedExports, [], "page.tsx must export ONLY default");
});

test("PushOptInBanner, MeanwhileCard, MorphPopover, Navigation, and MemoryResurfacingCard uphold Phase 2 safety & WCAG invariants", () => {
  // 1. PushOptInBanner: every localStorage reference must sit inside a try/catch block
  const pushSrc = readFileSync("src/components/push-opt-in-banner.tsx", "utf8");
  assert.equal(pushSrc.includes("mb-6"), false, "PushOptInBanner must not hardcode mb-6");
  assert.match(pushSrc, /bg-\[var\(--action\)\]/);
  assert.match(pushSrc, /min-h-11/);

  const pushSf = ts.createSourceFile(
    "src/components/push-opt-in-banner.tsx",
    pushSrc,
    ts.ScriptTarget.ES2022,
    true,
    ts.ScriptKind.TSX
  );
  let storageRefs = 0;
  function visit(node, inTry) {
    const nextInTry = inTry || ts.isTryStatement(node);
    if (ts.isIdentifier(node) && node.text === "localStorage") {
      storageRefs += 1;
      assert.equal(
        nextInTry,
        true,
        "Every localStorage access in PushOptInBanner must be wrapped in try/catch"
      );
    }
    ts.forEachChild(node, (child) => visit(child, nextInTry));
  }
  visit(pushSf, false);
  assert.ok(storageRefs >= 2, "Expected guarded localStorage getItem and setItem calls");

  // 2. Navigation: desktop top-right Send hug hidden on /dashboard, 44px mobile avatar tap target, desktop Shared Wall decoupled from isKeepsakesRoute
  const navSrc = readFileSync("src/components/navigation.tsx", "utf8");
  assert.match(navSrc, /isPairedActive && !isHomeActive/);
  assert.match(navSrc, /bg-\[#FFF2F6\]/);
  const mobileAvatarLinkMatch = navSrc.match(/<Link\b[^>]*data-testid="mobile-header-avatar"[^>]*>/);
  assert.ok(mobileAvatarLinkMatch, "Expected mobile-header-avatar Link in navigation.tsx");
  assert.match(
    mobileAvatarLinkMatch[0],
    /min-w-11 min-h-11/,
    "mobile-header-avatar Link must provide a >=44x44px touch target"
  );
  const primaryNavMatch = navSrc.match(/const primaryNavLinks = \[[\s\S]*?\];/);
  assert.ok(primaryNavMatch, "Expected primaryNavLinks definition in navigation.tsx");
  assert.equal(
    primaryNavMatch[0].includes("isKeepsakesRoute"),
    false,
    "Desktop Shared Wall must not be coupled to isKeepsakesRoute"
  );
  assert.equal(
    primaryNavMatch[0].includes("isMemoriesActive"),
    false,
    "Desktop Shared Wall must not reuse mobile isMemoriesActive"
  );
  assert.match(
    primaryNavMatch[0],
    /Shared Wall[\s\S]*isDesktopSharedWallActive/,
    "Desktop Shared Wall must use scoped isDesktopSharedWallActive"
  );
  assert.match(
    primaryNavMatch[0],
    /Activities[\s\S]*isDesktopActivitiesActive/,
    "Desktop Activities must use scoped isDesktopActivitiesActive"
  );

  // 3. MorphPopover: 44px tap targets on touch viewports (< lg), --action submit, --error-ink, 320px clamp
  const morphSrc = readFileSync("src/components/ui/morph-popover.tsx", "utf8");
  assert.match(morphSrc, /const BUTTON_HEIGHT = 44/);
  assert.match(morphSrc, /min-h-11/);
  assert.equal(
    morphSrc.includes("min-h-10"),
    false,
    "MorphPopover Cancel/Send buttons must not use sub-44px min-h-10"
  );
  assert.equal(
    morphSrc.includes("sm:min-h-9"),
    false,
    "MorphPopover Cancel/Send buttons must not shrink below 44px at sm/md touch viewports"
  );
  const morphActionBtns = morphSrc.match(/min-h-11 lg:min-h-9/g) || [];
  assert.ok(
    morphActionBtns.length >= 2,
    "Both Cancel and Send buttons in MorphPopover must use min-h-11 lg:min-h-9"
  );
  assert.match(morphSrc, /bg-\[var\(--action\)\]/);
  assert.match(morphSrc, /text-\[var\(--error-ink\)\]/);
  assert.match(morphSrc, /max-w-\[calc\(100vw-2rem\)\]/);
  assert.equal(morphSrc.includes("bg-[var(--burgundy)]"), false);

  // 4. MeanwhileCard: visible waiting_partner, 60_000 interval, AbortController, sr-only without overriding aria-label, zero contrast violations
  const meanwhileSrc = readFileSync("src/components/meanwhile-card.tsx", "utf8");
  assert.match(meanwhileSrc, /data\.state === "waiting_partner"/);
  assert.match(meanwhileSrc, /waiting for \{partnerName\}/);
  assert.match(meanwhileSrc, /60_000/);
  assert.match(meanwhileSrc, /new AbortController\(\)/);
  assert.match(meanwhileSrc, /fetch\("\/api\/meanwhile",\s*\{\s*signal:\s*controller\.signal\s*\}\)/);
  assert.match(meanwhileSrc, /controller\.abort\(\)/);
  assert.match(meanwhileSrc, /AbortError/);
  assert.equal(
    meanwhileSrc.includes('aria-label={`Shared sky'),
    false,
    "MeanwhileCard complete button must not override visible sky data with aria-label"
  );
  const completeBranchIdx = meanwhileSrc.indexOf('data.state === "complete"');
  assert.ok(completeBranchIdx > 0, "Expected complete branch in meanwhile-card.tsx");
  const completeBranch = meanwhileSrc.slice(completeBranchIdx);
  const completeButtonMatch = completeBranch.match(/<button[\s\S]*?>/);
  assert.ok(completeButtonMatch, "Expected complete state <button> in meanwhile-card.tsx");
  assert.equal(
    completeButtonMatch[0].includes("aria-label="),
    false,
    "Complete state <button> must not set aria-label that hides sky data"
  );
  assert.match(completeBranch, /<span className="sr-only">[^<]*update your city<\/span>/);
  assert.equal(meanwhileSrc.includes("#B42854"), false);
  assert.equal(meanwhileSrc.includes("btn-primary"), false);
  assert.equal(meanwhileSrc.includes("8:42 PM"), false);

  // 5. MemoryResurfacingCard: --action contrast & min-h-11 expand toggle
  const memSrc = readFileSync("src/components/memory-resurfacing-card.tsx", "utf8");
  assert.equal(memSrc.includes("text-[var(--burgundy)]"), false);
  assert.match(memSrc, /text-\[var\(--action\)\]/);
  assert.match(memSrc, /min-h-11/);

  // 6. dashboard-data.ts exposes and normalizes counts.moments
  const dataSrc = readFileSync("src/app/dashboard/dashboard-data.ts", "utf8");
  assert.match(dataSrc, /moments:\s*number/);
  assert.match(dataSrc, /typeof data\.counts\.moments === "number"/);
});
