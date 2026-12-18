import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_JAR_PARCELS, parcelLayout, parcelSlot, visibleJarPile } from "../src/components/rituals/jar-layout.ts";

const note = (id) => ({ id: String(id), user_id: "partner", created_at: "2026-01-01", content: "" });
const collection = (count) => Array.from({ length: count }, (_, index) => note(count - index));
const slots = (notes) => new Map(visibleJarPile(notes).map(({ note, slot }) => [note.id, slot]));

test("adding a note leaves each existing parcel at the same location", () => {
  const original = collection(7);
  const updated = [note(8), ...original];
  for (const [id, index] of slots(original)) {
    assert.equal(slots(updated).get(id), index);
    assert.equal(parcelSlot(updated, id), index);
  }
  assert.equal(parcelSlot(updated, "8"), 7);
});

test("a full jar reuses the oldest visible slot without moving other parcels", () => {
  const original = collection(MAX_JAR_PARCELS);
  const updated = [note(MAX_JAR_PARCELS + 1), ...original];
  const before = slots(original);
  const after = slots(updated);
  assert.equal(after.size, MAX_JAR_PARCELS);
  assert.equal(after.get(String(MAX_JAR_PARCELS + 1)), before.get("1"));
  assert.equal(after.has("1"), false);
  for (const [id, slot] of after) {
    if (before.has(id)) assert.equal(slot, before.get(id));
  }
});

test("all visible slots have consistent landing and drawing locations", () => {
  const notes = collection(71);
  const visible = visibleJarPile(notes);
  assert.equal(visible.length, MAX_JAR_PARCELS);
  assert.equal(new Set(visible.map(entry => entry.slot)).size, MAX_JAR_PARCELS);
  for (const { note, slot } of visible) {
    assert.equal(parcelSlot(notes, note.id), slot);
    const position = parcelLayout(slot);
    assert.ok(position.left >= 20 && position.left <= 80);
    assert.ok(position.bottom >= 0 && position.bottom <= 60);
  }
});
