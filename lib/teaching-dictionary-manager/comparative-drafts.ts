/* eslint-disable @typescript-eslint/no-explicit-any -- validated database row snapshots at the persistence boundary. */
import "server-only";
import { ingReviewEnvironment } from "./ing-staging-scope";
import type { SupabaseClient } from "@supabase/supabase-js";
import { semanticJson } from "@/lib/adle/inflection/semantic-json";
import { canonicalDegreeFamily } from "@/lib/adle/inflection/canonical-family";
import { IRREGULAR_COMPARISON_SKILL, IRREGULAR_GROUPS, irregularGroup } from "@/lib/adle/inflection/irregular";
import { comparativeFamilyLinks, irregularComparisonLinks } from "./comparative-family-links";
import type {
  AdjectiveFamilyV1,
  ComparativeMicroSkill,
} from "@/lib/adle/inflection/contracts";
import { loadReviewedMeaningBundles } from "./multi-sense-export";
import type { MultiSenseCsvBundle } from "./multi-sense-csv";
import {
  emptyMetadata,
  emptyMorphology,
  type WordDraftPayload,
} from "./contracts";
import {
  COMPARATIVE_ELIGIBILITY,
  comparativeForms,
  comparativeWorkbookSource,
  type ComparativeWorkbookFacts,
} from "./comparative-workbook";

export async function comparativePayload(
  db: SupabaseClient,
  bundle: MultiSenseCsvBundle,
  senseId: string,
  cached?: { word: Record<string, any>; metadata: Record<string, any> | null },
): Promise<WordDraftPayload> {
  const sense = bundle.senseSet.senses.find((s) => s.id === senseId),
    analysis = bundle.analyses.find((a) => a.senseId === senseId);
  if (!sense || !analysis)
    throw new Error(
      `${bundle.displayWord}: review the selected meaning and word parts.`,
    );
  const [word, metadata] = cached
    ? [
        { data: cached.word, error: null },
        { data: cached.metadata, error: null },
      ]
    : await Promise.all([
        db
          .from("canonical_teaching_dictionary_words")
          .select("*")
          .eq("id", bundle.wordId)
          .single(),
        db
          .from("canonical_teaching_dictionary_word_metadata")
          .select("*")
          .eq("canonical_word_id", bundle.wordId)
          .eq("row_status", "active")
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);
  if (word.error || metadata.error)
    throw new Error("Could not read the comparison Dictionary facts.");
  const w = word.data,
    m = metadata.data,
    pronunciation = bundle.senseSet.pronunciations.find(
      (p) => p.id === sense.pronunciationId,
    );
  return {
    displayWord: bundle.displayWord,
    senseSet: bundle.senseSet,
    definition: sense.definition,
    dictationSentence: sense.dictationSentence ?? "",
    dictationTargetTokenIndex: sense.dictationTargetTokenIndex ?? 0,
    writtenSyllableBreakdown: m?.written_syllable_breakdown ?? "",
    ageBand: w.age_band ?? "",
    frequencyBand: w.frequency_band ?? "",
    complexityBand: w.complexity_band ?? "",
    metadata: {
      ...emptyMetadata(),
      syllables: String(pronunciation?.spokenSyllableCount ?? ""),
      phoneme_hint: pronunciation?.ipa ?? "",
      stress_pattern: pronunciation?.stressPattern ?? "",
      has_schwa: m?.has_schwa ?? null,
      morphemes: analysis.wordSum,
    },
    canonicalMorphology: {
      ...emptyMorphology(),
      analysisStatus: "approved",
      parts: analysis.parts,
      joins: analysis.joins,
      transformations: analysis.transformations,
      wordSum: analysis.wordSum,
      rawPartOfSpeech: sense.partOfSpeech,
    },
    provenance: {
      sourceCategory: w.source_category,
      sourceName: w.source_name ?? "",
      sourceUrl: w.source_url ?? "",
      sourceLicence: w.source_licence ?? "",
      sourceUseNote: w.source_use_note ?? "",
      confidence: w.confidence,
    },
    skillKeys: [],
    routeContents: [],
  };
}

export async function stageComparativeWorkbookDraft(
  db: SupabaseClient,
  actor: string,
  bundle: MultiSenseCsvBundle,
  skill: ComparativeMicroSkill,
  senseId: string,
  choices: ComparativeWorkbookFacts,
  details?: {
    age_band: string;
    frequency_band: string;
    complexity_band: string;
    has_schwa: string;
  },
) {
  if (skill === IRREGULAR_COMPARISON_SKILL) {
    comparativeForms(choices.comparison_base, skill);
    choices = {...choices, comparison_base:irregularGroup(choices.comparison_base)!.base};
  }
  const payload = await comparativePayload(db, bundle, senseId);
  if (details) {
    payload.ageBand = details.age_band || payload.ageBand;
    payload.frequencyBand = details.frequency_band || payload.frequencyBand;
    payload.complexityBand = details.complexity_band || payload.complexityBand;
    if (details.has_schwa)
      payload.metadata.has_schwa = details.has_schwa === "Yes";
  }
  payload.skillKeys = [skill];
  payload.skillSenseIds = { [skill]: senseId };
  payload.routeContents = [
    {
      routeId: "comparative_superlative_word_lab",
      routeVersion: "v1",
      microSkillKey: skill,
      wordMeaning: payload.definition,
      wordSum: payload.canonicalMorphology.wordSum,
      content: {
        comparison: choices,
        workbookSenseRevision: bundle.sourceSenseReviewedAt,
      },
    },
  ];
  const previous = await db
    .from("teaching_dictionary_manager_drafts")
    .select("id,payload")
    .eq("canonical_word_id", bundle.wordId)
    .eq("source_reference", comparativeWorkbookSource(skill))
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (previous.error)
    throw new Error("Could not read the saved comparison review.");
  const priorChoices = previous.data?.payload.routeContents.find(
    (route: { microSkillKey: string }) => route.microSkillKey === skill,
  )?.content.comparison as ComparativeWorkbookFacts | undefined;
  // An older workbook has no reverse-context column. It must not erase an
  // already reviewed choice for the same meaning and unchanged primary context.
  if (
    choices.comparison_paired_sentence_est_first === undefined &&
    priorChoices?.comparison_paired_sentence_est_first &&
    priorChoices.comparison_base === choices.comparison_base &&
    priorChoices.comparison_paired_sentence ===
      choices.comparison_paired_sentence &&
    previous.data?.payload.skillSenseIds?.[skill] === senseId
  )
    payload.routeContents[0].content.comparison = {
      ...choices,
      comparison_paired_sentence_est_first:
        priorChoices.comparison_paired_sentence_est_first,
    };
  let id =
    previous.data &&
    semanticJson(previous.data.payload) === semanticJson(payload)
      ? previous.data.id
      : null;
  if (!id) {
    const saved = await db
      .from("teaching_dictionary_manager_drafts")
      .insert({
        canonical_word_id: bundle.wordId,
        normalised_word: bundle.displayWord.toLowerCase(),
        dialect_code: "en-GB",
        payload,
        source_kind: "manual",
        source_reference: comparativeWorkbookSource(skill),
        created_by: actor,
      })
      .select("id")
      .single();
    if (saved.error) throw new Error("Could not save the comparison review.");
    id = saved.data.id;
  }
  return id as string;
}

export async function loadComparativeDrafts(
  db: SupabaseClient,
  skill: ComparativeMicroSkill,
) {
  const result = await db
    .from("teaching_dictionary_manager_drafts")
    .select("id,canonical_word_id,payload,created_by")
    .eq("source_reference", comparativeWorkbookSource(skill))
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(500);
  if (result.error)
    throw new Error("Could not read the comparison review queue.");
  const seen = new Set<string>();
  return result.data
    .filter((row) => {
      if (seen.has(row.canonical_word_id)) return false;
      seen.add(row.canonical_word_id);
      return true;
    })
    .map((row) => ({ ...row, payload: row.payload as WordDraftPayload }));
}

export async function canonicalComparativeReview(
  db: SupabaseClient,
  skill: ComparativeMicroSkill,
  legacy: AdjectiveFamilyV1[],
) {
  const drafts = await loadComparativeDrafts(db, skill);
  const hints = new Map(
    legacy.map((f) => [
      f.words[0].word,
      {
        legacy: f,
        choices: {
          comparison_base: f.words[0].word,
          comparison_base_sense: "",
          comparison_eligibility: COMPARATIVE_ELIGIBILITY[skill === IRREGULAR_COMPARISON_SKILL ? 2 : 1],
          comparison_paired_sentence: f.content.pairedSentence.segments
            .map(
              (s, i) => s + (f.content.pairedSentence.targets[i]?.word ?? ""),
            )
            .join(""),
          comparison_paired_sentence_est_first:
            f.content.pairedSentenceVariants
              ?.find((p) => p.targets[0].degree === "superlative")
              ?.segments.map(
                (s, i) =>
                  s +
                  (f.content.pairedSentenceVariants!.find(
                    (p) => p.targets[0].degree === "superlative",
                  )!.targets[i]?.word ?? ""),
              )
              .join("") ?? "",
        } as ComparativeWorkbookFacts,
      },
    ]),
  );
  if (skill === IRREGULAR_COMPARISON_SKILL) for (const group of IRREGULAR_GROUPS) {
    if (!hints.has(group.base)) hints.set(group.base, {legacy: undefined as unknown as AdjectiveFamilyV1, choices: {
      comparison_base: group.base, comparison_base_sense: "", comparison_eligibility: "Review",
      comparison_paired_sentence: "", comparison_paired_sentence_est_first: "",
    }});
  }
  for (const draft of drafts) {
    const choices = draft.payload.routeContents.find(
      (r) => r.microSkillKey === skill,
    )?.content.comparison as ComparativeWorkbookFacts | undefined;
    if (choices?.comparison_base)
      hints.set(skill === IRREGULAR_COMPARISON_SKILL ? irregularGroup(choices.comparison_base)!.base : choices.comparison_base, {
        legacy: hints.get(choices.comparison_base)?.legacy as AdjectiveFamilyV1,
        choices,
      });
  }
  const spellings = [
    ...new Set([...hints.keys()].flatMap((b) => [...comparativeForms(b, skill), ...(skill === IRREGULAR_COMPARISON_SKILL ? irregularGroup(b)!.supporting : [])])),
  ];
  const words = spellings.length
    ? await db
        .from("canonical_teaching_dictionary_words")
        .select("id,display_word,normalised_word")
        .in("normalised_word", spellings)
        .eq("dialect_code", "en-GB")
        .eq("row_status", "active")
    : { data: [], error: null };
  if (words.error)
    throw new Error("Could not read the adjective family forms.");
  const bundles = await loadReviewedMeaningBundles(
    db,
    words.data.map((w) => w.id),
  );
  const bindings = words.data.length
    ? await db
        .from("teaching_dictionary_effective_lesson_sense_bindings")
        .select("canonical_word_id,sense_id")
        .eq("micro_skill_key", skill)
        .eq("environment_key", ingReviewEnvironment()!)
        .in(
          "canonical_word_id",
          words.data.map((w) => w.id),
        )
    : { data: [], error: null };
  if (bindings.error)
    throw new Error("Could not read comparison teaching meanings.");
  const [sharedWords, sharedMetadata] = await Promise.all([
    words.data.length
      ? db
          .from("canonical_teaching_dictionary_words")
          .select("*")
          .in(
            "id",
            words.data.map((w) => w.id),
          )
      : { data: [], error: null },
    words.data.length
      ? db
          .from("canonical_teaching_dictionary_word_metadata")
          .select("*")
          .in(
            "canonical_word_id",
            words.data.map((w) => w.id),
          )
          .eq("row_status", "active")
          .order("created_at", { ascending: false })
      : { data: [], error: null },
  ]);
  if (sharedWords.error || sharedMetadata.error)
    throw new Error("Could not read the comparison shared facts.");
  const rows = [];
  for (const [base, hint] of hints) {
    const forms = comparativeForms(base, skill),
      allForms: string[] = [...forms, ...(skill === IRREGULAR_COMPARISON_SKILL ? irregularGroup(base)!.supporting : [])],
      blockers: string[] = [],
      selected: { id: string; payload: WordDraftPayload; senseId: string }[] =
        [],
      senses: Record<string, string> = {};
    const selectedAnalyses: Parameters<typeof comparativeFamilyLinks>[1] = [];
    const involved = drafts.filter((d) =>
      allForms.includes(d.payload.displayWord.toLowerCase()),
    );
    for (const draft of involved) {
      const decision = draft.payload.routeContents.find(
        (r) => r.microSkillKey === skill,
      )?.content.comparison as ComparativeWorkbookFacts | undefined;
      if (decision && semanticJson(decision) !== semanticJson(hint.choices))
        blockers.push(
          "Use the same base, meaning selection, eligibility and paired sentence across this family.",
        );
    }
    for (const form of allForms) {
      const word = words.data.find((w) => w.normalised_word === form),
        bundle = bundles.find((b) => b.wordId === word?.id),
        draft = involved.find((d) => d.canonical_word_id === word?.id);
      const bound = bindings.data.filter(
        (b) => b.canonical_word_id === word?.id,
      );
      const senseId =
        draft?.payload.skillSenseIds?.[skill] ||
        (form === base ? hint.choices.comparison_base_sense : "") ||
        (bound.length === 1
          ? bound[0].sense_id
          : bundle?.senseSet.senses.length === 1
            ? bundle.senseSet.senses[0].id
            : undefined);
      const analysis = bundle?.analyses.find((a) => a.senseId === senseId);
      if (!word || !bundle || !senseId || !analysis) {
        blockers.push(
          `${form}: ${!word ? "add the missing Dictionary entry" : "choose and review this adjective meaning, pronunciation and parts"}.`,
        );
        continue;
      }
      if (
        draft &&
        draft.payload.routeContents[0]?.content.workbookSenseRevision !==
          bundle.sourceSenseReviewedAt
      )
        blockers.push(
          `${form}: Dictionary facts changed after upload; re-export this review.`,
        );
      selectedAnalyses.push({ word: form, senseId, analysis });
      try {
        selected.push({
          id: word.id,
          payload:
            draft?.payload ??
            (await comparativePayload(db, bundle, senseId, {
              word: sharedWords.data.find((w) => w.id === word.id)!,
              metadata:
                sharedMetadata.data.find(
                  (m) => m.canonical_word_id === word.id,
                ) ?? null,
            })),
          senseId,
        });
        senses[word.id] = senseId;
      } catch (e) {
        blockers.push((e as Error).message);
      }
    }
    let compiled: AdjectiveFamilyV1 | undefined;
    const links = skill === IRREGULAR_COMPARISON_SKILL ? irregularComparisonLinks(base, selectedAnalyses) : comparativeFamilyLinks(base, selectedAnalyses);
    blockers.push(...links.blockers);
    if (!blockers.length)
      try {
        compiled = canonicalDegreeFamily({
          skill,
          base,
          familyKey: links.familyKey!,
          dictionaryFamilyKey: links.dictionaryFamilyKey,
          words: selected,
          choices: hint.choices,
          reviewer:
            involved[0]?.created_by ??
            hint.legacy?.provenance.reviewerRef ??
            "",
          approval:
            involved[0]?.id ?? hint.legacy?.provenance.approvalRef ?? "",
        });
      } catch (e) {
        blockers.push((e as Error).message);
      }
    const family =
      compiled ??
      hint.legacy ??
      ({
        familyKey: `pending:${base}`,
        supportingWords: allForms.slice(3).map(word => ({word, canonicalWordId:words.data.find(w => w.normalised_word === word)?.id ?? `missing:${word}`, degree:word === "further" ? "comparative" : word === "furthest" ? "superlative" : "base"})),
        words: forms.map((word, i) => ({
          word,
          canonicalWordId:
            words.data.find((w) => w.normalised_word === word)?.id ??
            `missing:${word}`,
          degree: ["base", "comparative", "superlative"][i],
        })),
      } as unknown as AdjectiveFamilyV1);
    rows.push({
      family,
      compiled,
      senses,
      blockers: [...new Set(blockers)],
      selected,
      choices: hint.choices,
      draftIds: involved.map((d) => d.id),
    });
  }
  return { rows, bundles, drafts };
}
