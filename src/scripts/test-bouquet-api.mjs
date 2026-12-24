import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import { NextResponse } from "next/server.js";
import ts from "typescript";

function load(path, imports = {}) {
  const source = readFileSync(path, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const mod = { exports: {} };
  vm.runInNewContext(outputText, {
    module: mod, exports: mod.exports, URL, console: { error() {} },
    require(name) {
      assert(Object.hasOwn(imports, name), `Unexpected dependency: ${name}`);
      return imports[name];
    },
  });
  return mod.exports;
}

const flowersData = load("src/lib/bouquet/flowers-data.ts");
const delivery = load("src/lib/bouquet/delivery.ts", { "./flowers-data": flowersData });
const alice = "10000000-0000-4000-8000-000000000001";
const bob = "10000000-0000-4000-8000-000000000002";
const other = "10000000-0000-4000-8000-000000000003";
const pairId = "20000000-0000-4000-8000-000000000001";
const id = "30000000-0000-4000-8000-000000000001";
const design = {
  flowers: ["rose", "daisy", "peony"], wrappingId: "kraft", ribbonId: "ivory",
  greeneryId: "fern", atmosphereId: "none", toName: "Bob", fromName: "Alice",
  message: "", seed: 0.84, isMono: true,
  positions: flowersData.generateArrangement(["rose", "daisy", "peony"], 0.84),
};

function fixture() {
  const state = {
    notifications: [], memories: new Map(), user: alice, saveFails: false,
    memoryFails: false, responseLost: false, archived: false, readFails: false,
  };
  const db = {
    auth: { getUser: async () => ({ data: { user: state.user ? { id: state.user } : null }, error: null }) },
    rpc: async () => ({ error: null }),
    from(table) {
      if (table === "shared_moments") {
        return {
          async upsert(row, options) {
            assert.deepEqual({ ...options }, { onConflict: "id", ignoreDuplicates: true });
            if (state.memoryFails) return { error: { message: "Unable to save memory" } };
            state.memories.set(row.id, row);
            return { error: null };
          },
        };
      }
      const predicates = [];
      let single = false;
      let inserted;
      const query = {
        select() { return query; },
        eq(field, value) { predicates.push(row => row[field] === value); return query; },
        not(field, op, value) {
          assert.equal(field, "metadata->bouquet");
          assert.equal(op, "is");
          assert.equal(value, null);
          predicates.push(row => row.metadata?.bouquet != null);
          return query;
        },
        or() { predicates.push(row => [row.user_a_id, row.user_b_id].includes(state.user)); return query; },
        order() { return query; },
        limit() { return query; },
        maybeSingle() { single = true; return query; },
        insert(row) { inserted = row; return query; },
        then(resolve, reject) {
          try {
            if (table === "pairs") {
              const row = { id: pairId, user_a_id: alice, user_b_id: bob, status: state.archived ? "archived" : "active" };
              return resolve({ data: predicates.every(matches => matches(row)) ? row : null, error: null });
            }
            assert.equal(table, "notifications");
            if (inserted) {
              if (state.saveFails || state.notifications.some(row => row.id === inserted.id)) {
                return resolve({ data: null, error: { message: "Insert failed" } });
              }
              const row = { ...inserted, read: false, created_at: "2026-12-14T12:00:00Z" };
              state.notifications.push(row);
              return resolve(state.responseLost ? { data: null, error: { message: "Lost response" } } : { data: row, error: null });
            }
            if (state.readFails) return resolve({ data: null, error: { message: "Inbox unavailable" } });
            const rows = state.notifications.filter(row => predicates.every(matches => matches(row)));
            return resolve({ data: single ? rows[0] ?? null : rows, error: null });
          } catch (error) {
            return reject(error);
          }
        },
      };
      return query;
    },
  };
  const route = load("src/app/api/bouquet/route.ts", {
    "next/server": { NextResponse },
    "@/lib/bouquet/delivery": delivery,
    "@/lib/supabase/server": { createClient: async () => db },
  });
  async function call(method, query = "", patch = {}) {
    const response = await route[method](new Request("https://pairfect.test/api/bouquet" + query, {
      method,
      ...(method === "POST" && { body: JSON.stringify({ id, pairId, senderId: alice, design, ...patch }) }),
    }));
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    return { status: response.status, data: await response.json() };
  }
  return { state, call };
}

test("a private delivery is received exactly as sent, with a link in the original insert", async () => {
  const { state, call } = fixture();
  assert.deepEqual(await call("POST"), { status: 200, data: { delivered: true, memorySaved: true } });
  assert.equal(state.notifications[0].metadata.route, "/bouquet?unwrap=" + id);
  assert.equal(state.notifications[0].sender_id, alice);
  assert.equal(state.notifications[0].recipient_id, bob);
  state.user = bob;
  const list = await call("GET");
  assert.equal(list.data.bouquets.length, 1);
  const detail = await call("GET", "?id=" + id);
  const { id: seenId, createdAt, read, ...received } = detail.data.bouquet;
  assert.equal(seenId, id);
  assert.equal(read, false);
  assert.ok(createdAt);
  assert.deepEqual(received, JSON.parse(JSON.stringify(design)));
});

test("signed-out and unrelated users cannot read a private delivery", async () => {
  const { state, call } = fixture();
  await call("POST");
  state.user = null;
  assert.equal((await call("GET", "?id=" + id)).status, 401);
  assert.equal((await call("POST")).status, 401);
  for (const user of [alice, other]) {
    state.user = user;
    assert.equal((await call("GET", "?id=" + id)).status, 404);
    assert.deepEqual((await call("GET")).data.bouquets, []);
    assert.equal((await call("GET", "?recipientId=" + bob)).status, 403);
  }
});

test("ordinary notifications and incomplete payloads do not become invented keepsakes", async () => {
  const { state, call } = fixture();
  state.user = bob;
  state.notifications.push({ id, recipient_id: bob, type: "letter_sent", title: "A bouquet of memories", metadata: {} });
  assert.equal((await call("GET", "?id=" + id)).status, 404);
  state.notifications[0].metadata.bouquet = { flowers: ["unknown-flower"], message: "A real note" };
  assert.equal((await call("GET", "?id=" + id)).status, 422);
  assert.deepEqual((await call("GET")).data, { bouquets: [], unavailableCount: 1 });
  state.notifications[0].metadata.bouquet = { flowers: ["rose"], wrapping: "wrap-kraft" };
  const legacy = (await call("GET", "?id=" + id)).data.bouquet;
  assert.equal(legacy.wrappingId, "kraft");
  assert.equal(legacy.message, "");
});

test("failed saves and inactive pairs cannot report success or create a memory", async () => {
  const { state, call } = fixture();
  state.archived = true;
  assert.equal((await call("POST")).status, 403);
  state.archived = false;
  state.saveFails = true;
  assert.equal((await call("POST")).status, 500);
  assert.equal(state.memories.size, 0);
  assert.equal(state.notifications.length, 0);
  state.readFails = true;
  assert.equal((await call("GET")).status, 500);
});

test("a lost response or failed memory save can be retried without duplicate deliveries", async () => {
  const { state, call } = fixture();
  state.responseLost = true;
  state.memoryFails = true;
  assert.deepEqual((await call("POST")).data, { delivered: true, memorySaved: false });
  state.memoryFails = false;
  assert.deepEqual((await call("POST")).data, { delivered: true, memorySaved: true });
  assert.equal(state.notifications.length, 1);
  assert.equal(state.memories.size, 1);
});
