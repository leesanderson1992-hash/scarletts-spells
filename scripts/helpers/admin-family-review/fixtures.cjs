const { randomUUID, createHash } = require("crypto"),
  a = require("assert/strict");
async function seed(q, actor) {
  const apply = (
      await q(
        "select * from canonical_teaching_dictionary_words where normalised_word='apply' and row_status='active' and dialect_code='en-GB'",
      )
    )[0],
    raw = (
      await q(
        "select * from canonical_teaching_dictionary_lexical_base_families where family_key='apply_verb_base_family' order by revision desc limit 1",
      )
    )[0],
    keys = [
      "apply_verb_y_ed_base_apply_verb_2_base_family",
      "testcream_noun_base_family",
    ];
  for (const key of keys.slice(0, 1)) {
    a.equal(
      (
        await q(
          "select family_key from canonical_teaching_dictionary_lexical_base_families where family_key=$1",
          [key],
        )
      ).length,
      0,
    );
    const r = {
      ...raw,
      family_key: key,
      revision: 1,
      canonical_base_sense_id: "y-ed-base:apply:verb:2",
      base_meaning: "To ask for something formally.",
      review_status: "draft",
      reviewed_by: actor,
      source_reference:
        "Owner-authorised staging-only family-control QA fixture",
      created_at: new Date().toISOString(),
      reviewed_at: new Date().toISOString(),
    };
    await q(
      "insert into canonical_teaching_dictionary_lexical_base_families select * from jsonb_populate_record(null::canonical_teaching_dictionary_lexical_base_families,$1)",
      [JSON.stringify(r)],
    );
    await q(
      "update canonical_teaching_dictionary_lexical_base_families set review_status='approved' where family_key=$1",
      [key],
    );
  }
  const template = JSON.parse(
      JSON.stringify(
        (
          await q(
            "select * from canonical_teaching_dictionary_words where normalised_word='ice cream' and row_status='active' and dialect_code='en-GB'",
          )
        )[0],
      ),
    ),
    id = randomUUID();
  a.equal(
    (
      await q(
        "select id from canonical_teaching_dictionary_words where normalised_word='testcream' and row_status='active'",
      )
    ).length,
    0,
  );
  const word = {
    ...template,
    id,
    display_word: "testcream",
    normalised_word: "testcream",
    word_key: id,
    source_sheet: "Staging-only admin family controls QA",
    source_use_note: "Synthetic testing compound; never a lesson target",
    source_row_hash: createHash("sha256").update(id).digest("hex"),
  };
  await q(
    "insert into canonical_teaching_dictionary_words select * from jsonb_populate_record(null::canonical_teaching_dictionary_words,$1)",
    [JSON.stringify(word)],
  );
  const set = {
      senses: [
        {
          id: "qa-review",
          definition:
            "A synthetic test compound used only to verify family controls.",
          partOfSpeech: "noun",
          pronunciationId: "qa-pronunciation",
          dictationSentence: "The label testcream is used only in staging.",
          dictationTargetTokenIndex: 2,
        },
      ],
      pronunciations: [
        {
          id: "qa-pronunciation",
          ipa: "/ˈtɛst.kriːm/",
          stressPattern: "primary-unstressed",
          spokenSyllableCount: 2,
        },
      ],
    },
    parts = [
      {
        id: "component-1",
        kind: "base",
        sourceText: "test",
        surfaceText: "test",
        gloss: "A labelled testing component.",
        displayRange: { start: 0, end: 4 },
      },
      {
        id: "component-2",
        kind: "base",
        sourceText: "cream",
        surfaceText: "cream",
        gloss: "A smooth substance.",
        displayRange: { start: 4, end: 9 },
      },
    ],
    analysis = {
      senseId: "qa-review",
      parts,
      joins: [
        {
          afterPartId: "component-1",
          beforePartId: "component-2",
          joinType: "none",
        },
      ],
      transformations: [],
      wordSum: "test + cream → testcream",
      requestedSkillKeys: [],
    };
  await q(
    "select review_teaching_dictionary_multi_sense_csv($1,$2,$3,$4,$5,$6,$7)",
    [
      randomUUID(),
      id,
      null,
      JSON.stringify(set),
      JSON.stringify([analysis]),
      actor,
      "Owner-authorised synthetic staging fixture; no word-skill assignment",
    ],
  );
  const unused = {
    ...raw,
    family_key: keys[1],
    revision: 1,
    base_lemma: "testcream",
    base_part_of_speech: "noun",
    canonical_base_word_id: id,
    canonical_base_sense_id: null,
    base_meaning: set.senses[0].definition,
    review_status: "draft",
    reviewed_by: actor,
    source_reference:
      "Owner-authorised unused QA family; no teaching or learner use",
    created_at: new Date().toISOString(),
    reviewed_at: new Date().toISOString(),
  };
  await q(
    "insert into canonical_teaching_dictionary_lexical_base_families select * from jsonb_populate_record(null::canonical_teaching_dictionary_lexical_base_families,$1)",
    [JSON.stringify(unused)],
  );
  await q(
    "update canonical_teaching_dictionary_lexical_base_families set review_status='approved' where family_key=$1",
    [keys[1]],
  );
  const morph = (
    await q(
      "select * from teaching_dictionary_current_sense_morphology where canonical_word_id=$1 and sense_id='qa-review'",
      [id],
    )
  )[0];
  // Model a labelled pre-consolidation duplicate with two independently pinned links.
  const sources = await q(
    "select * from teaching_dictionary_sense_family_membership_events where id in(select id from teaching_dictionary_current_sense_family_memberships where family_key='apply_verb_base_family') order by reviewed_at limit 2",
  );
  a(sources.length > 0);
  for (const e of sources)
    await q(
      "insert into teaching_dictionary_sense_family_membership_events(request_id,canonical_word_id,sense_id,sense_morphology_id,family_key,family_revision,component_part_id,base_meaning,relationship_kind,action,reviewed_by,source_reference) values($1,$2,$3,$4,$5,1,$6,$7,$8,'approve',$9,$10)",
      [
        randomUUID(),
        e.canonical_word_id,
        e.sense_id,
        e.sense_morphology_id,
        keys[0],
        e.component_part_id,
        "To ask for something formally.",
        e.relationship_kind,
        actor,
        "Staging-only synthetic legacy duplicate approval fixture; current approved facts pinned",
      ],
    );
  return {
    mergeKey: keys[0],
    retireKey: keys[1],
    canonicalKey: "apply_verb_base_family",
    baseWordId: apply.id,
    wordId: id,
    word: "testcream",
    senseId: "qa-review",
    morphologyId: morph.id,
    partId: "component-2",
  };
}
module.exports = { seed };
