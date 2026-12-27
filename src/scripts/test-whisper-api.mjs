import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import nodeCrypto from "node:crypto";
import vm from "node:vm";
import ts from "typescript";
import { NextResponse } from "next/server.js";
const userId = "10000000-0000-4000-8000-000000000001";
const partnerId = "10000000-0000-4000-8000-000000000002";
const pairId = "20000000-0000-4000-8000-000000000001";
const otherPair = "20000000-0000-4000-8000-000000000002";
const noteId = "30000000-0000-4000-8000-000000000001";
const cipher = Buffer.alloc(600, 2);
cipher[0] = 1;
const body = { pairId, requestId: noteId, frequency: 91.7, title: "Hello", encrypted: true,
    duration: 2, audioMime: "audio/mp4", moodTag: "sweet", senderName: "Forged sender",
    audioData: "data:application/octet-stream;base64," + cipher.toString("base64") };
const code = ts.transpileModule(readFileSync("src/app/api/whisper/route.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const encCode = ts.transpileModule(readFileSync("src/lib/encryption.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
const encModule = { exports: {} };
vm.runInNewContext(encCode, { module: encModule, exports: encModule.exports, Buffer, console, process: { env: { APP_ENCRYPTION_KEY: "test-whisper-server-encryption-key-32bytes" } }, require(m) { if (m === "crypto" || m === "node:crypto") return nodeCrypto; throw new Error(m); } });
function fixture(options = {}) {
    const state = { notes: options.notes || [], uploads: [], removed: [], signed: [], adminCalls: 0 };
    const db = {
        auth: { getUser: async () => ({ data: { user: options.signedOut ? null : { id: userId } }, error: null }) },
        from(table) {
            let action = "select", patch, filters = [], single = false;
            const query = {
                select() { return query; }, eq(key, value) { filters.push(row => row[key] === value); return query; },
                neq(key, value) { filters.push(row => row[key] !== value); return query; },
                or(value) { if (table === "pairs")
                    assert(value.includes(userId)); return query; },
                order() { return query; }, maybeSingle() { single = true; return query; }, single() { single = true; return query; },
                insert(value) { action = "insert"; patch = value; return query; }, update(value) { action = "update"; patch = value; return query; },
                delete() { action = "delete"; return query; },
                then(resolve, reject) {
                    try {
                        if (options.databaseFailure && table === "whispers")
                            return resolve({ data: null, error: { code: "XX000", message: "Database failed" } });
                        let rows = table === "pairs" ? [{ id: pairId, status: "active" }] : table === "users" ? [{ id: userId, display_name: "Alex" }] : state.notes;
                        if (options.unpaired && table === "pairs")
                            rows = [];
                        if (action === "insert") {
                            if (options.insertFailure)
                                return resolve({ data: null, error: { code: "23514", message: "Insert failed" } });
                            if (options.insertUnknownFailure)
                                return resolve({ data: null, error: { message: "Connection dropped" } });
                            state.notes.push(patch);
                            rows = [patch];
                            if (options.commitThenDisconnect)
                                return resolve({ data: null, error: { message: "Connection dropped after commit" } });
                        }
                        else {
                            rows = rows.filter(row => filters.every(check => check(row)));
                            if (action === "update") {
                                if (options.updateFailure)
                                    return resolve({ data: null, error: { message: "Update failed" } });
                                rows.forEach(row => Object.assign(row, patch));
                            }
                            if (action === "delete") {
                                if (options.deleteFailure)
                                    return resolve({ data: null, error: { message: "Delete failed" } });
                                state.notes = state.notes.filter(row => !rows.includes(row));
                            }
                        }
                        resolve({ data: single ? rows[0] || null : rows, error: null });
                    }
                    catch (error) {
                        reject(error);
                    }
                },
            };
            return query;
        },
    };
    const admin = { storage: { from(bucket) {
                assert.equal(bucket, "memories");
                return {
                    async upload(path, bytes, config) { state.uploads.push({ path, bytes, config }); return { error: options.uploadFailure ? { message: "upload failed" } : options.uploadConflict ? { message: "Already exists", statusCode: "409" } : null }; },
                    async createSignedUrl(path, expiry) { state.signed.push({ path, expiry }); const unavailable = options.signFailure || path.includes("missing"); return { data: unavailable ? null : { signedUrl: `https://storage.test/storage/v1/object/sign/memories/${path}?token=fresh` }, error: unavailable ? { message: "sign failed" } : null }; },
                    async remove(paths) { state.removed.push(...paths); return { error: null }; },
                };
            } } };
    const routeModule = { exports: {} };
    const context = { module: routeModule, exports: routeModule.exports, Buffer, Blob, Uint8Array, URL, TextDecoder, console: { error() { } }, process: { env: { NEXT_PUBLIC_SUPABASE_URL: "https://storage.test" } }, require(name) {
            if (name === "node:crypto")
                return { randomUUID: () => noteId };
            if (name === "next/server")
                return { NextResponse };
            if (name.includes("supabase/server"))
                return { createClient: async () => db };
            if (name.includes("supabase/admin"))
                return { createAdminClient: () => { state.adminCalls++; return admin; } };
            if (name.includes("whisper/types"))
                return { MIN_FREQUENCY: 87.6, MAX_FREQUENCY: 98.1, MOOD_TAG_LABELS: { sweet: {}, romantic: {} } };
            if (name.includes("encryption"))
                return encModule.exports;
            throw new Error(name);
        } };
    vm.runInNewContext(code, context);
    async function call(method, payload = body, query = "") {
        const request = new Request("https://pairfect.test/api/whisper" + query, { method, ...(method === "POST" || method === "PATCH" ? { body: JSON.stringify(payload) } : {}) });
        const response = await routeModule.exports[method](request);
        return { status: response.status, data: await response.json(), headers: response.headers };
    }
    return { state, call };
}
const note = (extra = {}) => ({ id: noteId, pair_id: pairId, sender_id: partnerId, frequency: 91.7, duration: 2, audio_url: `storage:${pairId}/whispers/recording.mp4.enc`, ...extra });
test("all methods reject signed-out callers before administrative access", async () => {
    for (const method of ["GET", "POST", "PATCH", "DELETE"]) {
        const f = fixture({ signedOut: true });
        assert.equal((await f.call(method)).status, 401);
        assert.equal(f.state.adminCalls, 0);
    }
});
test("another pair cannot read, upload or acknowledge a whisper", async () => {
    const f = fixture({ notes: [note({ pair_id: otherPair })] });
    assert.equal((await f.call("GET", null, `?pairId=${otherPair}`)).status, 403);
    assert.equal((await f.call("POST", { ...body, pairId: otherPair })).status, 403);
    assert.equal((await f.call("PATCH", { id: noteId, listened: true })).status, 403);
    assert.equal(f.state.adminCalls, 0);
});
test("invalid identifiers and recording bounds are rejected before upload", async () => {
    for (const change of [{ pairId: "x,or(...)" }, { frequency: 100 }, { frequency: 91.75 }, { duration: 0 }, { duration: 61 }, { duration: "2" }, { audioData: "data:text/html;base64,AAAA" }, { audioData: "https://arbitrary.test/file" }, { requestId: "invalid" }, { audioMime: "text/html" }]) {
        const f = fixture();
        assert.equal((await f.call("POST", { ...body, ...change })).status, 400);
        assert.equal(f.state.uploads.length, 0);
    }
});
test("send saves a real record with authenticated sender and private storage reference", async () => {
    const f = fixture();
    const result = await f.call("POST");
    assert.equal(result.status, 200);
    assert.equal(f.state.notes.length, 1);
    assert.equal(f.state.notes[0].sender_id, userId);
    assert.equal(f.state.notes[0].sender_name, "Alex");
    assert.match(f.state.notes[0].audio_url, /^storage:/);
    assert.match(result.data.whisper.audio_url, /token=fresh/);
    assert.equal(f.state.uploads[0].config.upsert, false);
    assert.equal(result.headers.get("cache-control"), "private, no-store");
});
test("a retry of a saved recording does not upload or insert again", async () => {
    const f = fixture();
    await f.call("POST");
    const result = await f.call("POST");
    assert.equal(result.status, 200);
    assert.equal(f.state.notes.length, 1);
    assert.equal(f.state.uploads.length, 1);
});
test("storage, signing and database failures cannot claim delivery", async () => {
    for (const options of [{ uploadFailure: true }, { signFailure: true }, { insertFailure: true }]) {
        const f = fixture(options);
        const result = await f.call("POST");
        assert(result.status >= 500);
        assert.equal(f.state.notes.length, 0);
        assert.notEqual(result.data.success, true);
        if (!options.uploadFailure)
            assert.equal(f.state.removed.length, 1);
    }
});
test("GET failures remain errors and legacy signed audio receives a fresh link", async () => {
    const failed = fixture({ databaseFailure: true });
    assert.equal((await failed.call("GET", null, `?pairId=${pairId}`)).status, 500);
    const f = fixture({ notes: [note({ audio_url: `https://storage.test/storage/v1/object/sign/memories/${pairId}/whispers/old.mp4.enc?token=expired` })] });
    const result = await f.call("GET", null, `?pairId=${pairId}`);
    assert.equal(result.status, 200);
    assert.match(result.data[0].audio_url, /token=fresh/);
});
test("only recipients may acknowledge and failed acknowledgements stay errors", async () => {
    const own = fixture({ notes: [note({ sender_id: userId })] });
    assert.equal((await own.call("PATCH", { id: noteId, listened: true })).status, 403);
    const failed = fixture({ notes: [note()], updateFailure: true });
    assert.equal((await failed.call("PATCH", { id: noteId, listened: true })).status, 500);
    const valid = fixture({ notes: [note()] });
    const result = await valid.call("PATCH", { id: noteId, listened: true });
    assert.equal(result.status, 200);
    assert(result.data.listened_at);
});
test("delete enforces sender ownership and reports database failure", async () => {
    const other = fixture({ notes: [note()] });
    assert.equal((await other.call("DELETE", null, `?id=${noteId}`)).status, 403);
    assert.equal(other.state.notes.length, 1);
    const failed = fixture({ notes: [note({ sender_id: userId })], deleteFailure: true });
    assert.equal((await failed.call("DELETE", null, `?id=${noteId}`)).status, 500);
    assert.equal(failed.state.notes.length, 1);
    const valid = fixture({ notes: [note({ sender_id: userId })] });
    assert.equal((await valid.call("DELETE", null, `?id=${noteId}`)).status, 200);
    assert.equal(valid.state.notes.length, 0);
    assert.equal(valid.state.removed.length, 1);
});
test("encoded storage traversal is never passed to the signing service", async () => {
    for (const path of [`${pairId}/whispers/%2e%2e/%2e%2e/${otherPair}/whispers/file.mp4.enc`, `${pairId}/whispers/file.mp4.enc?x=/other`, `${pairId}/whispers/%252e%252e/file.webm.enc`, `${pairId}/whispers/../other.mp4.enc`]) {
        const f = fixture({ notes: [note({ audio_url: "storage:" + path })] });
        assert.equal((await f.call("GET", null, `?pairId=${pairId}`)).status, 200);
        assert.equal(f.state.signed.length, 0);
    }
});
test("a missing audio object leaves other archive entries available", async () => {
    const f = fixture({ notes: [note(), note({ id: "40000000-0000-4000-8000-000000000001", audio_url: `storage:${pairId}/whispers/missing.mp4.enc` })] });
    const result = await f.call("GET", null, `?pairId=${pairId}`);
    assert.equal(result.status, 200);
    assert.equal(result.data.length, 2);
    assert.match(result.data[0].audio_url, /token=fresh/);
    assert.equal(result.data[1].audio_url, "");
    assert(result.data[1].audio_error);
});
test("a lost insert response is reconciled without deleting committed audio", async () => {
    const f = fixture({ commitThenDisconnect: true });
    const result = await f.call("POST");
    assert.equal(result.status, 200);
    assert.equal(f.state.notes.length, 1);
    assert.equal(f.state.removed.length, 0);
    assert.equal((await f.call("POST")).status, 200);
    assert.equal(f.state.uploads.length, 1);
});
test("uncertain commits retain audio and a retry can reuse an existing upload", async () => {
    const uncertain = fixture({ insertUnknownFailure: true });
    assert.equal((await uncertain.call("POST")).status, 500);
    assert.equal(uncertain.state.removed.length, 0);
    const retried = fixture({ uploadConflict: true });
    assert.equal((await retried.call("POST")).status, 200);
    assert.equal(retried.state.notes.length, 1);
    assert.equal(retried.state.removed.length, 0);
});

test("seamless server-side upload encrypts audio with AES-256-GCM (.senc) and returns authenticated stream URL", async () => {
    const rawAudio = Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.alloc(320, 42)]);
    const f = fixture();
    const result = await f.call("POST", {
        ...body,
        encrypted: false,
        audioMime: "audio/webm; codecs=opus",
        audioData: "data:audio/webm;base64," + rawAudio.toString("base64"),
    });
    assert.equal(result.status, 200);
    assert.equal(f.state.uploads.length, 1);
    assert.match(f.state.uploads[0].path, /\.webm\.senc$/);
    assert.equal(result.data.whisper.audio_url, `/api/whisper/${noteId}/audio`);
    const uploaded = f.state.uploads[0].bytes;
    assert.equal(encModule.exports.isServerEncryptedBuffer(uploaded), true);
    assert.notDeepEqual(uploaded, rawAudio);
    const decrypted = encModule.exports.decryptBuffer(uploaded);
    assert.deepEqual(decrypted, rawAudio);
    const tampered = Buffer.from(uploaded);
    tampered[tampered.length - 1] ^= 0xff;
    assert.throws(() => encModule.exports.decryptBuffer(tampered));
});
