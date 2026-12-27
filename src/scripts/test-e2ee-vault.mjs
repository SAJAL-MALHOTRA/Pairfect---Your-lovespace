import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { webcrypto } from "node:crypto";
import ts from "typescript";

function createVaultHarness({ fetchMock, idbStore = new Map() } = {}) {
  const cache = new Map();
  const dispatchedEvents = [];

  const mockIndexedDB = {
    open() {
      const req = {
        result: {
          objectStoreNames: { contains: () => true },
          createObjectStore: () => {},
          close: () => {},
          transaction: () => ({
            objectStore: () => ({
              get: (k) => {
                const r = { result: idbStore.get(k) };
                queueMicrotask(() => r.onsuccess?.());
                return r;
              },
              put: (v, k) => {
                idbStore.set(k, v);
                const r = {};
                queueMicrotask(() => r.onsuccess?.());
                return r;
              },
              delete: (k) => {
                idbStore.delete(k);
                const r = {};
                queueMicrotask(() => r.onsuccess?.());
                return r;
              },
            }),
          }),
        },
      };
      queueMicrotask(() => req.onsuccess?.());
      return req;
    },
  };

  class MockCustomEvent {
    constructor(type, init = {}) {
      this.type = type;
      this.detail = init.detail;
    }
  }

  const mockWindow = {
    crypto: webcrypto,
    indexedDB: mockIndexedDB,
    dispatchEvent: (ev) => dispatchedEvents.push(ev),
  };

  const mockStorage = {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {},
  };

  function loadTs(relPath) {
    const fullPath = path.resolve(process.cwd(), relPath);
    if (cache.has(fullPath)) return cache.get(fullPath);

    const code = ts.transpileModule(readFileSync(fullPath, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText;

    const mod = { exports: {} };
    cache.set(fullPath, mod.exports);

    const customRequire = (spec) => {
      if (spec.startsWith("./") || spec.startsWith("../")) {
        const target = path.resolve(path.dirname(fullPath), spec);
        const withExt = target.endsWith(".ts") ? target : `${target}.ts`;
        return loadTs(path.relative(process.cwd(), withExt));
      }
      throw new Error(`Unexpected require in ${relPath}: ${spec}`);
    };

    const sandbox = {
      Buffer,
      URL,
      TextEncoder,
      TextDecoder,
      Uint8Array,
      Uint16Array,
      Uint32Array,
      ArrayBuffer,
      DataView,
      Blob,
      atob,
      btoa,
      console,
      Date,
      Math,
      JSON,
      Map,
      Set,
      Promise,
      Error,
      TypeError,
      CustomEvent: MockCustomEvent,
      localStorage: mockStorage,
      sessionStorage: mockStorage,
      fetch: fetchMock || (async () => ({ ok: false, json: async () => ({}) })),
      crypto: webcrypto,
      window: mockWindow,
    };

    const fn = vm.runInNewContext(
      `(function(require, module, exports){${code}\n})`,
      sandbox,
      { filename: fullPath }
    );
    fn(customRequire, mod, mod.exports);
    cache.set(fullPath, mod.exports);
    return mod.exports;
  }

  return {
    e2ee: loadTs("src/lib/crypto/e2ee.ts"),
    recovery: loadTs("src/lib/crypto/recovery-phrase.ts"),
    dispatchedEvents,
    idbStore,
  };
}

const PAIR_ID = "11111111-2222-4333-8444-555555555555";
const OTHER_PAIR_ID = "99999999-8888-4777-8666-555555555555";

test("AES-256-GCM love letter text round-trip & tamper/wrong-key rejection", async () => {
  const { e2ee } = createVaultHarness();
  const key = await e2ee.generateCoupleKey();
  const wrongKey = await e2ee.generateCoupleKey();
  const payload = JSON.stringify([
    { type: "text", value: "Happy anniversary my love ♡ 💌" },
  ]);

  const ct = await e2ee.encryptText(payload, key);
  assert.notEqual(ct, payload);

  const decrypted = await e2ee.decryptText(ct, key);
  assert.equal(decrypted, payload);

  await assert.rejects(() => e2ee.decryptText(ct, wrongKey));

  const tampered = ct.slice(0, -4) + (ct.endsWith("AAAA") ? "BBBB" : "AAAA");
  await assert.rejects(() => e2ee.decryptText(tampered, key));
});

test("BIP-39 12-word recovery phrase generation, validation, wrap & unwrap restore", async () => {
  const { e2ee, recovery } = createVaultHarness();
  const phrase = await recovery.generateRecoveryPhrase();
  assert.equal(phrase.split(" ").length, 12);

  const validRes = await recovery.validateRecoveryPhrase(phrase);
  assert.equal(validRes.valid, true);

  const shortRes = await recovery.validateRecoveryPhrase("apple banana cherry");
  assert.equal(shortRes.valid, false);

  const badWordRes = await recovery.validateRecoveryPhrase(
    "notaword " + phrase.split(" ").slice(1).join(" ")
  );
  assert.equal(badWordRes.valid, false);

  const originalKey = await e2ee.generateCoupleKey();
  const secretLetter = "Sealed on device A, opened on device B ♡";
  const sealed = await e2ee.encryptText(secretLetter, originalKey);

  const envelope = await recovery.wrapVaultKeyWithPhrase(
    originalKey,
    phrase,
    PAIR_ID
  );
  const restoredKey = await recovery.unwrapVaultKeyWithPhrase(
    envelope,
    phrase,
    PAIR_ID
  );
  assert.equal(await e2ee.decryptText(sealed, restoredKey), secretLetter);

  const otherPhrase = await recovery.generateRecoveryPhrase();
  await assert.rejects(() =>
    recovery.unwrapVaultKeyWithPhrase(envelope, otherPhrase, PAIR_ID)
  );
  await assert.rejects(() =>
    recovery.unwrapVaultKeyWithPhrase(envelope, phrase, OTHER_PAIR_ID)
  );
});

test("v3 invite transport envelope wrap/unwrap enforces pairId AAD", async () => {
  const { e2ee } = createVaultHarness();
  const originalKey = await e2ee.generateCoupleKey();
  const secret = e2ee.generateInviteSecret();
  const envelope = await e2ee.wrapVaultKeyV3(originalKey, secret, PAIR_ID);

  const restored = await e2ee.unwrapVaultKeyV3(envelope, secret, PAIR_ID);
  const ct = await e2ee.encryptText("Pairfect cozy check", originalKey);
  assert.equal(await e2ee.decryptText(ct, restored), "Pairfect cozy check");

  await assert.rejects(() =>
    e2ee.unwrapVaultKeyV3(envelope, secret, OTHER_PAIR_ID)
  );
});

test("resolvePairKey deduplicates concurrent calls, retries with inviteCode after codeless miss, and notifies", async () => {
  let fetchCalls = 0;
  const seedHarness = createVaultHarness();
  const originalKey = await seedHarness.e2ee.generateCoupleKey();
  const inviteCode = "LOVE99";
  const codeEnvelope = await seedHarness.e2ee.wrapVaultKeyWithCode(
    originalKey,
    inviteCode,
    PAIR_ID
  );

  const { e2ee, dispatchedEvents } = createVaultHarness({
    fetchMock: async () => {
      fetchCalls += 1;
      await new Promise((r) => setTimeout(r, 15));
      return {
        ok: true,
        json: async () => ({ success: true, envelope: codeEnvelope }),
      };
    },
  });

  // 1. Concurrent codeless + inviteCode calls: codeless fails first, inviteCode retries cleanly & unlocks
  const [codelessRes, withCodeRes] = await Promise.all([
    e2ee.resolvePairKey(PAIR_ID),
    e2ee.resolvePairKey(PAIR_ID, inviteCode),
  ]);

  assert.equal(codelessRes, null);
  assert.ok(withCodeRes, "Caller with inviteCode must recover key after codeless attempt fails");
  assert.equal(fetchCalls, 2);

  // Verify recovered key actually decrypts ciphertext from originalKey
  const ct = await e2ee.encryptText("Auto-recovered!", originalKey);
  assert.equal(await e2ee.decryptText(ct, withCodeRes), "Auto-recovered!");

  // Verify VAULT_UNLOCKED_EVENT was dispatched with the right pairId
  assert.equal(dispatchedEvents.length, 1);
  assert.equal(dispatchedEvents[0].type, e2ee.VAULT_UNLOCKED_EVENT);
  assert.equal(dispatchedEvents[0].detail.pairId, PAIR_ID);

  // 2. Subsequent resolvePairKey hits IndexedDB immediately with 0 extra network fetches
  const cachedKey = await e2ee.resolvePairKey(PAIR_ID);
  assert.ok(cachedKey);
  assert.equal(fetchCalls, 2);
});

test("decryptText wrong-key throws non-empty Error and fetchTransportPairKey self-heals mismatched local key", async () => {
  let uploadedEnvelope = null;
  const inviteCode = "4829";

  // Partner A seals a letter with Key A and publishes v4 code-transport envelope
  const partnerA = createVaultHarness({
    fetchMock: async (url, init) => {
      if (init?.method === "POST" && String(url).includes("/api/vault/envelope")) {
        const parsed = JSON.parse(init.body);
        uploadedEnvelope = parsed.envelope;
        return { ok: true, json: async () => ({ success: true }) };
      }
      return { ok: false, json: async () => ({}) };
    },
  });
  const keyA = await partnerA.e2ee.generateCoupleKey();
  const sealed = await partnerA.e2ee.encryptText("Sealed with love", keyA);
  const synced = await partnerA.e2ee.syncCodeTransportEnvelope(PAIR_ID, inviteCode, keyA);
  assert.equal(synced, true);
  assert.ok(uploadedEnvelope);

  // Partner B has a stale/mismatched local Key B in IndexedDB
  const partnerB = createVaultHarness({
    fetchMock: async (url) => {
      if (String(url).includes("/api/vault/envelope")) {
        return { ok: true, json: async () => ({ success: true, envelope: uploadedEnvelope }) };
      }
      return { ok: false, json: async () => ({}) };
    },
  });
  const keyB = await partnerB.e2ee.generateCoupleKey();
  await partnerB.e2ee.savePairKey(PAIR_ID, keyB);

  // Wrong-key decrypt MUST throw a non-empty descriptive Error message (never empty DOMException)
  await assert.rejects(
    () => partnerB.e2ee.decryptText(sealed, keyB),
    (err) => err instanceof Error && err.message.trim().length > 0 && /vault/i.test(err.message)
  );

  // Self-healing fallback fetches Partner A's v4 transport key and decrypts cleanly
  const transportKey = await partnerB.e2ee.fetchTransportPairKey(PAIR_ID, inviteCode);
  assert.ok(transportKey);
  assert.equal(await partnerB.e2ee.decryptText(sealed, transportKey), "Sealed with love");
});
