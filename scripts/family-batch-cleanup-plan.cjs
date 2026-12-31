const fs = require("fs"),
  M = require("module"),
  a = require("assert/strict"),
  { randomUUID, createHash } = require("crypto"),
  D = "outputs/adle-family-alignment/batch-cleanup-staging-20261231/",
  p = JSON.parse(fs.readFileSync(D + "production-inventory.private.json")),
  previous = M._load;
M._load = function (n, ...args) {
  if (n === "server-only") return {};
  return previous.call(this, n, ...args);
};
require("tsx/cjs");
const {
    auditCanonicalMorphology,
  } = require("../lib/teaching-dictionary-manager/canonical-morphology"),
  { senseSetErrors } = require("../lib/teaching-dictionary-manager/senses"),
  {
    generatedWordSum,
  } = require("../lib/teaching-dictionary-manager/authoring");
const norm = (t) =>
    String(t ?? "")
      .toLowerCase()
      .replace(/[\s.!]+/gu, " ")
      .trim(),
  pos = {
    a: "determiner",
    an: "determiner",
    any: "determiner",
    as: "conjunction",
    because: "conjunction",
    eight: "numeral",
    every: "determiner",
    he: "pronoun",
    her: "determiner",
    his: "determiner",
    i: "pronoun",
    in: "preposition",
    me: "pronoun",
    my: "determiner",
    no: "determiner",
    out: "adverb",
    she: "pronoun",
    some: "determiner",
    ten: "numeral",
    that: "determiner",
    the: "determiner",
    these: "determiner",
    this: "determiner",
    twenty: "numeral",
    what: "determiner",
    when: "adverb",
    you: "pronoun",
    few: "determiner",
    third: "adjective",
    antique: "noun",
    chief: "noun",
    fizz: "noun",
    fudge: "noun",
    down: "adverb",
    please: "verb",
  },
  held = {};
for (const word of [
  "bank",
  "bat",
  "board",
  "court",
  "draw",
  "even",
  "fan",
  "form",
  "jam",
  "light",
  "pupil",
  "quack",
  "rock",
  "sink",
  "suit",
  "tick",
  "train",
  "whip",
  "mine",
  "mean",
  "bowl",
  "plain",
  "plane",
  "bear",
  "right",
])
  held[word] =
    "Distinct or potentially unrelated meanings need a member-by-meaning decision; retain all existing records.";
for (const word of [
  "am",
  "is",
  "became",
  "become",
  "broke",
  "fed",
  "stole",
  "being",
  "scissor",
  "scissors",
  "can",
  "may",
  "shall",
  "should",
  "will",
  "would",
  "fore",
  "super",
])
  held[word] =
    "Check the existing grammatical or component role before confirming an independent starting family.";
for (const word of [
  "auto",
  "back",
  "bubble",
  "comb",
  "early",
  "giant",
  "handle",
  "human",
  "mack",
  "mind",
  "net",
  "panic",
  "point",
  "roar",
  "tune",
  "zip",
  "throw",
  "your",
  "while",
  "little",
])
  held[word] =
    "The stored definition, exact example, morphology or previously reviewed meaning needs a focused correction; retain current facts.";
for (const word of [
  "antique",
  "as",
  "doubt",
  "fizz",
  "promise",
  "please",
  "orange",
  "own",
  "score",
  "scrap",
  "stain",
  "toast",
  "no",
  "third",
  "when",
])
  held[word] =
    "Related roles need precise Dictionary definitions/examples retained together; do not approve a mismatched class or example.";
held.ever =
  "Review the emphasis/indefinite component role in however, whatever and whatsoever alongside the temporal base meaning.";
a(!fs.existsSync(D + "reviewed-plan.private.json"), "Do not overwrite the frozen reviewed manifest");
const entries = [];
for (const q of p.queue.rows) {
  const f = p.families.find(
      (f) => f.family_key === q.familyKey && f.is_current_family,
    ),
    word = p.words.find((w) => w.id === f.canonical_base_word_id),
    sets = p.sets.find((s) => s.canonical_word_id === word.id);
  let reason = held[q.base];
  if (sets) {
    entries.push({
      word: q.base,
      familyKey: q.familyKey,
      action: "modern_review",
      reason:
        reason ??
        "Existing reviewed meanings and parallel records will be checked together.",
    });
    continue;
  }
  if (reason) {
    entries.push({
      word: q.base,
      familyKey: q.familyKey,
      action: "hold",
      reason,
    });
    continue;
  }
  try {
    const meta = p.legacyMetadata.filter(
        (r) =>
          r.canonical_word_id === word.id &&
          r.row_status === "active" &&
          r.review_status === "approved_for_first_exposure",
      ),
      morph = p.legacyMorphology.filter(
        (r) =>
          r.canonical_word_id === word.id &&
          r.row_status === "active" &&
          r.review_status === "approved_for_first_exposure" &&
          r.analysis_status === "approved",
      ),
      sentence = p.sentences.find(
        (r) =>
          r.canonical_word_id === word.id &&
          r.row_status === "active" &&
          r.review_status === "approved_for_first_exposure",
      ),
      definition = p.definitions.find((r) => r.canonical_word_id === word.id);
    a.equal(
      meta.length,
      1,
      "A single approved pronunciation record is required",
    );
    a.equal(morph.length, 1, "A single approved morphology record is required");
    a(sentence && definition, "Existing approved example/definition missing");
    a.equal(
      norm(definition.definition),
      norm(f.base_meaning),
      "The current family and Dictionary meanings differ",
    );
    a.equal(
      p.siblings.filter(
        (x) =>
          x.canonical_base_word_id === word.id &&
          x.is_current_family &&
          x.base_kind === "free_base" &&
          x.review_status === "approved",
      ).length,
      1,
      "Parallel families require a joint review",
    );
    const raw = morph[0].morphology_parts;
    a(
      Array.isArray(raw) && raw.length === 1,
      "Internal morphology needs its existing component-specific review",
    );
    const r = raw[0],
      kind = r.kind ?? r.type,
      source = r.sourceText ?? r.text,
      surface = r.surfaceText ?? source;
    a.equal(kind, "base", "Preserve the existing root/component role");
    a.equal(
      source,
      word.display_word,
      "The approved teaching base differs from the whole word",
    );
    a.equal(
      surface,
      word.display_word,
      "The approved surface differs from the word",
    );
    let partOfSpeech = pos[q.base] ?? f.base_part_of_speech;
    if (/^to\s/i.test(definition.definition)) partOfSpeech = "verb";
    if (
      ![
        "noun",
        "verb",
        "adjective",
        "adverb",
        "pronoun",
        "preposition",
        "conjunction",
        "determiner",
        "interjection",
      ].includes(partOfSpeech)
    )
      throw Error("The precise existing word class needs review");
    const senseId = "legacy-sense:" + word.id,
      pronunciationId = "legacy-pronunciation:" + word.id,
      set = {
        senses: [
          {
            id: senseId,
            definition: definition.definition,
            partOfSpeech,
            pronunciationId,
            dictationSentence: sentence.dictation_sentence,
            dictationTargetTokenIndex: sentence.dictation_target_token_index,
          },
        ],
        pronunciations: [
          {
            id: pronunciationId,
            ipa: meta[0].phoneme_hint ?? "",
            spokenSyllableCount: Number(meta[0].syllables),
            stressPattern: meta[0].stress_pattern ?? "",
          },
        ],
      };
    a.deepEqual(
      senseSetErrors(set),
      [],
      "Existing sense/pronunciation/example validation failed",
    );
    const parts = [
      {
        id: r.id ?? "part_1",
        kind: "base",
        sourceText: source,
        surfaceText: surface,
        gloss: r.gloss || definition.definition,
        displayRange: r.displayRange ?? {
          start: 0,
          end: word.display_word.length,
        },
      },
    ];
    a.equal(
      auditCanonicalMorphology({
        parts,
        joins: [],
        displayWord: word.display_word,
        linkedToFamily: true,
      }).status,
      "canonical",
      "Approved parts do not reproduce the spelling",
    );
    a.equal(
      (morph[0].morphology_joins ?? []).length,
      0,
      "Existing join must remain reviewed",
    );
    a.equal(
      (morph[0].morphology_transformations ?? []).length,
      0,
      "Existing transformation must remain reviewed",
    );
    const analyses = [
      {
        senseId,
        parts,
        joins: [],
        transformations: [],
        wordSum: generatedWordSum(parts, word.display_word),
        familyKey: f.family_key,
        componentPartId: parts[0].id,
        relationshipKind: "free_base",
        requestedSkillKeys: [],
      },
    ];
    entries.push({
      word: q.base,
      familyKey: f.family_key,
      wordId: word.id,
      revision: f.revision,
      action: "fresh_review_existing_facts",
      coreMeaning: f.base_meaning,
      senseId,
      senseSet: set,
      analyses,
      sourceIds: {
        metadata: meta[0].id,
        morphology: morph[0].id,
        definition: definition.id,
        example: sentence.id,
      },
      legacyReviewerMissing: !meta[0].reviewed_by,
      legacyPartFormat: r.type && !r.kind ? "text/type" : "canonical",
      requestId: randomUUID(),
      coreRequestId: randomUUID(),
      sourceFingerprint: createHash("sha256")
        .update(JSON.stringify([word, f, meta, morph, definition, sentence]))
        .digest("hex"),
    });
  } catch (e) {
    entries.push({
      word: q.base,
      familyKey: q.familyKey,
      action: "hold",
      reason: e.message,
    });
  }
}
fs.writeFileSync(
  D + "reviewed-plan.private.json",
  JSON.stringify(
    {
      source:
        "Read-only Production facts; current owner-authorised autonomous review; no historical reviewer invented",
      at: new Date().toISOString(),
      entries,
    },
    null,
    2,
  ),
  { mode: 0o600 },
);
const counts = {};
for (const e of entries) counts[e.action] = (counts[e.action] ?? 0) + 1;
console.log(counts);
for (const e of entries.filter(
  (e) => e.action === "fresh_review_existing_facts",
))
  console.log(
    e.word +
      " | " +
      e.senseSet.senses[0].partOfSpeech +
      " | " +
      e.coreMeaning +
      " | " +
      e.senseSet.senses[0].dictationSentence,
  );
