import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import crypto from "node:crypto";
import ts from "typescript";
import { NextResponse } from "next/server.js";

const userId = "10000000-0000-4000-8000-000000000001";
const partnerId = "10000000-0000-4000-8000-000000000002";
const pairId = "20000000-0000-4000-8000-000000000001";
const otherPair = "20000000-0000-4000-8000-000000000002";
const letterId = "30000000-0000-4000-8000-000000000001";
const future = () => new Date(Date.now() + 86400000).toISOString();
const transpile = path => ts.transpileModule(readFileSync(path, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
const contentModule = { exports: {} };
vm.runInNewContext(transpile("src/lib/love-letter/content.ts"), { module: contentModule, exports: contentModule.exports });
const { normalizeLetterBlocks } = contentModule.exports;
const code = transpile("src/app/api/love-letters/route.ts");
const cipher = "enc:v1:" + Buffer.alloc(60, 7).toString("base64");
const body = { pairId, requestId: letterId, expectedSenderId: userId, recipientName: "Sam", senderName: "Alex", envelopeStyle: "classic", content: cipher };
const letter = (extra = {}) => ({ id: letterId, pair_id: pairId, sender_id: partnerId, recipient_name: "Alex", sender_name: "Sam", content: cipher, sent_at: new Date().toISOString(), unseal_at: null, is_opened: false, opened_at: null, ...extra });

function fixture(options = {}) {
  const state = { letters: options.letters || [], adminCalls: 0, adminSelections: [], patches: [], inserts: 0 };
  function from(table, admin = false) {
    let action = "select", patch, single = false, columns = "*";
    const filters = [];
    const query = {
      select(value = "*") { columns = value; if (admin) state.adminSelections.push(value); return query; },
      eq(key, value) { filters.push(row => row[key] === value); return query; },
      neq(key, value) { filters.push(row => row[key] !== value); return query; },
      gt(key, value) { filters.push(row => row[key] != null && row[key] > value); return query; },
      or(value) {
        if (table === "pairs") {
          assert.equal(value, `user_a_id.eq.${userId},user_b_id.eq.${userId}`);
          filters.push(row => row.user_a_id === userId || row.user_b_id === userId);
        } else {
          const now = value.split("unseal_at.lte.")[1];
          assert(now);
          filters.push(row => row.sender_id === userId || row.unseal_at == null || row.unseal_at <= now);
        }
        return query;
      },
      order() { return query; }, maybeSingle() { single = true; return query; }, single() { single = true; return query; },
      insert(value) { action = "insert"; patch = value; return query; },
      update(value) { action = "update"; patch = value; return query; },
      then(resolve, reject) {
        try {
          if ((options.databaseFailure && table === "love_letters") || (admin && options.metadataFailure)) return resolve({ data: null, error: { message: "Database unavailable" } });
          let rows = table === "pairs" ? [{ id: pairId, status: options.inactive ? "inactive" : "active", user_a_id: options.nonMember ? partnerId : userId, user_b_id: partnerId, plus: options.plus !== false }] : state.letters;
          if (action === "insert") {
            state.inserts++;
            if (options.insertFailure) return resolve({ data: null, error: { message: "Insert failed" } });
            if (state.letters.some(row => row.id === patch.id)) return resolve({ data: null, error: { code: "23505" } });
            const saved = { ...patch, sent_at: new Date().toISOString() };
            state.letters.push(saved); rows = [saved];
            if (options.commitThenDisconnect) return resolve({ data: null, error: { message: "Lost response after commit" } });
          } else {
            rows = rows.filter(row => filters.every(predicate => predicate(row)));
            if (action === "update") {
              if (options.updateFailure) return resolve({ data: null, error: { message: "Receipt failed" } });
              state.patches.push(patch); rows.forEach(row => Object.assign(row, patch));
            }
          }
          rows = rows.map(row => columns === "*" ? { ...row } : Object.fromEntries(columns.split(",").map(key => [key, row[key]])));
          resolve({ data: single ? rows[0] || null : rows, error: null });
        } catch (error) { reject(error); }
      },
    };
    return query;
  }
  const db = { auth: { getUser: async () => ({ data: { user: options.signedOut ? null : { id: userId } }, error: null }) }, from };
  const mod = { exports: {} };
  vm.runInNewContext(code, { module: mod, exports: mod.exports, Buffer, Blob, Uint8Array, URL, console: { error() {} }, require(name) {
    if (name === "node:crypto") return { randomUUID: () => letterId };
    if (name === "next/server") return { NextResponse };
    if (name.endsWith("supabase/server")) return { createClient: async () => db };
    if (name.endsWith("supabase/admin")) return { createAdminClient: () => { state.adminCalls++; return { from: table => from(table, true) }; } };
    if (name.endsWith("encryption")) return { encrypt: text => { if (options.encryptionFailure) throw new Error("Missing server key"); return "server-encrypted:" + text; }, decrypt: (text, settings) => { assert.equal(settings.strict, true); if (text.startsWith("enc:")) throw new Error("Unreadable ciphertext"); return text; } };
    if (name.endsWith("love-letter/content")) return { normalizeLetterBlocks };
    if (name.endsWith("entitlements")) return { hasPlusAccess: pair => pair.plus };
    throw new Error(name);
  } });
  async function call(method, payload = body, raw) {
    const request = new Request(`https://pairfect.test/api/love-letters${method === "GET" ? `?pairId=${payload?.pairId || pairId}` : ""}`, { method, ...(method !== "GET" ? { body: raw ?? JSON.stringify(payload) } : {}) });
    const response = await mod.exports[method](request);
    return { status: response.status, data: await response.json(), headers: response.headers };
  }
  return { state, call };
}

test("signed-out, unrelated and inactive pairs cannot access letters or metadata", async () => {
  for (const options of [{ signedOut: true }, { nonMember: true }, { inactive: true }]) {
    const f = fixture(options);
    for (const method of ["GET", "POST", "PATCH"]) assert.equal((await f.call(method)).status, options.signedOut ? 401 : 403);
    assert.equal(f.state.adminCalls, 0);
  }
  const f = fixture();
  assert.equal((await f.call("GET", { pairId: otherPair })).status, 403);
  assert.equal((await f.call("POST", { ...body, pairId: otherPair })).status, 403);
});
test("future received letters expose envelope metadata only, while sent letters remain readable", async () => {
  const f = fixture({ letters: [letter({ unseal_at: future() }), letter({ id: "own", sender_id: userId, unseal_at: future() }), letter({ id: "due" }), letter({ id: "other", pair_id: otherPair })] });
  const result = await f.call("GET");
  assert.equal(result.status, 200);
  assert.equal(result.data.length, 3);
  const sealed = result.data.find(row => row.id === letterId);
  assert.equal(sealed.content, null); assert.equal(sealed.locked, true);
  assert.equal(result.data.find(row => row.id === "own").content, cipher);
  assert.equal(result.data.find(row => row.id === "due").content, cipher);
  assert(f.state.adminSelections.every(columns => !columns.split(",").includes("content")));
  assert.equal(result.headers.get("cache-control"), "private, no-store");
});
test("corrupt legacy letters are explicitly unavailable without fabricated text", async () => {
  const f = fixture({ letters: [letter({ content: "enc:v2:bad:bad:bad" }), letter({ id: "legacy", content: "A real older letter" })] });
  const result = await f.call("GET");
  assert.equal(result.data.find(row => row.id === letterId).content, null);
  assert(result.data.find(row => row.id === letterId).content_error);
  assert.equal(result.data.find(row => row.id === "legacy").content[0].value, "A real older letter");
});
test("inbox and metadata failures never masquerade as an empty inbox", async () => {
  for (const options of [{ databaseFailure: true }, { metadataFailure: true }]) assert.equal((await fixture(options).call("GET")).status, 500);
});
test("invalid input and changed identity cannot send a letter", async () => {
  for (const change of [{ pairId: "or(...)" }, { requestId: "bad" }, { recipientName: "" }, { senderName: "a".repeat(101) }, { envelopeStyle: "unknown" }, { content: "enc:v1:AA==" }, { content: [] }, { content: [{ type: "iframe", value: "bad" }] }, { unseal_at: "bad" }, { unseal_at: "2000-01-01" }]) assert.equal((await fixture().call("POST", { ...body, ...change })).status, 400);
  assert.equal((await fixture().call("POST", { ...body, expectedSenderId: partnerId })).status, 409);
  assert.equal((await fixture().call("POST", body, "{" )).status, 400);
  assert.equal((await fixture().call("POST", body, "x".repeat(512 * 1024 + 1))).status, 413);
});
test("future scheduling requires Plus and normal sends preserve client ciphertext", async () => {
  assert.equal((await fixture({ plus: false }).call("POST", { ...body, unseal_at: future() })).status, 403);
  const f = fixture();
  assert.equal((await f.call("POST", { ...body, unseal_at: future() })).status, 200);
  assert.equal(f.state.letters[0].sender_id, userId);
  assert.equal(f.state.letters[0].content, cipher);
  assert.equal(f.state.letters[0].is_opened, false);
});
test("legacy encryption configuration failures remain server errors", async () => {
  assert.equal((await fixture({ encryptionFailure: true }).call("POST", { ...body, content: [{ type: "text", value: "Real letter" }] })).status, 500);
});
test("retries and lost save responses produce one letter", async () => {
  for (const options of [{}, { commitThenDisconnect: true }]) {
    const f = fixture(options);
    assert.equal((await f.call("POST")).status, 200);
    assert.equal((await f.call("POST")).status, 200);
    assert.equal(f.state.letters.length, 1); assert.equal(f.state.inserts, 1);
  }
  const saved = fixture({ letters: [letter({ sender_id: userId, unseal_at: "2000-01-01T00:00:00Z" })] });
  assert.equal((await saved.call("POST", { ...body, unseal_at: "2000-01-01T00:00:00Z" })).status, 200);
});
test("unsaved sends and ID collisions cannot claim success", async () => {
  assert.equal((await fixture({ insertFailure: true }).call("POST")).status, 500);
  assert.equal((await fixture({ letters: [letter()] }).call("POST")).status, 500);
});
test("only the recipient of an available letter can acknowledge opening", async () => {
  for (const row of [letter({ pair_id: otherPair }), letter({ sender_id: userId }), letter({ unseal_at: future() })]) {
    const f = fixture({ letters: [row] });
    assert([403, 404].includes((await f.call("PATCH", { pairId, id: letterId })).status));
    assert.equal(f.state.patches.length, 0);
  }
  const opened = "2020-01-01T00:00:00Z";
  const f = fixture({ letters: [letter({ opened_at: opened })] });
  const result = await f.call("PATCH", { pairId, id: letterId, content: "tampered", sender_id: userId });
  assert.equal(result.status, 200);
  assert.deepEqual(JSON.parse(JSON.stringify(f.state.patches[0])), { is_opened: true, opened_at: opened });
  assert.equal(f.state.letters[0].content, cipher);
  assert.equal((await fixture({ letters: [letter()], updateFailure: true }).call("PATCH", { pairId, id: letterId })).status, 500);
});
test("content validation preserves supported legacy stickers and rejects unsafe blocks", () => {
  assert.equal(normalizeLetterBlocks([{ type: "text", value: " " }, { type: "cat", media_url: "https://media.test/cat.png" }]).length, 1);
  for (const value of [{}, Array(101).fill({ type: "text", value: "a" }), [{ type: "text", value: "x".repeat(30001) }], [{ type: "cat", media_url: "javascript:alert(1)" }], [{ type: "cat", giphy_id: "../file" }]]) assert.throws(() => normalizeLetterBlocks(value));
});
test("strict legacy decryption fails honestly and supports authenticated encryption", () => {
  const mod = { exports: {} };
  vm.runInNewContext(transpile("src/lib/encryption.ts"), { module: mod, exports: mod.exports, require: () => crypto, Buffer, process: { env: { APP_ENCRYPTION_KEY: "local-test-key" } }, console: { error() {} } });
  const ciphertext = mod.exports.encrypt("The complete real letter");
  assert.equal(mod.exports.decrypt(ciphertext, { strict: true }), "The complete real letter");
  assert.throws(() => mod.exports.decrypt("enc:v2:bad:bad:bad", { strict: true }));
});
