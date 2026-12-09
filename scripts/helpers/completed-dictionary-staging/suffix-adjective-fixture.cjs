/* eslint-disable @typescript-eslint/no-require-imports -- disposable real-action staging fixture. */
const assert = require("node:assert/strict");

exports.prepare = async ({ sql, buildReviewWorkbook, importReviewedMultiSenseCsv, Excel, affixes, family }) => {
  const skill = "D4_MOR_SUFFIXES_ABLE_IBLE";
  const prefixes = [["re", "re"], ["pre", "re"], ["un", "re"], ["mis", "re"]];
  const bundles = prefixes.map(forms => {
    let offset = 0;
    const parts = forms.map((text, index) => {
      const part = { id: `prefix${index}`, kind: "prefix", sourceText: text, surfaceText: text,
        gloss: ({ re: "again or back", pre: "before", un: "not" })[text] ?? "wrongly or badly",
        displayRange: { start: offset, end: offset + text.length } };
      offset += text.length;
      return part;
    });
    parts.push({ id: "base", kind: "base", sourceText: "wash", surfaceText: "wash", gloss: "To clean something with water.", displayRange: { start: offset, end: offset + 4 } });
    offset += 4;
    parts.push({ id: "suffix", kind: "suffix", sourceText: "able", surfaceText: "able",
      gloss: affixes.rows.find(row => row.source_text === "able")?.gloss ?? "able to be", displayRange: { start: offset, end: offset + 4 } });
    const word = parts.map(part => part.surfaceText).join(""), sentence = `We tested ${word} today.`;
    return { wordId: "", displayWord: word, sourceSenseReviewedAt: "", divisions: [...forms, "wash", "able"].join("·"),
      senseSet: { senses: [{ id: "adjective", definition: "Able to carry out this disposable synthetic fixture action.", partOfSpeech: "adjective",
        pronunciationId: "uk", dictationSentence: sentence, dictationTargetTokenIndex: 2 }],
      pronunciations: [{ id: "uk", ipa: "/test/", spokenSyllableCount: 4, stressPattern: "unstressed-unstressed-primary-unstressed" }] },
      analyses: [{ senseId: "adjective", parts, joins: parts.slice(1).map((part, index) => ({ afterPartId: parts[index].id, beforePartId: part.id, joinType: "none" })),
        transformations: [], wordSum: parts.map(part => part.sourceText).join(" + ") + " → " + word,
        familyKey: family, componentPartId: "base", relationshipKind: "derived", requestedSkillKeys: [skill] }] };
  });
  const existing = await sql.query("select count(*)::int n from canonical_teaching_dictionary_words where normalised_word=any($1) and row_status='active'", [bundles.map(bundle => bundle.displayWord)]);
  assert.equal(existing.rows[0].n, 0, "Source adjectives must be genuinely new disposable fixtures");
  const bytes = await buildReviewWorkbook({ skill, title: "Disposable source-adjective fixture", bundles, notes: new Map(), families: new Map(), requestedSenses: new Map() });
  const workbook = new Excel.Workbook();
  await workbook.xlsx.load(bytes);
  const sheet = workbook.getWorksheet("Words to review"), headers = sheet.getRow(3).values;
  for (let index = 0; index < bundles.length; index++) for (const [header, value] of [
    ["Use in lesson", "Yes"], ["Dictionary spoken syllable divisions", bundles[index].divisions],
    ["Age band", "middle_primary"], ["Frequency band", "medium"], ["Complexity band", "medium"], ["Has schwa", "No"],
  ]) {
    assert(headers.indexOf(header) > 0, header);
    sheet.getCell(index + 4, headers.indexOf(header)).value = value;
  }
  const form = new FormData();
  form.set("workbook_skill", skill);
  form.set("review_workbook", new File([await workbook.xlsx.writeBuffer()], "disposable-source-adjectives.xlsx"));
  const result = await importReviewedMultiSenseCsv({}, form);
  assert(!result.error, JSON.stringify(result));
  assert.equal(result.issues?.length ?? 0, 0, JSON.stringify(result));
  assert.equal(result.words, 4);
  return bundles;
};
