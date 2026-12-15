/** Read-only snapshots and explicit owner approvals -> native workbook; generation grants no new approval. */
import fs from "node:fs";
import { buildReviewWorkbook } from "../lib/teaching-dictionary-manager/review-workbook";
import type { MultiSenseCsvBundle } from "../lib/teaching-dictionary-manager/multi-sense-csv";
import {
  COMPARATIVE_ELIGIBILITY,
  type ComparativeWorkbookFacts,
} from "../lib/teaching-dictionary-manager/comparative-workbook";
import type { SuffixWorkbookFacts } from "../lib/teaching-dictionary-manager/able-ible-workbook";
import type { CanonicalPart } from "../lib/teaching-dictionary-manager/canonical-morphology";
const directory = process.argv[2];
if (!directory)
  throw new Error("Supply the private read-only roster snapshot directory.");
const rows = JSON.parse(
  fs.readFileSync(`${directory}/current-roster-facts.json`, "utf8"),
);
const legacy = JSON.parse(
  fs.readFileSync(`${directory}/legacy-roster-parts.json`, "utf8"),
);
const approvedExisting = JSON.parse(
  fs.readFileSync(`${directory}/approved-existing-lesson-choices.json`, "utf8"),
) as {
  base: string;
  lexical_verification: {
    adjective: boolean;
    gradable: boolean;
    acceptsErEst: boolean;
    childSuitable: boolean;
  };
  paired_sentence: { segments: string[]; targets: { word: string }[] };
}[];
const approvalPath = `${directory}/owner-approved-missing-entries.json`;
const ownerApproved = fs.existsSync(approvalPath)
  ? (JSON.parse(fs.readFileSync(approvalPath, "utf8")) as {
      words: {
        word: string;
        definition: string;
        ipa: string;
        divisions: string;
        syllables: number;
        stress: string;
        sentence: string;
        target: number;
      }[];
    })
  : undefined;
const baseApprovalPath = `${directory}/owner-approved-existing-bases.json`;
const approvedBases = fs.existsSync(baseApprovalPath)
  ? (
      JSON.parse(fs.readFileSync(baseApprovalPath, "utf8")) as {
        proposals: {
          word: string;
          proposedDefinition: string;
          ipa: string;
          spokenDivisions: string;
          syllables: number;
          stress: string;
          hasSchwa: boolean;
          dictationSentence: string;
          targetTokenIndex: number;
        }[];
      }
    ).proposals
  : [];
const approvedBaseSenseIds = new Map(
  approvedBases.map((approval) => {
    const source = rows.find(
      (row: { word: string }) => row.word === approval.word,
    );
    const adjectives =
      source.sense_set?.senses.filter(
        (sense: { partOfSpeech: string }) => sense.partOfSpeech === "adjective",
      ) ?? [];
    return [
      approval.word,
      adjectives.length === 1
        ? (adjectives[0].id as string)
        : `owner-selected:${approval.word}`,
    ];
  }),
);
const degreeApprovalPath = `${directory}/owner-approved-existing-degree-entries.json`;
const approvedDegrees = fs.existsSync(degreeApprovalPath)
  ? (
      JSON.parse(fs.readFileSync(degreeApprovalPath, "utf8")) as {
        proposals: {
          word: string;
          proposedDefinition: string;
          ipa: string;
          spokenDivisions: string;
          syllables: number;
          stress: string;
          hasSchwa: boolean;
          dictationSentence: string;
          targetTokenIndex: number;
        }[];
      }
    ).proposals
  : [];
const separateDegreeSenses = new Set([
  "faster",
  "fastest",
  "longer",
  "smaller",
  "smallest",
  "richer",
  "slower",
]);
const approvedDegreeSenseIds = new Map(
  approvedDegrees.map((approval) => {
    const source = rows.find(
      (row: { word: string }) => row.word === approval.word,
    );
    const adjectives =
      source.sense_set?.senses.filter(
        (sense: { partOfSpeech: string }) => sense.partOfSpeech === "adjective",
      ) ?? [];
    return [
      approval.word,
      !separateDegreeSenses.has(approval.word) && adjectives.length === 1
        ? (adjectives[0].id as string)
        : `owner-selected:${approval.word}`,
    ];
  }),
);
const bandEvidencePath = `${directory}/source-derived-new-entry-bands.json`;
const sourceBands = fs.existsSync(bandEvidencePath)
  ? (
      JSON.parse(fs.readFileSync(bandEvidencePath, "utf8")) as {
        words: {
          word: string;
          frequencyBand: string;
          complexityBand: string;
          zipf: number;
          structuralScore: number;
          complexityLevel: number;
        }[];
      }
    ).words
  : [];
const familyCataloguePath = `${directory}/current-family-candidates.json`;
const familyCatalogue = fs.existsSync(familyCataloguePath)
  ? (JSON.parse(fs.readFileSync(familyCataloguePath, "utf8")) as {
      family_key: string;
      base_lemma: string;
      base_meaning: string;
      base_part_of_speech: string;
      review_status: string;
    }[])
  : undefined;
const lessonProposalPath = fs.existsSync(
  `${directory}/owner-approved-family-lesson-decisions.json`,
)
  ? `${directory}/owner-approved-family-lesson-decisions.json`
  : `${directory}/remaining-family-lesson-proposals.json`;
const lessonProposals = fs.existsSync(lessonProposalPath)
  ? (JSON.parse(fs.readFileSync(lessonProposalPath, "utf8")) as {
      newLessonContexts: { base: string; sentence: string }[];
      status?: string;
      families?: { base: string; currentFamilyKey: string | null }[];
    })
  : undefined;
const reversedContextPath = `${directory}/paired-context-order-adaptations.json`;
const reversedContexts = fs.existsSync(reversedContextPath)
  ? (
      JSON.parse(fs.readFileSync(reversedContextPath, "utf8")) as {
        contexts: { base: string; estFirst: string }[];
      }
    ).contexts
  : [];
const pairedApprovalPath = `${directory}/owner-approved-paired-contexts.json`;
const approvedPairedContexts = fs.existsSync(pairedApprovalPath)
  ? (
      JSON.parse(fs.readFileSync(pairedApprovalPath, "utf8")) as {
        contexts: { base: string; erFirst: string; estFirst: string }[];
      }
    ).contexts
  : [];
const skill = "D4_INF_COMPARATIVE_SUPERLATIVE_REGULAR";
const bundles: MultiSenseCsvBundle[] = [],
  notes = new Map<string, string>(),
  families = new Map<string, string[]>(),
  comparison = new Map<string, ComparativeWorkbookFacts>(),
  bands = new Map<string, SuffixWorkbookFacts>(),
  divisions = new Map<string, string>(),
  requestedSenses = new Map<string, string>();
const nouns: Record<string, string> = {
  fast: "runner",
  tall: "tree",
  small: "button",
  long: "ribbon",
  old: "toy",
  cold: "drink",
  quick: "rabbit",
  loud: "sound",
  low: "shelf",
  rich: "sauce",
  slow: "train",
  calm: "dog",
  hard: "puzzle",
  smart: "robot",
  strong: "rope",
  clever: "robot",
};
const ownerMeanings: Record<string, [string, string, string]> = {
  rich: [
    "Having a lot of money.",
    "Having more money than someone else.",
    "Having the most money in a group.",
  ],
  hard: [
    "Difficult to do or understand.",
    "More difficult to do or understand.",
    "The most difficult to do or understand.",
  ],
  smart: [
    "Clever: good at thinking and learning.",
    "More clever: better at thinking and learning than someone else.",
    "The most clever: the best at thinking and learning in a group.",
  ],
  strong: [
    "Having plenty of physical power.",
    "Having more physical power than someone else.",
    "Having the most physical power in a group.",
  ],
};
for (const row of rows) {
  const word = row.word as string,
    base = row.base as string,
    baseRow = rows.find((r: typeof row) => r.word === base),
    baseMeaning =
      approvedBases.find((approval) => approval.word === base)
        ?.proposedDefinition ??
      ownerApproved?.words.find((w) => w.word === base)?.definition ??
      ownerMeanings[base]?.[0] ??
      baseRow.sense_set?.senses?.find(
        (s: { partOfSpeech: string }) => s.partOfSpeech === "adjective",
      )?.definition ??
      baseRow.legacy_definition ??
      "";
  const degree = word === base ? 0 : word.endsWith("est") ? 2 : 1,
    key = row.id || word;
  const old = legacy.find((p: typeof row) => p.word === word);
  const draftMeaning = degree
    ? `The ${degree === 1 ? "comparative" : "superlative"} form of “${base}”${baseMeaning ? ` (${baseMeaning})` : ""}.`
    : "";
  const sentence =
    degree === 0
      ? `The ${base} ${nouns[base]} is here.`
      : degree === 1
        ? `The blue ${nouns[base]} is ${word} than the red one.`
        : `The blue ${nouns[base]} is the ${word} of the three.`;
  const set = row.sense_set
    ? structuredClone(row.sense_set)
    : {
        senses: [
          {
            id: `review:${word}`,
            definition: row.legacy_definition ?? draftMeaning,
            partOfSpeech: "adjective",
            pronunciationId: `review-pronunciation:${word}`,
            dictationSentence: row.dictation?.sentence ?? sentence,
            dictationTargetTokenIndex:
              row.dictation?.target ??
              (degree === 0 ? 1 : degree === 1 ? 4 : 5),
          },
        ],
        pronunciations: [
          {
            id: `review-pronunciation:${word}`,
            ipa: row.metadata?.ipa ?? "",
            spokenSyllableCount: Number(row.metadata?.count) || null,
            stressPattern: row.metadata?.stress ?? "",
          },
        ],
      };
  if (ownerMeanings[base]) {
    const phrase = base === "hard" ? "This puzzle is" : "Sam is";
    const proposedSentence =
      degree === 2
        ? `${phrase} the ${word} of the three.`
        : degree === 1
          ? `${phrase} ${word} than ${base === "hard" ? "the other one" : "Alex"}.`
          : `${phrase} ${word}.`;
    const target =
      base === "hard" ? (degree === 2 ? 4 : 3) : degree === 2 ? 3 : 2;
    const proposed = {
      id: row.id ? `owner-selected:${word}` : set.senses[0].id,
      definition: ownerMeanings[base][degree],
      partOfSpeech: "adjective",
      pronunciationId: set.pronunciations[0].id,
      dictationSentence: proposedSentence,
      dictationTargetTokenIndex: target,
    };
    if (row.id) set.senses.push(proposed);
    else set.senses[0] = proposed;
  }
  const approvedWord = ownerApproved?.words.find((w) => w.word === word);
  const sourceBand = sourceBands.find((value) => value.word === word);
  if (approvedWord) {
    if (row.id)
      throw new Error(
        `Approval is for a new entry; refresh the snapshot for ${word}.`,
      );
    Object.assign(set.senses[0], {
      definition: approvedWord.definition,
      dictationSentence: approvedWord.sentence,
      dictationTargetTokenIndex: approvedWord.target,
    });
    Object.assign(set.pronunciations[0], {
      ipa: approvedWord.ipa,
      spokenSyllableCount: approvedWord.syllables,
      stressPattern: approvedWord.stress,
    });
  }
  const approvedBase = approvedBases.find((approval) => approval.word === word);
  const approvedBaseSenseId = approvedBaseSenseIds.get(word);
  if (approvedBase) {
    // Overview copies have no approved modern sense identity. Keep their original
    // values in the audit snapshots, rather than silently approving an extra
    // broad meaning/pronunciation when the selected new sense is uploaded.
    if (!row.sense_set) {
      set.senses = [];
      set.pronunciations = [];
    }
    let selected = set.senses.find(
      (sense: { id: string }) => sense.id === approvedBaseSenseId,
    );
    if (!selected) {
      selected = {
        id: approvedBaseSenseId,
        pronunciationId: `owner-pronunciation:${word}`,
      };
      set.senses.push(selected);
    }
    Object.assign(selected, {
      definition: approvedBase.proposedDefinition,
      partOfSpeech: "adjective",
      dictationSentence: approvedBase.dictationSentence,
      dictationTargetTokenIndex: approvedBase.targetTokenIndex,
    });
    let pronunciation = set.pronunciations.find(
      (value: { id: string }) => value.id === selected.pronunciationId,
    );
    if (!pronunciation) {
      pronunciation = { id: selected.pronunciationId };
      set.pronunciations.push(pronunciation);
    }
    Object.assign(pronunciation, {
      ipa: approvedBase.ipa,
      spokenSyllableCount: approvedBase.syllables,
      stressPattern: approvedBase.stress,
    });
  }
  const approvedDegree = approvedDegrees.find(
    (approval) => approval.word === word,
  );
  const approvedDegreeSenseId = approvedDegreeSenseIds.get(word);
  if (approvedDegree) {
    if (!row.sense_set) {
      set.senses = [];
      set.pronunciations = [];
    }
    let selected = set.senses.find(
      (sense: { id: string }) => sense.id === approvedDegreeSenseId,
    );
    if (!selected) {
      selected = {
        id: approvedDegreeSenseId,
        pronunciationId: `owner-pronunciation:${word}`,
      };
      set.senses.push(selected);
    }
    if (
      !row.sense_set?.senses.some(
        (sense: { id: string }) => sense.id === approvedDegreeSenseId,
      )
    )
      selected.pronunciationId = `owner-pronunciation:${word}`;
    Object.assign(selected, {
      definition: approvedDegree.proposedDefinition,
      partOfSpeech: "adjective",
      dictationSentence: approvedDegree.dictationSentence,
      dictationTargetTokenIndex: approvedDegree.targetTokenIndex,
    });
    let pronunciation = set.pronunciations.find(
      (value: { id: string }) => value.id === selected.pronunciationId,
    );
    if (!pronunciation) {
      pronunciation = { id: selected.pronunciationId };
      set.pronunciations.push(pronunciation);
    }
    Object.assign(pronunciation, {
      ipa: approvedDegree.ipa,
      spokenSyllableCount: approvedDegree.syllables,
      stressPattern: approvedDegree.stress,
    });
  }
  const selectedSenseId =
    approvedBaseSenseId ??
    approvedDegreeSenseId ??
    (approvedWord ? (set.senses[0].id as string) : undefined);
  if (selectedSenseId) requestedSenses.set(key, selectedSenseId);
  const analyses = set.senses.map((sense: { id: string }) => {
    const current = row.analyses?.find(
        (a: { senseId: string }) => a.senseId === sense.id,
      ),
      link = row.families?.find(
        (a: { senseId: string }) => a.senseId === sense.id,
      );
    const approvedBaseAnalysis =
      approvedBase && sense.id === approvedBaseSenseId;
    const approvedDegreeAnalysis =
      approvedDegree && sense.id === approvedDegreeSenseId;
    let parts = current?.parts ??
      (sense.id.startsWith("owner-selected:") ? undefined : old?.parts) ?? [
        {
          id: "base",
          kind: "base",
          sourceText: base,
          surfaceText: base,
          gloss: baseMeaning,
        },
        ...(degree
          ? [
              {
                id: "suffix",
                kind: "suffix",
                sourceText: degree === 1 ? "er" : "est",
                surfaceText: degree === 1 ? "er" : "est",
                gloss:
                  degree === 1
                    ? "more of the quality"
                    : "the most of the quality",
              },
            ]
          : []),
      ];
    if (approvedBaseAnalysis)
      parts = current?.parts.map((part: CanonicalPart) => ({
        ...part,
        gloss: approvedBase.proposedDefinition,
      })) ?? [
        {
          id: "base",
          kind: "base",
          sourceText: word,
          surfaceText: word,
          gloss: approvedBase.proposedDefinition,
          displayRange: { start: 0, end: word.length },
        },
      ];
    if (approvedDegreeAnalysis)
      parts = (
        current?.parts ?? [
          {
            id: "base",
            kind: "base",
            sourceText: base,
            surfaceText: base,
            gloss: baseMeaning,
            displayRange: { start: 0, end: base.length },
          },
          {
            id: "suffix",
            kind: "suffix",
            sourceText: degree === 1 ? "er" : "est",
            surfaceText: degree === 1 ? "er" : "est",
            gloss:
              degree === 1 ? "more of the quality" : "the most of the quality",
            displayRange: { start: base.length, end: word.length },
          },
        ]
      ).map((part: CanonicalPart) => ({
        ...part,
        gloss:
          part.kind === "base"
            ? baseMeaning
            : part.kind === "suffix"
              ? degree === 1
                ? "more of the quality"
                : "the most of the quality"
              : part.gloss,
      }));
    let start = 0;
    parts = parts.map((part: CanonicalPart, i: number) => {
      const legacyPart = part as CanonicalPart & {
        text?: string;
        type?: string;
      };
      const surface = part.surfaceText ?? legacyPart.text ?? "";
      const normalized = {
        ...part,
        kind: part.kind ?? legacyPart.type,
        sourceText: part.sourceText ?? legacyPart.text ?? "",
        surfaceText: surface,
        id: part.id || `part_${i + 1}`,
        gloss: part.gloss ?? "",
        displayRange: part.displayRange ?? {
          start,
          end: start + surface.length,
        },
      };
      start += surface.length;
      return normalized;
    });
    const joins =
      current?.joins ??
      (sense.id.startsWith("owner-selected:") ? undefined : old?.joins) ??
      parts.slice(1).map((part: CanonicalPart, i: number) => ({
        afterPartId: parts[i].id,
        beforePartId: part.id,
        joinType: "none",
      }));
    const chosenLessonSense =
      approvedBaseAnalysis ||
      approvedDegreeAnalysis ||
      Boolean(approvedWord) ||
      sense.id.startsWith("owner-selected:") ||
      (!ownerMeanings[base] &&
        set.senses.length === 1 &&
        set.senses[0].partOfSpeech === "adjective");
    const approvedFamilyPlan = lessonProposals?.status?.startsWith(
      "owner approved",
    )
      ? lessonProposals.families?.find((f) => f.base === base)
      : undefined;
    return {
      senseId: sense.id,
      parts,
      joins,
      transformations: current?.transformations ?? old?.transformations ?? [],
      wordSum: approvedDegreeAnalysis
        ? `${base} + ${degree === 1 ? "er" : "est"} → ${word}`
        : (current?.wordSum ??
          old?.word_sum ??
          `${parts.map((p: CanonicalPart) => p.sourceText).join(" + ")} → ${word}`),
      familyKey:
        chosenLessonSense && approvedFamilyPlan
          ? (approvedFamilyPlan.currentFamilyKey ?? "")
          : approvedBaseAnalysis && word === "slow"
            ? ""
            : (link?.familyKey ?? ""),
      componentPartId: link?.componentPartId ?? parts[0].id,
      relationshipKind:
        chosenLessonSense && approvedFamilyPlan
          ? degree
            ? "regular_inflection"
            : "free_base"
          : (link?.relationshipKind ??
            (degree ? "regular_inflection" : "free_base")),
      requestedSkillKeys: [],
    };
  });
  bundles.push({
    wordId: row.id ?? "",
    displayWord: word,
    sourceSenseReviewedAt: row.reviewed_at ?? "",
    senseSet: set,
    analyses,
  });
  notes.set(
    key,
    `${row.id ? "Existing Dictionary entry: approved values retained; review missing modern facts and lesson decisions." : "NEW ENTRY PROPOSAL: spelling approved for this roster; meaning, pronunciation and all facts require review."} ${!row.sense_set ? "Older facts and proposed missing fields are prefilled for review. " : ""}No approval is granted by this workbook. ${ownerMeanings[base] ? "OWNER MEANING DECISION 15 Dec: " + ownerMeanings[base][0] + " The owner-selected meaning row is proposed separately; preserve existing approved meaning rows. " : ""}Choose the adjective meaning used consistently in all three forms.`,
  );
  const approvedLesson = approvedExisting.find((f) => f.base === base);
  const approvedPair = approvedPairedContexts.find(
    (context) => context.base === base,
  );
  const approvedEligibility =
    (lessonProposals?.status?.startsWith("owner approved") &&
      lessonProposals.newLessonContexts.some(
        (context) => context.base === base,
      )) ||
    (approvedLesson &&
      Object.values(approvedLesson.lexical_verification).filter(
        (v) => v === true,
      ).length >= 4 &&
      approvedLesson.lexical_verification.adjective &&
      approvedLesson.lexical_verification.gradable &&
      approvedLesson.lexical_verification.acceptsErEst &&
      approvedLesson.lexical_verification.childSuitable);
  comparison.set(key, {
    comparison_base: base,
    comparison_base_sense:
      approvedBaseSenseIds.get(base) ??
      (ownerMeanings[base]
        ? baseRow.id
          ? `owner-selected:${base}`
          : `review:${base}`
        : baseRow.sense_set?.senses?.length === 1
          ? baseRow.sense_set.senses[0].id
          : ""),
    comparison_eligibility:
      COMPARATIVE_ELIGIBILITY[approvedEligibility ? 1 : 0],
    comparison_paired_sentence_est_first:
      approvedPair?.estFirst ??
      reversedContexts.find((c) => c.base === base)?.estFirst ??
      "",
    comparison_paired_sentence:
      approvedPair?.erFirst ??
      lessonProposals?.newLessonContexts.find(
        (context) => context.base === base,
      )?.sentence ??
      (ownerMeanings[base]
        ? base === "hard"
          ? `This puzzle is ${base}er than that one, but the last puzzle is the ${base}est of the three.`
          : `Alex is ${base}er than Sam, but Jo is the ${base}est of the three.`
        : approvedLesson
          ? approvedLesson.paired_sentence.segments
              .map(
                (segment, i) =>
                  segment +
                  (approvedLesson.paired_sentence.targets[i]?.word ?? ""),
              )
              .join("")
          : `The blue ${nouns[base]} is ${base}er than the red one, but the yellow one is the ${base}est of the three.`),
  });
  bands.set(key, {
    age_band: ownerApproved ? "early_primary" : (row.age_band ?? ""),
    frequency_band: row.frequency_band ?? sourceBand?.frequencyBand ?? "",
    complexity_band: row.complexity_band ?? sourceBand?.complexityBand ?? "",
    has_schwa: approvedDegree
      ? approvedDegree.hasSchwa
        ? "Yes"
        : "No"
      : approvedBase
        ? approvedBase.hasSchwa
          ? "Yes"
          : "No"
        : approvedWord
          ? /ə(?!ʊ)/u.test(approvedWord.ipa)
            ? "Yes"
            : "No"
          : row.metadata?.schwa === true
            ? "Yes"
            : row.metadata?.schwa === false
              ? "No"
              : "",
  });
  if (approvedDegree) divisions.set(key, approvedDegree.spokenDivisions);
  else if (approvedBase) divisions.set(key, approvedBase.spokenDivisions);
  else if (approvedWord) divisions.set(key, approvedWord.divisions);
  else if (row.metadata?.divisions) divisions.set(key, row.metadata.divisions);
  if (approvedWord)
    notes.set(
      key,
      `OWNER APPROVED 15 December: definition, sentence, British IPA with stress, spoken divisions and regular parts. Preserve this approval; resolve remaining bands/family/lesson dependencies before Publish.`,
    );
  if (approvedBase)
    notes.set(
      key,
      `OWNER APPROVED: selected adjective meaning, sentence, IPA/stress, spoken divisions, complete-base parts and age. Selected meaning ID: ${approvedBaseSenseId}. Preserve unrelated meaning rows and existing approvals. ${word === "slow" ? "The adverb family is retained in history; choose/create a separate adjective family for this lesson." : "Reuse the matching approved adjective family; resolve its selected-sense binding and approved meaning revision."}`,
    );
  if (approvedDegree)
    notes.set(
      key,
      `OWNER APPROVED: existing comparison entry definition, adjective sense, sentence, IPA/stress, spoken divisions and regular-inflection analysis. Selected meaning ID: ${approvedDegreeSenseId}. Preserve separate adverb/broader approved meanings and history.`,
    );
  if (ownerApproved)
    notes.set(
      key,
      `${notes.get(key) ?? ""} Owner-approved introduction: ${base === "clever" ? "Year 2 (two-syllable adjective base)" : "Year 1 (one-syllable adjective base)"}; broad Dictionary band early_primary.`,
    );
  if (lessonProposals?.status?.startsWith("owner approved"))
    notes.set(
      key,
      `${notes.get(key) ?? ""} Owner-approved family plan, eligibility and primary paired context; alternate order is an authorised adaptation preserving those relationships. ${["faster", "fastest"].includes(word) ? "Select the adjective sense for this lesson; retain the existing adverb sense separately. " : ""}${row.id && word !== base && !approvedDegree ? "Existing comparative/superlative facts are awaiting the 19-entry review." : ""}`,
    );
  if (approvedPair)
    notes.set(
      key,
      `${notes.get(key) ?? ""} OWNER EXPLICITLY APPROVED BOTH PAIRED SENTENCE OPTIONS, verbatim, in this chat. Reuse both approved contexts; no sentence approval remains outstanding.`,
    );
  if (sourceBand)
    notes.set(
      key,
      `${notes.get(key) ?? ""} SOURCE-DERIVED BANDS: wordfreq 3.1.1 en Zipf ${sourceBand.zipf}; existing >=4 high / >=3 medium / <3 low policy. Complexity uses approved banding_v1.1 score ${sourceBand.structuralScore}, Level ${sourceBand.complexityLevel}, and existing 1=low/2=medium/3=high mapping. No default-medium or base-inheritance guess. Source evidence: source-derived-new-entry-bands.json.`,
    );
  for (const f of row.families ?? [])
    families.set(base, [
      ...(families.get(base) ?? []),
      `${baseMeaning} | ${f.familyKey}`,
    ]);
}
if (familyCatalogue) {
  families.clear();
  const seen = new Set<string>();
  for (const family of familyCatalogue) {
    if (
      family.review_status !== "approved" ||
      family.base_part_of_speech !== "adjective" ||
      seen.has(family.family_key)
    )
      continue;
    seen.add(family.family_key);
    families.set(family.base_lemma, [
      ...(families.get(family.base_lemma) ?? []),
      `${family.base_meaning} | ${family.family_key}`,
    ]);
  }
}
(async () => {
  const bytes = await buildReviewWorkbook({
    skill,
    title: "Regular comparisons — 16 families / 48 forms — review proposals",
    bundles,
    notes,
    families,
    comparativeFacts: comparison,
    suffixFacts: bands,
    dictionaryDivisions: divisions,
    requestedSenses,
  });
  const file = `${directory}/regular-comparisons-16-families-review.xlsx`;
  fs.writeFileSync(file, bytes);
  console.log(
    JSON.stringify({
      file,
      words: bundles.length,
      existing: rows.filter((r: { id: string }) => r.id).length,
      newEntries: rows.filter((r: { id: string }) => !r.id).length,
      approvedByGeneration: false,
    }),
  );
})();
