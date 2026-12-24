import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";
import ts from "typescript";

function loadGratitudeDraw() {
  const fullPath = path.resolve(process.cwd(), "src/lib/gratitude-draw.ts");
  const code = ts.transpileModule(readFileSync(fullPath, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const mod = { exports: {} };
  const fn = vm.runInNewContext(
    `(function(module, exports){${code}\n})`,
    { Math, Set, Boolean },
    { filename: fullPath }
  );
  fn(mod, mod.exports);
  return mod.exports;
}

const { pickNextGratitudeNote } = loadGratitudeDraw();

test("1 partner note + 5 own notes: never gets stuck repeating the single partner note", () => {
  const notes = [
    { id: "p1", user_id: "partner" },
    { id: "m1", user_id: "me" },
    { id: "m2", user_id: "me" },
    { id: "m3", user_id: "me" },
    { id: "m4", user_id: "me" },
    { id: "m5", user_id: "me" },
  ];

  let drawn = new Set();
  let lastId = null;
  const sequence = [];

  for (let i = 0; i < 6; i++) {
    const res = pickNextGratitudeNote(notes, "me", drawn, lastId, () => 0);
    assert.ok(res.note);
    sequence.push(res.note.id);
    drawn = res.nextDrawnIds;
    lastId = res.nextLastDrawnId;
  }

  assert.equal(sequence[0], "p1");
  assert.equal(new Set(sequence).size, 6, `Expected 6 unique notes, got: ${sequence.join(", ")}`);
});

test("multiple partner notes + own notes: draws all unseen partner notes first, then own notes", () => {
  const notes = [
    { id: "p1", user_id: "partner" },
    { id: "p2", user_id: "partner" },
    { id: "m1", user_id: "me" },
    { id: "m2", user_id: "me" },
  ];

  let drawn = new Set();
  let lastId = null;
  const order = [];

  for (let i = 0; i < 4; i++) {
    const res = pickNextGratitudeNote(notes, "me", drawn, lastId, () => 0);
    order.push(res.note.id);
    drawn = res.nextDrawnIds;
    lastId = res.nextLastDrawnId;
  }

  assert.deepEqual(order.slice(0, 2).sort(), ["p1", "p2"]);
  assert.deepEqual(order.slice(2, 4).sort(), ["m1", "m2"]);
});

test("reshuffle boundary with 2 notes: never draws the same note twice in a row across 50 draws", () => {
  const notes = [
    { id: "a", user_id: "partner" },
    { id: "b", user_id: "partner" },
  ];

  let drawn = new Set();
  let lastId = null;

  for (let i = 0; i < 50; i++) {
    const res = pickNextGratitudeNote(notes, "me", drawn, lastId);
    assert.ok(res.note);
    assert.notEqual(res.note.id, lastId, `Repeated note ${lastId} back-to-back at step ${i}`);
    drawn = res.nextDrawnIds;
    lastId = res.nextLastDrawnId;
  }
});

test("edge cases: 0 notes, 1 note, newly added note, and deleted lastDrawnId pruning", () => {
  const empty = pickNextGratitudeNote([], "me", new Set(), null);
  assert.equal(empty.note, null);

  const single = [{ id: "only", user_id: "me" }];
  const r1 = pickNextGratitudeNote(single, "me", new Set(), null);
  assert.equal(r1.note?.id, "only");
  const r2 = pickNextGratitudeNote(single, "me", r1.nextDrawnIds, r1.nextLastDrawnId);
  assert.equal(r2.note?.id, "only");
  assert.equal(r2.reshuffled, true);

  const expanded = [...single, { id: "new-partner", user_id: "partner" }];
  const r3 = pickNextGratitudeNote(expanded, "me", r2.nextDrawnIds, r2.nextLastDrawnId);
  assert.equal(r3.note?.id, "new-partner");
  assert.equal(r3.reshuffled, false);

  // If previously drawn note was deleted, pruned drawnIds/lastDrawnId still draws cleanly
  const remaining = [{ id: "survivor", user_id: "me" }];
  const r4 = pickNextGratitudeNote(remaining, "me", new Set(["deleted-1"]), "deleted-1");
  assert.equal(r4.note?.id, "survivor");
  assert.equal(r4.reshuffled, false);

  // Unavailable notes are skipped whenever readable notes exist, and used only as fallback
  const mixed = [
    { id: "broken-partner", user_id: "partner", unavailable: true },
    { id: "readable-me", user_id: "me", unavailable: false },
  ];
  const r5 = pickNextGratitudeNote(mixed, "me", new Set(), null, () => 0);
  assert.equal(r5.note?.id, "readable-me");

  const allBroken = [{ id: "only-broken", user_id: "partner", unavailable: true }];
  const r6 = pickNextGratitudeNote(allBroken, "me", new Set(), null, () => 0);
  assert.equal(r6.note?.id, "only-broken");
});
