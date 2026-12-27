import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import crypto from "node:crypto";
import { NextResponse } from "next/server.js";

const userId = "10000000-0000-4000-8000-000000000001";
const otherUserId = "10000000-0000-4000-8000-000000000002";
const pairId = "20000000-0000-4000-8000-000000000001";
const notifId = "30000000-0000-4000-8000-000000000001";
const disputeId = "40000000-0000-4000-8000-000000000001";
const sessionId = "50000000-0000-4000-8000-000000000001";

function transpile(filePath) {
  return ts.transpileModule(readFileSync(filePath, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
}

function loadModule(filePath, mocks = {}) {
  const mod = { exports: {} };
  const customRequire = (spec) => {
    if (Object.hasOwn(mocks, spec)) return mocks[spec];
    if (spec === "next/server") return { NextResponse };
    if (spec === "node:crypto" || spec === "crypto") return crypto;
    throw new Error(`Unexpected require in ${filePath}: ${spec}`);
  };
  const fn = vm.runInNewContext(`(function(require, module, exports){${transpile(filePath)}\n})`, {
    Buffer,
    URL,
    process,
    console,
    Date,
    Math,
    Map,
    Set,
    AbortSignal,
    fetch: mocks.__fetch || globalThis.fetch,
    crypto: globalThis.crypto,
  });
  fn(customRequire, mod, mod.exports);
  return mod.exports;
}

function makeAuthHelpers(overrides = {}) {
  return loadModule("src/lib/server/auth.ts", {
    "@/lib/supabase/server": {
      createClient: async () => ({
        auth: {
          getUser: async () => ({
            data: {
              user:
                overrides.user === undefined
                  ? { id: userId, email: "user@example.com" }
                  : overrides.user,
            },
            error: null,
          }),
        },
      }),
    },
    "@/lib/supabase/admin": {
      createAdminClient: () => ({
        auth: { getUser: async () => ({ data: { user: null }, error: null }) },
      }),
    },
  });
}

function makeRateLimitHelper() {
  return loadModule("src/lib/server/rate-limit.ts", {});
}

test("auth helpers: UUID validation, constant-time compare, moderator gating, fail-closed Bearer-only cron", () => {
  const auth = makeAuthHelpers();
  assert.equal(auth.isValidUuid(userId), true);
  assert.equal(auth.isValidUuid("not-a-uuid"), false);
  assert.equal(auth.timingSafeEqualStrings("secret", "secret"), true);
  assert.equal(auth.timingSafeEqualStrings("secret", "secreX"), false);
  assert.equal(auth.timingSafeEqualStrings("short", "longer"), false);

  assert.equal(
    auth.isModeratorUser({ id: userId, email: "regular@example.com", app_metadata: {} }),
    false
  );
  assert.equal(
    auth.isModeratorUser({ id: userId, email: "mod@example.com", app_metadata: { role: "moderator" } }),
    true
  );

  const prevSecret = process.env.CRON_SECRET;
  try {
    delete process.env.CRON_SECRET;
    const unconfigured = auth.verifyCronAuth(new Request("https://pairfect.site/api/cron/expire-trials"));
    assert.equal(unconfigured.ok, false);
    assert.equal(unconfigured.status, 503);

    process.env.CRON_SECRET = "top-secret-cron-key";
    // Query param must be rejected when allowQueryKey is false
    const queryAttempt = auth.verifyCronAuth(
      new Request("https://pairfect.site/api/cron/expire-trials?key=top-secret-cron-key"),
      { allowQueryKey: false }
    );
    assert.equal(queryAttempt.ok, false);
    assert.equal(queryAttempt.status, 401);

    const good = auth.verifyCronAuth(
      new Request("https://pairfect.site/api/cron/expire-trials", {
        headers: { authorization: "Bearer top-secret-cron-key" },
      }),
      { allowQueryKey: false }
    );
    assert.equal(good.ok, true);
  } finally {
    if (prevSecret === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = prevSecret;
  }
});

test("/api/bouquet rejects unauthenticated, cross-user recipientId, and non-bouquet notifications", async () => {
  const makeRoute = (user, rows = []) => {
    const auth = makeAuthHelpers({ user });
    return loadModule("src/app/api/bouquet/route.ts", {
      "@/lib/server/auth": auth,
      "@/lib/bouquet/delivery": { parseBouquetDesign: () => null },
      "@/lib/supabase/server": {
        createClient: async () => ({
          auth: { getUser: async () => ({ data: { user }, error: null }) },
          from: () => ({
            select: () => ({
              eq() { return this; },
              not() { return this; },
              maybeSingle: async () => ({ data: rows.find(row => row.metadata?.bouquet) || null, error: null }),
            }),
          }),
        }),
      },
    });
  };

  assert.equal(
    (await makeRoute(null).GET(new Request(`https://pairfect.site/api/bouquet?recipientId=${userId}`))).status,
    401
  );
  assert.equal(
    (await makeRoute({ id: userId }).GET(new Request(`https://pairfect.site/api/bouquet?recipientId=${otherUserId}`))).status,
    403
  );
  assert.equal(
    (await makeRoute({ id: userId }).GET(new Request("https://pairfect.site/api/bouquet?id=bad-id"))).status,
    400
  );

  const letterNotifRoute = makeRoute({ id: userId }, [
    { id: notifId, recipient_id: userId, sender_id: otherUserId, title: "New love letter", body: "Secret", metadata: {} },
  ]);
  assert.equal(
    (await letterNotifRoute.GET(new Request(`https://pairfect.site/api/bouquet?id=${notifId}`))).status,
    404
  );
});

test("/api/moments/public allows demo, blocks unauthenticated and non-member real pairId", async () => {
  const makeRoute = (user, pairRow) => {
    const auth = makeAuthHelpers({ user });
    return loadModule("src/app/api/moments/public/route.ts", {
      "@/lib/server/auth": auth,
      "@/lib/supabase/server": {
        createClient: async () => ({
          auth: { getUser: async () => ({ data: { user }, error: null }) },
          from: () => ({
            select: () => ({
              eq: () => ({
                eq: () => ({
                  or: () => ({ maybeSingle: async () => ({ data: pairRow, error: null }) }),
                }),
              }),
            }),
          }),
        }),
      },
    });
  };

  const anonRoute = makeRoute(null, null);
  const demoRes = await anonRoute.GET(new Request("https://pairfect.site/api/moments/public?pairId=demo"));
  assert.equal(demoRes.status, 200);
  assert.equal((await demoRes.json()).isDemo, true);

  assert.equal(
    (await anonRoute.GET(new Request(`https://pairfect.site/api/moments/public?pairId=${pairId}`))).status,
    401
  );
  assert.equal(
    (await makeRoute({ id: otherUserId }, null).GET(new Request(`https://pairfect.site/api/moments/public?pairId=${pairId}`))).status,
    403
  );
});

test("/api/stories/moderation blocks unauthenticated and non-moderator users on GET and POST", async () => {
  const makeRoute = (user) => {
    const auth = makeAuthHelpers({ user });
    return loadModule("src/app/api/stories/moderation/route.ts", {
      "@/lib/server/auth": auth,
      "@/lib/supabase/server": {
        createClient: async () => ({
          auth: { getUser: async () => ({ data: { user }, error: null }) },
        }),
      },
      "@/lib/supabase/admin": {
        createAdminClient: () => {
          throw new Error("Admin client must not be invoked for unauthorized caller");
        },
      },
    });
  };

  const anon = makeRoute(null);
  assert.equal((await anon.GET()).status, 401);
  assert.equal(
    (await anon.POST(new Request("https://pairfect.site/api/stories/moderation", { method: "POST", body: "{}" }))).status,
    401
  );

  const regular = makeRoute({ id: userId, email: "regular@example.com", app_metadata: {} });
  assert.equal((await regular.GET()).status, 403);
  assert.equal(
    (
      await regular.POST(
        new Request("https://pairfect.site/api/stories/moderation", {
          method: "POST",
          body: JSON.stringify({ action: "review_story", storyId: notifId, status: "live" }),
        })
      )
    ).status,
    403
  );
});

test("/api/disputes/judge blocks IDOR on already-judged disputes belonging to another pair", async () => {
  const auth = makeAuthHelpers({ user: { id: otherUserId } });
  const route = loadModule("src/app/api/disputes/judge/route.ts", {
    "@/lib/server/auth": auth,
    "@/lib/encryption": { decrypt: (s) => s },
    "@supabase/supabase-js": { createClient: () => { throw new Error("unexpected"); } },
    "@/lib/supabase/server": {
      createClient: async () => ({
        auth: { getUser: async () => ({ data: { user: { id: otherUserId } }, error: null }) },
      }),
    },
    "@/lib/supabase/admin": {
      createAdminClient: () => ({
        rpc: async () => ({ data: true, error: null }),
        from: (table) => ({
          select: () => ({
            eq: () => ({
              single: async () => {
                if (table === "vibe_disputes") {
                  return { data: { id: disputeId, pair_id: pairId, status: "judged", topic: "Secret" }, error: null };
                }
                if (table === "pairs") {
                  return { data: { id: pairId, user_a_id: userId, user_b_id: "10000000-0000-4000-8000-000000000099" }, error: null };
                }
                throw new Error(`Unexpected table read before authz: ${table}`);
              },
              maybeSingle: async () => {
                throw new Error("Verdict must not be fetched for unauthorized user!");
              },
            }),
          }),
        }),
      }),
    },
  });

  const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const prevKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-key";
  try {
    const res = await route.POST(
      new Request("https://pairfect.site/api/disputes/judge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ disputeId }),
      })
    );
    assert.equal(res.status, 403);
  } finally {
    if (prevUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = prevUrl;
    if (prevKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = prevKey;
  }
});

test("/api/disputes enforces blind-lock by sealing partner argument until caller submits", async () => {
  const auth = makeAuthHelpers({ user: { id: userId } });
  const route = loadModule("src/app/api/disputes/route.ts", {
    "@/lib/server/auth": auth,
    "@/lib/encryption": { decrypt: (s) => `plain:${s}` },
    "@/lib/supabase/server": {
      createClient: async () => ({
        auth: { getUser: async () => ({ data: { user: { id: userId } }, error: null }) },
        from: (table) => ({
          select: () => ({
            eq: () => {
              if (table === "vibe_disputes") {
                return { maybeSingle: async () => ({ data: { id: disputeId, pair_id: pairId, status: "open" }, error: null }) };
              }
              return Promise.resolve({
                data: [{ id: "arg-1", dispute_id: disputeId, user_id: otherUserId, argument_text: "secret-case" }],
                error: null,
              });
            },
          }),
        }),
      }),
    },
  });

  const res = await route.GET(new Request(`https://pairfect.site/api/disputes?disputeId=${disputeId}`));
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.arguments[0].sealed, true);
  assert.equal(body.arguments[0].argument_text, "");
});

test("/api/create-order blocks unpaired users, blocks micro-test in prod, and aborts on DB insert error", async () => {
  let cashfreeCalled = false;
  const makeRoute = ({ activePair, insertErr }) => {
    const auth = makeAuthHelpers({ user: { id: userId, email: "u@example.com" } });
    return loadModule("src/app/api/create-order/route.ts", {
      "@/lib/server/auth": auth,
      "@/lib/plans": {
        getPlan: (id) =>
          id === "micro-test"
            ? { id: "micro-test", name: "Test", amount: 1, currency: "INR", isTestPlan: true, tier: "plus" }
            : id === "monthly"
            ? { id: "monthly", name: "Monthly", amount: 149, currency: "INR", isTestPlan: false, tier: "plus" }
            : null,
      },
      "@/lib/cashfree": {
        findEnvVar: () => "configured-value",
        getResolvedCashfreeEnv: () => ({ mode: "production" }),
        createCashfreeOrder: async () => {
          cashfreeCalled = true;
          return { payment_session_id: "sess_123" };
        },
      },
      "@/lib/dodo": {
        getActivePaymentGateway: () => "cashfree",
        getDodoApiKey: () => "",
        getDodoProductId: () => "",
        getResolvedDodoEnv: () => "test_mode",
        createDodoCheckoutSession: async () => {
          throw new Error("Dodo should not be called in cashfree mode");
        },
      },
      "@/lib/supabase/admin": {
        createAdminClient: () => ({
          rpc: async () => ({ data: true, error: null }),
          from: (table) => {
            if (table === "pairs") {
              return {
                select: () => ({
                  eq: () => ({
                    or: () => ({
                      limit: () => ({ maybeSingle: async () => ({ data: activePair, error: null }) }),
                    }),
                  }),
                }),
              };
            }
            return {
              insert: async () => ({ error: insertErr || null }),
              update: () => ({ eq: async () => ({ error: null }) }),
            };
          },
        }),
      },
    });
  };

  // Unpaired user blocked before gateway
  const unpairedRes = await makeRoute({ activePair: null }).POST(
    new Request("https://pairfect.site/api/create-order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plan_id: "monthly" }),
    })
  );
  assert.equal(unpairedRes.status, 400);
  assert.equal(cashfreeCalled, false);

  // DB insert error aborts BEFORE calling Cashfree (never charges untracked order)
  const dbFailRes = await makeRoute({
    activePair: { id: pairId },
    insertErr: { message: "db write failed" },
  }).POST(
    new Request("https://pairfect.site/api/create-order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plan_id: "monthly" }),
    })
  );
  assert.equal(dbFailRes.status, 500);
  assert.equal(cashfreeCalled, false);

  // micro-test blocked in production
  const prevEnv = process.env.NODE_ENV;
  const prevTestFlag = process.env.ENABLE_MICRO_TEST_PASS;
  process.env.NODE_ENV = "production";
  delete process.env.ENABLE_MICRO_TEST_PASS;
  try {
    const testPlanRes = await makeRoute({ activePair: { id: pairId } }).POST(
      new Request("https://pairfect.site/api/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan_id: "micro-test" }),
      })
    );
    assert.equal(testPlanRes.status, 400);
    assert.equal(cashfreeCalled, false);
  } finally {
    process.env.NODE_ENV = prevEnv;
    if (prevTestFlag !== undefined) process.env.ENABLE_MICRO_TEST_PASS = prevTestFlag;
  }
});

test("trials: blocks downgrading paid Forever pair and checks both user_a and user_b history", async () => {
  let checkedFilter = "";
  const entitlements = loadModule("src/lib/entitlements.ts", {
    "@/lib/supabase/admin": { createAdminClient: () => null },
  });
  const makeTrials = (pairRow, historyRows = []) =>
    loadModule("src/lib/trials.ts", {
      "@/lib/entitlements": entitlements,
      "@/lib/supabase/admin": {
        createAdminClient: () => ({
          from: (table) => ({
            select: () => {
              if (table === "pairs") {
                return { eq: () => ({ maybeSingle: async () => ({ data: pairRow, error: null }) }) };
              }
              return {
                or: (expr) => {
                  checkedFilter = expr;
                  return { limit: async () => ({ data: historyRows, error: null }) };
                },
              };
            },
          }),
        }),
      },
    });

  // Paid Forever couple cannot be downgraded to a 7-day trial
  const foreverTrials = makeTrials({
    trial_used: false,
    subscription_tier: "forever",
    subscription_status: "active",
    subscription_order_id: "cf_forever_123",
  });
  const resForever = await foreverTrials.checkTrialEligibility(pairId, userId, otherUserId);
  assert.equal(resForever.eligible, false);

  // History query checks BOTH userA and userB
  const freeTrials = makeTrials(
    { trial_used: false, subscription_tier: "free", subscription_status: "inactive", subscription_order_id: null },
    [{ id: "hist-1" }]
  );
  const resRepeat = await freeTrials.checkTrialEligibility(pairId, userId, otherUserId);
  assert.equal(resRepeat.eligible, false);
  assert(checkedFilter.includes(userId) && checkedFilter.includes(otherUserId));
});

test("/api/giphy/resolve rejects path traversal and SSRF-like IDs before calling fetch", async () => {
  let fetchCalled = false;
  const route = loadModule("src/app/api/giphy/resolve/route.ts", {
    "@/lib/server/rate-limit": makeRateLimitHelper(),
    __fetch: async () => {
      fetchCalled = true;
      return new Response("{}");
    },
  });

  const prevKey = process.env.GIPHY_API_KEY;
  process.env.GIPHY_API_KEY = "test-giphy-key";
  try {
    for (const badId of ["../../trending", "abc/def", "abc?foo=bar", "abc#frag"]) {
      const res = await route.GET(
        new Request(`https://pairfect.site/api/giphy/resolve?id=${encodeURIComponent(badId)}`)
      );
      assert.equal(res.status, 400, `Expected 400 for id=${badId}`);
    }
    assert.equal(fetchCalled, false);
  } finally {
    if (prevKey === undefined) delete process.env.GIPHY_API_KEY;
    else process.env.GIPHY_API_KEY = prevKey;
  }
});

test("/api/booth/upload rejects SVG XSS payloads, invalid shotNumber, and oversized uploads", async () => {
  const auth = makeAuthHelpers({ user: { id: userId } });
  const route = loadModule("src/app/api/booth/upload/route.ts", {
    "@/lib/server/auth": auth,
    "@/lib/server/rate-limit": makeRateLimitHelper(),
    "@/lib/supabase/admin": {
      createAdminClient: () => {
        throw new Error("Admin client must not be hit on invalid input");
      },
    },
  });

  const svgRes = await route.POST(
    new Request("https://pairfect.site/api/booth/upload", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sessionId,
        shotNumber: 1,
        imageData: "data:image/svg+xml;base64,PHN2Zy8+",
      }),
    })
  );
  assert.equal(svgRes.status, 400);

  const badShotRes = await route.POST(
    new Request("https://pairfect.site/api/booth/upload", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sessionId,
        shotNumber: "../evil",
        imageData: "data:image/jpeg;base64,/9j/4AAQ",
      }),
    })
  );
  assert.equal(badShotRes.status, 400);

  const bigBase64 = Buffer.alloc(5 * 1024 * 1024 + 64, 65).toString("base64");
  const bigRes = await route.POST(
    new Request("https://pairfect.site/api/booth/upload", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sessionId,
        shotNumber: 1,
        imageData: `data:image/jpeg;base64,${bigBase64}`,
      }),
    })
  );
  assert.equal(bigRes.status, 413);
});

test("/api/vault/envelope caps oversized recovery envelopes (413) and preserves transport envelope", async () => {
  const removedPaths = [];
  const auth = makeAuthHelpers({ user: { id: userId } });
  const route = loadModule("src/app/api/vault/envelope/route.ts", {
    "@/lib/server/auth": auth,
    "@/lib/supabase/admin": {
      createAdminClient: () => ({
        from: () => ({
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: { id: pairId, user_a_id: userId, user_b_id: otherUserId, status: "active" },
                error: null,
              }),
            }),
          }),
        }),
        storage: {
          from: () => ({
            upload: async () => ({ error: null }),
            remove: async (paths) => {
              removedPaths.push(...paths);
              return { data: paths, error: null };
            },
          }),
        },
      }),
    },
  });

  // Oversized recovery payload > 4 KB -> 413
  const hugeRes = await route.POST(
    new Request("https://pairfect.site/api/vault/envelope", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pairId,
        type: "recovery",
        envelope: { v: 2, type: "bip39_recovery_envelope", pad: "a".repeat(5000) },
      }),
    })
  );
  assert.equal(hugeRes.status, 413);

  // Malformed recovery payload {} -> 400 (cannot brick couple recovery)
  const badRes = await route.POST(
    new Request("https://pairfect.site/api/vault/envelope", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pairId,
        type: "recovery",
        envelope: {},
      }),
    })
  );
  assert.equal(badRes.status, 400);

  // Normal valid v2 recovery upload must NOT delete transport-envelope.json (avoids Partner B join race)
  const validIv = Buffer.alloc(12, 7).toString("base64");
  const validData = Buffer.alloc(48, 9).toString("base64");
  const okRes = await route.POST(
    new Request("https://pairfect.site/api/vault/envelope", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pairId,
        type: "recovery",
        envelope: { v: 2, type: "bip39_recovery_envelope", iv: validIv, data: validData },
      }),
    })
  );
  assert.equal(okRes.status, 200);
  assert.equal(removedPaths.includes(`${pairId}/transport-envelope.json`), false);
});

test("/api/auth/delete-account clears purge_requested_by, tolerates missing avatars bucket, and rejects real storage errors", async () => {
  const userId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  let clearedPurgeFor = null;
  let deletedAuthUser = null;
  let avatarRemoveResult = { error: { statusCode: "404", message: "Bucket not found" } };

  const route = loadModule("src/app/api/auth/delete-account/route.ts", {
    "@/lib/supabase/server": {
      createClient: async () => ({
        auth: { getUser: async () => ({ data: { user: { id: userId } }, error: null }) },
      }),
    },
    "@/lib/server/storage-cleanup": {
      deletePair: async () => true,
    },
    "@/lib/supabase/admin": {
      createAdminClient: () => ({
        from: (table) => {
          assert.equal(table, "pairs");
          return {
            update: (patch) => ({
              eq: (col, val) => {
                if (col === "purge_requested_by") {
                  assert.equal(patch.purge_requested_by, null);
                  clearedPurgeFor = val;
                }
                return Promise.resolve({ error: null });
              },
            }),
            select: () => ({
              or: async () => ({ data: [], error: null }),
            }),
          };
        },
        storage: {
          from: (bucket) => {
            assert.equal(bucket, "avatars");
            return {
              remove: async () => avatarRemoveResult,
            };
          },
        },
        auth: {
          admin: {
            deleteUser: async (id) => {
              deletedAuthUser = id;
              return { error: null };
            },
          },
        },
      }),
    },
  });

  // Missing optional avatars bucket (404) must NOT block account deletion
  const okRes = await route.POST();
  assert.equal(okRes.status, 200);
  assert.equal(clearedPurgeFor, userId);
  assert.equal(deletedAuthUser, userId);

  // Genuine unexpected storage error (500) MUST abort deletion
  deletedAuthUser = null;
  avatarRemoveResult = { error: { statusCode: "500", message: "Storage service down" } };
  const failRes = await route.POST();
  assert.equal(failRes.status, 500);
  assert.equal(deletedAuthUser, null);
});

test("/api/cron/cleanup-temp-media supports GET+POST and still cleans 30-day media when a queued pair cleanup needs retry", async () => {
  let deletedSnapIds = null;
  const route = loadModule("src/app/api/cron/cleanup-temp-media/route.ts", {
    "@/lib/server/auth": {
      verifyCronAuth: () => ({ ok: true }),
    },
    "@/lib/server/storage-cleanup": {
      finishCleanup: async () => false, // simulate retry-needed pair cleanup
    },
    "@/lib/supabase/admin": {
      createAdminClient: () => ({
        from: (table) => {
          if (table === "pair_cleanup_queue") {
            return {
              select: () => ({
                order: () => ({
                  limit: async () => ({ data: [{ pair_id: "11111111-1111-4111-8111-111111111111" }], error: null }),
                }),
              }),
            };
          }
          if (table === "snap_hunt_entries") {
            return {
              select: () => ({
                lt: async () => ({
                  data: [{ id: "snap-1", photo_url: "pair/snap-1.jpg", submitted_at: "2025-01-01T00:00:00Z" }],
                  error: null,
                }),
              }),
              delete: () => ({
                in: async (_col, ids) => {
                  deletedSnapIds = ids;
                  return { error: null };
                },
              }),
            };
          }
          if (table === "shared_moments") {
            return {
              select: () => ({
                not: async () => ({ data: [], error: null }),
              }),
            };
          }
          throw new Error(`Unexpected table ${table}`);
        },
        storage: {
          from: () => ({
            remove: async () => ({ data: [{ name: "pair/snap-1.jpg" }], error: null }),
          }),
        },
      }),
    },
  });

  assert.equal(typeof route.GET, "function");
  assert.equal(typeof route.POST, "function");
  const res = await route.GET(new Request("https://pairfect.site/api/cron/cleanup-temp-media"));
  // Returns 500 to signal pair_cleanup_queue retry, AFTER still finishing 30-day snap_hunt_entries cleanup
  assert.equal(res.status, 500);
  assert.deepEqual(deletedSnapIds, ["snap-1"]);
});

test("/api/create-order switches cleanly to Dodo Payments when PAYMENT_GATEWAY=dodo", async () => {
  let insertedRow = null;
  let updatedStatus = null;
  let dodoPayload = null;
  const makeRoute = ({ productId = "pdt_monthly_123", shouldFailDodo = false } = {}) =>
    loadModule("src/app/api/create-order/route.ts", {
      "@/lib/server/auth": makeAuthHelpers({ user: { id: userId, email: "u@example.com" } }),
      "@/lib/plans": {
        getPlan: (id) =>
          id === "plus-monthly"
            ? { id: "plus-monthly", name: "Plus Monthly", amount: 129, currency: "INR", isTestPlan: false, tier: "plus" }
            : null,
      },
      "@/lib/cashfree": {
        findEnvVar: () => "",
        getResolvedCashfreeEnv: () => ({ mode: "sandbox" }),
        createCashfreeOrder: async () => {
          throw new Error("Cashfree must not be called when gateway is dodo");
        },
      },
      "@/lib/dodo": {
        getActivePaymentGateway: () => "dodo",
        getDodoApiKey: () => "dodo_key_123",
        getDodoProductId: () => productId,
        getResolvedDodoEnv: () => "live_mode",
        createDodoCheckoutSession: async (params) => {
          dodoPayload = params;
          if (shouldFailDodo) throw new Error("Dodo API unavailable");
          return { session_id: "cks_test_123", checkout_url: "https://checkout.dodopayments.com/session/cks_test_123" };
        },
      },
      "@/lib/supabase/admin": {
        createAdminClient: () => ({
          rpc: async () => ({ data: true, error: null }),
          from: (table) => {
            if (table === "pairs") {
              return {
                select: () => ({
                  eq: () => ({
                    or: () => ({
                      limit: () => ({ maybeSingle: async () => ({ data: { id: pairId }, error: null }) }),
                    }),
                  }),
                }),
              };
            }
            return {
              insert: async (row) => {
                insertedRow = row;
                return { error: null };
              },
              update: (patch) => ({
                eq: async () => {
                  if (patch.status) updatedStatus = patch.status;
                  return { error: null };
                },
              }),
            };
          },
        }),
      },
    });

  // Missing product ID fails closed before touching DB
  const missingProdRes = await makeRoute({ productId: "" }).POST(
    new Request("https://pairfect.site/api/create-order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plan_id: "plus-monthly" }),
    })
  );
  assert.equal(missingProdRes.status, 503);
  assert.equal(insertedRow, null);

  // Happy path returns checkout_url and stores gateway="dodo"
  const okRes = await makeRoute().POST(
    new Request("https://pairfect.site/api/create-order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plan_id: "plus-monthly", customer_name: "Sajal" }),
    })
  );
  assert.equal(okRes.status, 200);
  const okBody = await okRes.json();
  assert.equal(okBody.gateway, "dodo");
  assert.equal(okBody.checkout_url, "https://checkout.dodopayments.com/session/cks_test_123");
  assert.equal(insertedRow.gateway, "dodo");
  assert.equal(insertedRow.metadata.dodo_product_id, "pdt_monthly_123");
  assert.equal(dodoPayload.productId, "pdt_monthly_123");

  // Dodo failure marks pre-created order failed
  const failRes = await makeRoute({ shouldFailDodo: true }).POST(
    new Request("https://pairfect.site/api/create-order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plan_id: "plus-monthly" }),
    })
  );
  assert.equal(failRes.status, 500);
  assert.equal(updatedStatus, "failed");
});

test("/api/dodo/webhook verifies signature, checks product integrity, and grants pair subscription idempotently", async () => {
  let grantCalls = 0;
  let paymentRow = {
    id: "pay-row-1",
    user_id: userId,
    order_id: "dodo_plus-monthly_1700000000_abc12",
    amount: 129,
    currency: "INR",
    status: "pending",
    gateway: "dodo",
    metadata: { plan_id: "plus-monthly", pair_id: pairId, dodo_product_id: "pdt_monthly_123" },
  };
  const makeWebhookRoute = (verifyImpl) =>
    loadModule("src/app/api/dodo/webhook/route.ts", {
      "@/lib/dodo": { verifyDodoWebhook: verifyImpl },
      "@/lib/subscription": {
        grantPairSubscription: async () => {
          grantCalls += 1;
          return { success: true, message: "ok" };
        },
      },
      "@/lib/supabase/admin": {
        createAdminClient: () => ({
          from: () => ({
            select: () => ({
              eq: () => ({ maybeSingle: async () => ({ data: paymentRow, error: null }) }),
            }),
            update: () => ({
              eq: () => ({
                or: () => ({
                  select: () => ({ maybeSingle: async () => ({ data: { ...paymentRow, status: "paid" }, error: null }) }),
                }),
                neq: async () => ({ error: null }),
              }),
            }),
          }),
        }),
      },
    });

  // Missing headers -> 401
  const missingHeadersRes = await makeWebhookRoute(() => ({})).POST(
    new Request("https://pairfect.site/api/dodo/webhook", { method: "POST", body: "{}" })
  );
  assert.equal(missingHeadersRes.status, 401);

  // Bad signature -> 401
  const badSigRes = await makeWebhookRoute(() => {
    throw new Error("Invalid signature");
  }).POST(
    new Request("https://pairfect.site/api/dodo/webhook", {
      method: "POST",
      headers: { "webhook-id": "wh_1", "webhook-signature": "v1,bad", "webhook-timestamp": "1700000000" },
      body: "{}",
    })
  );
  assert.equal(badSigRes.status, 401);

  // Product mismatch -> 400 and never grants
  const mismatchRes = await makeWebhookRoute(() => ({
    type: "payment.succeeded",
    data: {
      payment_id: "pay_wrong",
      status: "succeeded",
      metadata: { order_id: paymentRow.order_id },
      product_cart: [{ product_id: "pdt_other", quantity: 1 }],
    },
  })).POST(
    new Request("https://pairfect.site/api/dodo/webhook", {
      method: "POST",
      headers: { "webhook-id": "wh_2", "webhook-signature": "v1,ok", "webhook-timestamp": "1700000000" },
      body: "{}",
    })
  );
  assert.equal(mismatchRes.status, 400);
  assert.equal(grantCalls, 0);

  // Valid payment.succeeded -> 200 and grants subscription
  const okRes = await makeWebhookRoute(() => ({
    type: "payment.succeeded",
    data: {
      payment_id: "pay_ok",
      status: "succeeded",
      metadata: { order_id: paymentRow.order_id },
      product_cart: [{ product_id: "pdt_monthly_123", quantity: 1 }],
    },
  })).POST(
    new Request("https://pairfect.site/api/dodo/webhook", {
      method: "POST",
      headers: { "webhook-id": "wh_3", "webhook-signature": "v1,ok", "webhook-timestamp": "1700000000" },
      body: "{}",
    })
  );
  assert.equal(okRes.status, 200);
  assert.equal(grantCalls, 1);

  // Duplicate webhook on already paid+granted order -> 200 without re-granting
  paymentRow = { ...paymentRow, status: "paid", metadata: { ...paymentRow.metadata, subscription_granted: true } };
  const dupRes = await makeWebhookRoute(() => ({
    type: "payment.succeeded",
    data: { payment_id: "pay_ok", status: "succeeded", metadata: { order_id: paymentRow.order_id } },
  })).POST(
    new Request("https://pairfect.site/api/dodo/webhook", {
      method: "POST",
      headers: { "webhook-id": "wh_3", "webhook-signature": "v1,ok", "webhook-timestamp": "1700000000" },
      body: "{}",
    })
  );
  assert.equal(dupRes.status, 200);
  assert.equal(grantCalls, 1);
});
