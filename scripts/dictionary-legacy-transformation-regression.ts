import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { transformationForEditor, legacyTransformationEvidence, standardiseTransformations, reviewedTransformation } from "../lib/teaching-dictionary-manager/transformations";

const fixtures = [
  { word: "argument", source: "arguement", target: "argument", base: "argue", surface: "argu" },
  { word: "famous", source: "fameous", target: "famous", base: "fame", surface: "fam" },
  { word: "mysterious", source: "mysteryous", target: "mysterious", base: "mystery", surface: "mysteri" },
];
const require = createRequire(import.meta.url);
const React = require("react");
Object.assign(globalThis, { React });
const { renderToStaticMarkup } = require("react-dom/server");
// The transformation editor only needs asParts; avoid loading unrelated server actions through AffixPicker.
const Module = require("node:module");
const load = Module._load;
Module._load = function (id: string, ...args: unknown[]) {
  return id === "./affix-picker" ? { AffixPicker: () => null } : load.call(this, id, ...args);
};
const { TransformationEditor } = require("../app/(authenticated)/admin/teaching-dictionary/transformation-editor");
Module._load = load;
for (const fixture of fixtures) {
  const saved = [{ kind: "editorial_alignment_candidate", source: fixture.source, target: fixture.target }];
  const before = JSON.stringify(saved);
  const projected = transformationForEditor(saved[0]);
  assert.equal(projected.sourceText, "");
  assert.equal(projected.sourcePartId, "");
  assert.equal(legacyTransformationEvidence(projected), fixture.source + " → " + fixture.target);
  assert.throws(() => standardiseTransformations([], saved as never), /Review the older spelling note/);
  let writes = 0;
  const html = renderToStaticMarkup(React.createElement(TransformationEditor, {
    parts: [{ kind: "base", sourceText: fixture.base, surfaceText: fixture.surface }],
    value: saved, onChange: () => { writes++; },
  }));
  assert(html.includes("Earlier saved spelling note"));
  assert(html.includes(fixture.source + " → " + fixture.target));
  assert(html.includes("Add spelling change"));
  assert.equal(writes, 0);
  assert.equal(JSON.stringify(saved), before);
}
for (const malformed of [null, undefined, 3, "old note", {}, { type: 5 }, { explanation: 4 }]) {
  assert.doesNotThrow(() => renderToStaticMarkup(React.createElement(TransformationEditor,
    { parts: [], value: [malformed], onChange: () => assert.fail("read wrote changes") })));
  assert.throws(() => reviewedTransformation(malformed as never), /Review the older spelling note/);
}
const approved = { type: "change_final_y_to_i", sourcePartId: "base", sourceText: "rely", surfaceText: "reli", explanation: "Change the final y to i before adding the next part." };
assert.deepEqual(transformationForEditor(approved), approved);
assert.equal(legacyTransformationEvidence(approved), null);
assert.deepEqual(standardiseTransformations([], [approved]), [approved]);
assert.throws(() => reviewedTransformation({ ...approved, surfaceText: "wrong" }), /does not change/);
assert.throws(() => reviewedTransformation({ ...approved, type: "other_reviewed_change", explanation: "" }), /Explain/);
console.log("PASS: legacy Dictionary notes render without writes; current approvals remain intact and invalid writes are rejected.");
