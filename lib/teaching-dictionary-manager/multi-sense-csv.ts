import { normaliseStressPattern } from "./stress-pattern";
import { csvRecords, flatMorphology, FLAT_IMPORT_PART_LIMIT, MAX_DICTIONARY_CSV_BYTES } from "./csv";
import { normaliseWord } from "./contracts";
import { targetOccurrences } from "./authoring";
import { senseSetErrors, type DictionarySenseSet } from "./senses";
import { resolveTransformationType, suggestTransformation } from "./transformations";
import type { ReviewedFamilyRelationship } from './family-relationship';

/** One complete reviewed bundle per spelling. Every sense has its own parts and family choice. */
export type MultiSenseCsvBundle = {
  wordId: string;
  displayWord: string;
  sourceSenseReviewedAt: string;
  senseSet: DictionarySenseSet;
  analyses: {
    senseId: string;
    parts: NonNullable<ReturnType<typeof flatMorphology>>["parts"];
    joins: NonNullable<ReturnType<typeof flatMorphology>>["joins"];
    transformations: NonNullable<ReturnType<typeof flatMorphology>>["transformations"];
    wordSum: string;
    familyKey: string;
    componentPartId: string;
    relationshipKind: string;
    /** All reviewed component memberships; familyKey is only the legacy single-family projection. */
    familyLinks?: { familyKey: string; componentPartId: string; relationshipKind: string }[];
    /** Saved facts including grammatical forms; this does not change familyLinks admission. */
    familyRelationships?: ReviewedFamilyRelationship[];
    requestedSkillKeys: string[];
  }[];
};

export const MULTI_SENSE_CSV_COLUMNS = [
  "canonical_word_id", "source_sense_reviewed_at", "display_word", "sense_id",
  "definition", "part_of_speech", "pronunciation_id", "ipa", "spoken_syllable_count",
  "stress_pattern", "dictation_sentence", "dictation_target_token_index",
  ...Array.from({ length: FLAT_IMPORT_PART_LIMIT }, (_, index) => {
    const prefix = `part_${index + 1}_`;
    return [`${prefix}id`, `${prefix}kind`, `${prefix}underlying_form`, `${prefix}visible_letters`, `${prefix}meaning`,
      ...(index ? [`${prefix}join_before`] : []), `${prefix}spelling_change_type`, `${prefix}spelling_change_explanation`];
  }).flat(),
  "family_key", "component_part_id", "relationship_kind", "requested_micro_skills",
] as const;

/** Optional flat component fields; older templates retain their original shape. */
export const COMPONENT_FAMILY_CSV_COLUMNS = Array.from({ length: FLAT_IMPORT_PART_LIMIT }, (_, index) =>
  [`part_${index + 1}_family_key`, `part_${index + 1}_family_relationship`]).flat();

const RELATIONSHIPS = new Set(["free_base", "regular_inflection", "irregular_inflection",
  "derived", "contraction", "historical_relative"]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;

export function parseMultiSenseCsv(text: string): MultiSenseCsvBundle[] {
  if (Buffer.byteLength(text, "utf8") > MAX_DICTIONARY_CSV_BYTES) throw new Error("CSV_TOO_LARGE");
  const [headers, ...rows] = csvRecords(text);
  if (!headers || rows.length > 10000) throw new Error("CSV_ROW_LIMIT");
  const names = headers.map(name => name.trim());
  if (new Set(names).size !== names.length || MULTI_SENSE_CSV_COLUMNS.some(name => !names.includes(name)))
    throw new Error("MULTI_SENSE_CSV_COLUMNS_INVALID");
  const bundles = new Map<string, MultiSenseCsvBundle>();
  const pronunciationByWord = new Map<string, Map<string, string>>();
  for (const [index, cells] of rows.entries()) {
    const number = index + 2;
    if (cells.length !== names.length) throw new Error(`Row ${number}: Column count does not match header.`);
    const raw = Object.fromEntries(names.map((name, column) => {
      const input = cells[column]?.trim() ?? "";
      return [name, /^'[=+@\-\t\r]/u.test(input) ? input.slice(1) : input];
    }));
    const wordId = raw.canonical_word_id;
    const groupKey = wordId || normaliseWord(raw.display_word);
    const word = raw.display_word;
    const senseId = raw.sense_id;
    if ((wordId && !UUID.test(wordId)) || !word || !senseId || senseId.length > 200)
      throw new Error(`Row ${number}: Provide a spelling and a stable meaning ID. Keep the word ID from an existing word export.`);
    if (raw.source_sense_reviewed_at && Number.isNaN(Date.parse(raw.source_sense_reviewed_at)))
      throw new Error(`Row ${number}: Source meaning revision is invalid; download a fresh sheet.`);
    const existing = bundles.get(groupKey);
    if (existing && (existing.displayWord !== word || existing.sourceSenseReviewedAt !== raw.source_sense_reviewed_at))
      throw new Error(`Row ${number}: Shared word identity or source revision differs between meanings.`);
    const bundle = existing ?? { wordId, displayWord: word,
      sourceSenseReviewedAt: raw.source_sense_reviewed_at,
      senseSet: { pronunciations: [], senses: [] }, analyses: [] };
    if (bundle.senseSet.senses.some(sense => sense.id === senseId))
      throw new Error(`Row ${number}: Duplicate meaning ID.`);
    const root = raw.part_of_speech === "root";
    const pronunciationId = raw.pronunciation_id || null;
    if (!root && !pronunciationId) throw new Error(`Row ${number}: Select a pronunciation for this meaning.`);
    if (pronunciationId) {
      const count = raw.spoken_syllable_count;
      if (!/^[1-9][0-9]*$/u.test(count)) throw new Error(`Row ${number}: Spoken syllable count is invalid.`);
      const pronunciation = { id: pronunciationId, ipa: raw.ipa,
        spokenSyllableCount: Number(count), stressPattern: normaliseStressPattern(raw.stress_pattern, Number(count)) };
      const byId = pronunciationByWord.get(groupKey) ?? new Map<string, string>();
      const snapshot = JSON.stringify(pronunciation);
      if (byId.has(pronunciationId) && byId.get(pronunciationId) !== snapshot)
        throw new Error(`Row ${number}: Shared pronunciation facts disagree between meanings.`);
      if (!byId.has(pronunciationId)) bundle.senseSet.pronunciations.push(pronunciation);
      byId.set(pronunciationId, snapshot);
      pronunciationByWord.set(groupKey, byId);
    } else if (raw.ipa || raw.spoken_syllable_count || raw.stress_pattern) {
      throw new Error(`Row ${number}: A bound root without a pronunciation cannot have spoken fields.`);
    }
    const target = raw.dictation_target_token_index;
    if (root && raw.dictation_sentence)
      throw new Error(`Row ${number}: A bound root cannot have a standalone dictation sentence.`);
    if (raw.dictation_sentence && !/^(0|[1-9][0-9]*)$/u.test(target))
      throw new Error(`Row ${number}: Give the dictated word's zero-based position.`);
    if (raw.dictation_sentence && !targetOccurrences(raw.dictation_sentence, word).includes(Number(target)))
      throw new Error(`Row ${number}: The selected target position does not contain this spelling.`);
    bundle.senseSet.senses.push({ id: senseId, definition: raw.definition,
      partOfSpeech: raw.part_of_speech, pronunciationId,
      ...(raw.dictation_sentence ? { dictationSentence: raw.dictation_sentence,
        dictationTargetTokenIndex: Number(target) } : {}) });
    let morphology: ReturnType<typeof flatMorphology>;
    try { morphology = flatMorphology(raw, names, word); }
    catch (error) { throw new Error(`Row ${number}: ${error instanceof Error ? error.message : "Invalid word parts."}`); }
    if (!morphology) throw new Error(`Row ${number}: Add reviewed word parts.`);
    const family = raw.family_key;
    const component = raw.component_part_id;
    const relationship = raw.relationship_kind;
    if ([family, component, relationship].some(Boolean) &&
      (!family || !component || !RELATIONSHIPS.has(relationship)
        || !morphology.parts.some(part => part.id === component && ["base", "root"].includes(part.kind))))
      throw new Error(`Row ${number}: Select a matching base or root part, family and relationship.`);
    const requested = raw.requested_micro_skills.split(/[;,]/u).map(key => key.trim()).filter(Boolean);
    if (new Set(requested).size !== requested.length)
      throw new Error(`Row ${number}: Duplicate requested micro-skill.`);
    const componentLinks = morphology.parts.flatMap((part, index) => {
      const key = raw[`part_${index + 1}_family_key`] ?? "";
      const relation = raw[`part_${index + 1}_family_relationship`] ?? "";
      if (!key && !relation) return [];
      if (!key || !RELATIONSHIPS.has(relation) || !["base", "root"].includes(part.kind))
        throw new Error(`Row ${number}: Select a valid family and relationship for base/root part ${index + 1}.`);
      return [{ familyKey: key, componentPartId: part.id, relationshipKind: relation }];
    });
    for (let index = morphology.parts.length + 1; index <= FLAT_IMPORT_PART_LIMIT; index++)
      if (raw[`part_${index}_family_key`] || raw[`part_${index}_family_relationship`])
        throw new Error(`Row ${number}: A component family needs an existing base/root part.`);
    if (componentLinks.length && family && !componentLinks.some(link => link.familyKey === family &&
      link.componentPartId === component && link.relationshipKind === relationship))
      throw new Error(`Row ${number}: The primary family must agree with its component family.`);
    bundle.analyses.push({ senseId, ...morphology, familyKey: family,
      componentPartId: component, relationshipKind: relationship,
      ...(componentLinks.length ? { familyLinks: componentLinks } : {}),
      requestedSkillKeys: requested });
    bundles.set(groupKey, bundle);
  }
  for (const bundle of bundles.values()) {
    const issues = senseSetErrors(bundle.senseSet);
    if (issues.length) throw new Error(`Word ${bundle.displayWord}: ${issues[0]}`);
  }
  return [...bundles.values()];
}

function cell(value: unknown): string {
  const raw = value == null ? "" : String(value);
  const safe = /^[=+@\-\t\r]/u.test(raw) ? `'${raw}` : raw;
  return `"${safe.replaceAll('"', '""')}"`;
}

/** Validate every spelling independently while retaining original sheet row numbers. */
export function prepareReviewedCsv(text: string) {
  if (Buffer.byteLength(text, "utf8") > MAX_DICTIONARY_CSV_BYTES) throw new Error("Choose a CSV smaller than 4 MB.");
  const [headers, ...rows] = csvRecords(text);
  if (!headers || !rows.length || rows.length > 2000)
    throw new Error("Include 1 to 100 words with at most 20 meanings each.");
  const names = headers.map(name => name.trim());
  if (new Set(names).size !== names.length || MULTI_SENSE_CSV_COLUMNS.some(name => !names.includes(name)))
    throw new Error("Download the reviewed words template and keep its column headings.");
  const groups = new Map<string, { word: string; rows: number[]; cells: string[][] }>();
  for (const [index, cells] of rows.entries()) {
    const word = cells[names.indexOf("display_word")]?.trim() ?? "";
    const key = normaliseWord(word) || `row-${index + 2}`;
    const group = groups.get(key) ?? { word, rows: [], cells: [] };
    group.rows.push(index + 2);
    group.cells.push(cells);
    groups.set(key, group);
  }
  if (groups.size > 100) throw new Error("Upload up to 100 words at a time.");
  return [...groups.values()].map(({ word, rows, cells }) => {
    try {
      const bundles = parseMultiSenseCsv([headers, ...cells].map(row => row.map(cell).join(",")).join("\r\n"));
      if (bundles.length !== 1) throw new Error("All meanings of a word must use the same dictionary word ID.");
      if (bundles[0].analyses.length > 20) throw new Error("A word may have up to 20 meanings.");
      return { word, rows, bundle: bundles[0], error: null };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Check this word's facts.";
      return { word, rows, bundle: null, error: message.replace(/^Row (\d+): /u,
        (_, line) => `Row ${rows[Number(line) - 2]}: `) };
    }
  });
}

export function renderMultiSenseCsvBundles(bundles: readonly MultiSenseCsvBundle[], options?: { componentFamilies: boolean }): string {
  const columns = [...MULTI_SENSE_CSV_COLUMNS, ...(options?.componentFamilies ? COMPONENT_FAMILY_CSV_COLUMNS : [])];
  const rows = bundles.flatMap(bundle => bundle.senseSet.senses.map(sense => {
    const pronunciation = bundle.senseSet.pronunciations.find(row => row.id === sense.pronunciationId);
    const analysis = bundle.analyses.find(row => row.senseId === sense.id);
    if (analysis && new Set(analysis.transformations.map(change => change.sourcePartId)).size
      !== analysis.transformations.length)
      throw new Error("MULTI_SENSE_CSV_MULTIPLE_CHANGES_FOR_PART");
    const row: Record<string, unknown> = {
      canonical_word_id: bundle.wordId, source_sense_reviewed_at: bundle.sourceSenseReviewedAt,
      display_word: bundle.displayWord, sense_id: sense.id, definition: sense.definition,
      part_of_speech: sense.partOfSpeech, pronunciation_id: pronunciation?.id ?? "",
      ipa: pronunciation?.ipa ?? "", spoken_syllable_count: pronunciation?.spokenSyllableCount ?? "",
      stress_pattern: pronunciation?.stressPattern ?? "",
      dictation_sentence: sense.dictationSentence ?? "",
      dictation_target_token_index: sense.dictationTargetTokenIndex ?? "",
      family_key: analysis?.familyKey ?? "", component_part_id: analysis?.componentPartId ?? "",
      relationship_kind: analysis?.relationshipKind ?? "",
      requested_micro_skills: analysis?.requestedSkillKeys.join("; ") ?? "",
    };
    for (const [index, part] of (analysis?.parts ?? []).entries()) {
      if (index >= FLAT_IMPORT_PART_LIMIT) throw new Error("MULTI_SENSE_CSV_PART_LIMIT");
      const prefix = `part_${index + 1}_`;
      row[`${prefix}id`] = part.id;
      row[`${prefix}kind`] = part.kind;
      row[`${prefix}underlying_form`] = part.sourceText;
      row[`${prefix}visible_letters`] = part.surfaceText;
      row[`${prefix}meaning`] = part.gloss;
      if (options?.componentFamilies) {
        const links = analysis?.familyLinks?.filter(link => link.componentPartId === part.id) ?? [];
        if (links.length > 1) throw new Error("MULTI_SENSE_CSV_AMBIGUOUS_COMPONENT_FAMILY");
        const link = links[0] ?? (analysis?.componentPartId === part.id && analysis.familyKey ? analysis : null);
        row[`${prefix}family_key`] = link?.familyKey ?? "";
        row[`${prefix}family_relationship`] = link?.relationshipKind ?? "";
      }
      if (index) row[`${prefix}join_before`] = analysis?.joins.find(join => join.beforePartId === part.id)?.joinType ?? "";
      const changes = analysis?.transformations.filter(item => item.sourcePartId === part.id) ?? [];
      const change = changes[0];
      row[`${prefix}spelling_change_type`] = changes.length > 1
        ? suggestTransformation(part.sourceText, part.surfaceText) ?? "other_reviewed_change"
        : change ? resolveTransformationType(change.type, part.sourceText, part.surfaceText) ?? "other_reviewed_change" : "";
      row[`${prefix}spelling_change_explanation`] = changes.map(change => change.explanation).join(" ");
    }
    return columns.map(name => cell(row[name])).join(",");
  }));
  return `\uFEFF${columns.map(cell).join(",")}\r\n${rows.join("\r\n")}\r\n`;
}

export function renderMultiSenseCsv(bundle: MultiSenseCsvBundle): string {
  return renderMultiSenseCsvBundles([bundle]);
}
