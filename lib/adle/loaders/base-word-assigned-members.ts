import "server-only";
import { loadPublishedWritingAssociations } from "@/lib/writing-engine/whole-writing/knowledge-repository";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ActivatedBaseWordReleaseAuthority } from "../curriculum-release-activation";
import { fingerprintSnapshotValue } from "../composable-lesson/canonical-fingerprint";
import { canonicalBaseWordFamilyMembership } from "../base-word-canonical-analysis";
import { loadReviewedMeaningBundles } from "@/lib/teaching-dictionary-manager/multi-sense-export";
import { evaluateLessonCandidate, IDENTIFY_BASE_SKILL } from "@/lib/teaching-dictionary-manager/lesson-candidate";
import { loadCurrentPairDeassignments } from "../word-skill-relationships/pair-decision-veto";
import { canonicalPairKey } from "../word-skill-relationships/pair-key";
import { loadBaseWordFamilyAnchors, chooseBaseWordFamilyAnchor } from "./base-word-family-anchors";
import type { LessonReviewRequest } from "@/lib/teaching-dictionary-manager/lesson-review-requests";

/** Extend only supported released families with independently approved assigned
 * members. The original release is immutable; this is the current-facts overlay
 * used by both review and new lesson compilation. Existing member exclusions win. */
export async function extendAssignedBaseWordMembers(db: SupabaseClient, release: ActivatedBaseWordReleaseAuthority,
  requests?: ReadonlyMap<string, LessonReviewRequest>, assignedWordIds?: readonly string[]) {
  if (release.microSkillKey !== IDENTIFY_BASE_SKILL) return release;
  const assigned: string[] = [];
  for (let at = 0; ; at += 500) {
    const query = db.from("adle_reviewed_word_skill_pairs").select("canonical_word_id")
      .eq("micro_skill_key", release.microSkillKey).eq("relationship_role", "demonstrates");
    if (assignedWordIds) query.in("canonical_word_id", [...assignedWordIds]);
    const page = await query.order("canonical_word_id").order("id").range(at, at + 499);
    if (page.error) throw new Error("Could not read assigned Base Word members.");
    assigned.push(...page.data.map(row => row.canonical_word_id));
    if (page.data.length < 500) break;
  }
  const existing = new Set(release.family.families.flatMap(f => f.members.map(m => m.canonicalWordId)));
  const ids = [...new Set([...assigned, ...requests?.keys() ?? []])].filter(id => !existing.has(id));
  if (!ids.length) return release;
  const anchors = await loadBaseWordFamilyAnchors(db, release.family.families.map(f => f.baseWordId));
  const result = structuredClone(release);
  for (let at = 0; at < ids.length; at += 75) {
    const batch = ids.slice(at, at + 75);
    const [bundles, words, bindings, exclusions, vetoes, associations] = await Promise.all([
      loadReviewedMeaningBundles(db, batch),
      db.from("canonical_teaching_dictionary_words").select("id,word_key,normalised_word,display_word,dialect_code")
        .in("id", batch).eq("row_status", "active").eq("review_status", "approved_for_first_exposure"),
      db.from("teaching_dictionary_effective_lesson_sense_bindings").select("canonical_word_id,sense_id")
        .eq("environment_key", release.environmentKey).eq("micro_skill_key", release.microSkillKey).in("canonical_word_id", batch),
      db.from("teaching_dictionary_bulk_review_exclusions").select("canonical_word_id")
        .eq("environment_key", release.environmentKey).eq("micro_skill_key", release.microSkillKey).in("canonical_word_id", batch),
      loadCurrentPairDeassignments({ client: db, environmentKey: release.environmentKey as "staging" | "production",
        pairs: batch.map(canonicalWordId => ({ canonicalWordId, microSkillKey: release.microSkillKey })) }),
      loadPublishedWritingAssociations(db, release.environmentKey as "staging" | "production", batch),
    ]);
    if (words.error || bindings.error || exclusions.error) throw new Error("Could not read approved Base Word facts.");
    // A reviewed lexical family can join the current projection without
    // rewriting the immutable curriculum release or inventing member facts.
    const keys = [...new Set(bundles.flatMap(b => b.analyses.flatMap(a =>
      a.familyLinks?.map(l => l.familyKey) ?? (a.familyKey ? [a.familyKey] : []))))];
    if (keys.length) {
      const families = await db.from("teaching_dictionary_families_with_current_meaning")
        .select("family_key,revision,canonical_base_word_id,base_kind,review_status")
        .in("family_key", keys).eq("is_current_family", true).eq("review_status", "approved")
        .eq("base_kind", "free_base").order("revision", { ascending: false });
      if (families.error) throw new Error("Could not read the approved assigned Base Word families.");
      const newBases = [...new Set(families.data.flatMap(f => f.canonical_base_word_id ? [f.canonical_base_word_id] : []))];
      const discovered = await loadBaseWordFamilyAnchors(db, newBases, Boolean(requests));
      const baseWords = newBases.length ? await db.from("canonical_teaching_dictionary_words")
        .select("id,word_key,normalised_word,display_word,dialect_code").in("id", newBases)
        .eq("row_status", "active").eq("review_status", "approved_for_first_exposure") : { data: [], error: null };
      if (baseWords.error) throw new Error("Could not read the approved family bases.");
      for (const anchor of discovered) {
        if (!keys.includes(anchor.familyKey) || result.family.families.some(f => f.baseFamilyKey === anchor.familyKey)) continue;
        const base = baseWords.data.find(w => w.id === anchor.wordId);
        if (!base || !anchor.sense.dictationSentence || anchor.sense.dictationTargetTokenIndex === null) continue;
        anchors.push(anchor);
        const fingerprint = fingerprintSnapshotValue([anchor.familyKey, anchor.sense.senseId]);
        const familyId = [fingerprint.slice(0,8),fingerprint.slice(8,12),"4"+fingerprint.slice(13,16),"8"+fingerprint.slice(17,20),fingerprint.slice(20,32)].join("-");
        const common = { memberId: anchor.wordId, canonicalWordId: anchor.wordId,
          assignmentEligible: true, complexityLevel: null, wordSum: anchor.wordSum,
          dictionarySenseId: anchor.sense.senseId, morphologyParts: anchor.parts, morphologyJoins: anchor.joins,
          morphologyTransformations: [], transformationNotes: "", childFriendlyMeaning: anchor.sense.meaning,
          lessonRegularity: { status: "regular" as const, source: "canonical_morphology", reason: "reviewed_whole_base" } };
        result.family.families.push({ familyId, baseFamilyKey: anchor.familyKey, baseWordId: anchor.wordId,
          baseMeaning: anchor.sense.meaning, etymologyRoute: {}, sourceFingerprint: fingerprint,
          members: [result.family.schemaVersion === 1 ? { ...common, memberRole: "base" }
            : { ...common, structuralRole: "base", authenticTargetEligible: false,
              applicableMicroSkillKeys: [release.microSkillKey], morphologySource: {
                sourceKind: "approved_manager_review", sourceId: anchor.wordId, sourceFingerprint: fingerprint,
                sourceAuthorityKey: "teaching_dictionary_current_sense_morphology" } }] });
        if (!result.dictionaryWords.some(w => w.canonicalWordId === base.id)) result.dictionaryWords.push({
          canonicalWordId: base.id, wordKey: base.word_key, normalisedWord: base.normalised_word,
          displayWord: base.display_word, dialectCode: base.dialect_code,
          dictationSentence: anchor.sense.dictationSentence, dictationTargetTokenIndex: anchor.sense.dictationTargetTokenIndex,
          audioText: anchor.sense.dictationSentence });
      }
    }
    const admitted = new Set(associations.filter(a => a.microSkillKey === release.microSkillKey && a.relationshipRole === "demonstrates" && a.rowStatus === "active").map(a => a.canonicalWordId));
    for (const bundle of bundles) {
      if (!admitted.has(bundle.wordId) && !requests?.has(bundle.wordId)) continue;
      const word = words.data.find(w => w.id === bundle.wordId);
      if (!word || !bundle.sourceSenseReviewedAt || exclusions.data.some(e => e.canonical_word_id === bundle.wordId) || vetoes.has(canonicalPairKey(bundle.wordId, release.microSkillKey))) continue;
      const bound = [...new Set(bindings.data.filter(b => b.canonical_word_id === bundle.wordId &&
        bundle.senseSet.senses.some(s=>s.id===b.sense_id)).map(b => b.sense_id))];
      if (bound.length > 1) continue;
      const selected = bound[0] ?? requests?.get(bundle.wordId)?.sense_id;
      // Compilation requires an explicitly published lesson binding. Review can
      // offer valid meanings without approving or modifying any Dictionary facts.
      if (!requests && !selected) continue;
      const candidates = bundle.senseSet.senses.filter(s => !selected || s.id === selected).flatMap(sense => {
        const analysis = bundle.analyses.find(a => a.senseId === sense.id);
        if (!analysis) return [];
        const links = analysis.familyLinks?.length ? analysis.familyLinks : analysis.familyKey
          ? [{ familyKey: analysis.familyKey, componentPartId: analysis.componentPartId, relationshipKind: analysis.relationshipKind }] : [];
        const check = evaluateLessonCandidate({ wordId: bundle.wordId, displayWord: bundle.displayWord,
          skillKey: release.microSkillKey, senseId: sense.id, senseSet: bundle.senseSet,
          morphology: { parts: analysis.parts, joins: analysis.joins, transformations: analysis.transformations,
            wordSum: analysis.wordSum, analysisStatus: "approved", reviewStatus: "approved_for_first_exposure" },
          familyLinks: links.map(l => ({ family_key: l.familyKey, sense_id: sense.id, component_part_id: l.componentPartId, relationship_kind: l.relationshipKind })) });
        if (check.status !== "ready") return [];
        return result.family.families.flatMap(family => {
          const anchor = chooseBaseWordFamilyAnchor(anchors, family, links.map(l => l.familyKey));
          const membership = anchor && canonicalBaseWordFamilyMembership({ displayWord: bundle.displayWord,
            parts: analysis.parts, joins: analysis.joins, transformations: analysis.transformations,
            wordSum: analysis.wordSum, anchor, links });
          return membership && ["derived", "regular_inflection", "irregular_inflection"].includes(membership.relationshipKind)
            ? [{ family, analysis, sense }] : [];
        });
      });
      // A teaching-family or meaning choice cannot be inferred from ambiguity.
      if (candidates.length !== 1) continue;
      const { family, analysis, sense } = candidates[0];
      const fingerprint = fingerprintSnapshotValue([bundle.wordId, sense, analysis]);
      const common = { memberId: bundle.wordId, canonicalWordId: bundle.wordId, assignmentEligible: true,
        complexityLevel: null, wordSum: analysis.wordSum, dictionarySenseId: sense.id,
        morphologyParts: analysis.parts, morphologyJoins: analysis.joins, morphologyTransformations: analysis.transformations,
        transformationNotes: "", childFriendlyMeaning: sense.definition,
        lessonRegularity: { status: "regular" as const, source: "canonical_morphology", reason: "reviewed_spelling_connection" } };
      family.members.push(result.family.schemaVersion === 1 ? { ...common, memberRole: "authentic_target" }
        : { ...common, structuralRole: "family_member", authenticTargetEligible: true, applicableMicroSkillKeys: [release.microSkillKey],
          morphologySource: { sourceKind: "approved_manager_review", sourceId: bundle.wordId,
            sourceFingerprint: fingerprint, sourceAuthorityKey: "teaching_dictionary_current_sense_morphology" } });
      result.dictionaryWords.push({ canonicalWordId: word.id, wordKey: word.word_key, normalisedWord: word.normalised_word,
        displayWord: word.display_word, dialectCode: word.dialect_code, dictationSentence: sense.dictationSentence!,
        dictationTargetTokenIndex: sense.dictationTargetTokenIndex!, audioText: sense.dictationSentence! });
    }
  }
  return result;
}
