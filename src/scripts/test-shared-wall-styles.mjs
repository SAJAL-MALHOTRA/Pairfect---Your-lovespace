import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const source = readFileSync("src/lib/shared-wall/types.ts", "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
});
const { defaultNoteStyle, PIN_CHARMS, PAPER_STOCKS } =
  await import("data:text/javascript;base64," + Buffer.from(outputText).toString("base64"));

test("wall IDs with the high bit set always resolve a real pin and paper", () => {
  const ids = Array.from({ length: 1024 }, (_, i) => "m_demo" + i);
  for (const id of ids) {
    const style = defaultNoteStyle(id);
    assert.ok(PIN_CHARMS[style.charm]?.bgClass, id);
    assert.ok(PAPER_STOCKS[style.paper]?.cardClass, id);
    assert.deepEqual(defaultNoteStyle(id), style);
  }
});
