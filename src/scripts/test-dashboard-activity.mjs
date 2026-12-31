import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const source = readFileSync("src/app/dashboard/recent-activity.ts", "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
});
const { recentActivity } = await import("data:text/javascript;base64," + Buffer.from(outputText).toString("base64"));

const empty = { recentLetters: [], recentGratitude: [], recentMoments: [] };
const letter = (id, sender_id, hour, day = 15) => ({
  id, sender_id, sent_at: new Date(2026, 4, day, hour).toISOString(),
});

test("home groups consecutive letters by sender and local date without changing the source", () => {
  const letters = [letter("a","self",2), letter("b","self",1), letter("c","self",23,14), letter("d","other",21,14)];
  const rows = recentActivity({ ...empty, recentLetters: letters }, "self", "Ash");
  assert.deepEqual(rows.map(row => row.text), ["You wrote 2 letters","You wrote a letter","Ash sent you a letter"]);
  assert.equal(letters.length, 4);
  assert.equal(rows[0].href, "/love-letter");
});

test("home keeps intervening memories in order and handles a missing summary", () => {
  assert.deepEqual(recentActivity(null, "self","Ash"), []);
  const rows = recentActivity({
    ...empty,
    recentGratitude: [1, 3, 4].map(hour => ({id: String(hour), user_id: "other", created_at: letter("", "", hour).sent_at})),
    recentMoments: [{id:"m", title:"Sunday", created_at:letter("", "", 2).sent_at}],
  }, "self", "Ash");
  assert.deepEqual(rows.map(row => row.text), ["Ash added 2 gratitude notes", "Sunday", "Ash added a gratitude note"]);
  assert.deepEqual(rows.map(row => row.href), ["/gratitude-jar","/moments","/gratitude-jar"]);
});
