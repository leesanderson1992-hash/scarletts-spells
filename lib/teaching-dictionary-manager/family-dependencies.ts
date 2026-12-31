import { reviewedSpellingFamilyMemberships } from "@/lib/teaching-dictionary-manager/spelling-family-memberships";
import {pluralReviewEnvironment,pluralNativeWorkbookEnabled} from './plural-staging-scope';
import {isPluralWorkbookSkill,type PluralWorkbookChoice} from './plural-workbook-contract';
import {savePluralChoice} from './plural-choices';
import {isEdSoundSkill} from '@/lib/adle/ed-sounds/contracts';
import { IRREGULAR_COMPARISON_SKILL } from "@/lib/adle/inflection/irregular";
import {isComparativeReviewSkill} from "./lesson-candidate";
import {stageComparativeWorkbookDraft} from "./comparative-drafts";
import type {ComparativeWorkbookFacts} from "./comparative-workbook";
import {isGreekRootReviewSkill} from "./greek-root-lesson-review";
import {greekRootApprovedWorkbookFamily} from "./greek-root-lesson-bulk-review";
import { loadLessonDeassignments } from "./lesson-deassignments";
import { isSchwaWorkbookSkill, type SchwaWorkbookFacts } from "./weak-vowel-workbook";
import { stageSchwaWorkbookDraft } from "./schwa-bulk-review";
import "server-only";
import { randomUUID } from "node:crypto";
import type { createServiceRoleClient } from "@/lib/supabase/service-role";
import { loadReviewedMeaningBundles } from "./multi-sense-export";
import { saveBulkSkillApprovalsAsActor } from "./bulk-approval-service";
import { hasCandidateRule } from "./lesson-candidate";
import { prefixWorkbookEnabled } from "./prefix-workbook";
import { stagePrefixWorkbookDraft } from "./prefix-workbook-draft";
import { isSuffixWorkbookPilot } from "./bulk-review-scope";
import { stageAbleIbleWord } from "./able-ible-review";
import { isCompoundWorkbookSkill, type CompoundWorkbookFacts } from "./compound-workbook";
import { stageCompoundWorkbookDraft } from "./compound-workbook-draft";
import type { SuffixWorkbookFacts } from "./able-ible-workbook";
import { publicationBlockers, routeBlockers, type WordDraftPayload } from "./contracts";
import { savedFamilyFacts } from "./saved-family-facts";

type Db = ReturnType<typeof createServiceRoleClient>;
export type FamilyDependency = { id: string; canonical_word_id: string; sense_id: string; micro_skill_key: string;
  component_part_id: string; base_form: string; base_kind: string; expected_meaning: string; expected_morphology_id: string;
  expected_reviewed_at: string; reviewed_by: string; updated_at: string; confirmed_family_key: string | null;
  status: string; detail: string; family_resolved: boolean; context: { dictionaryOnly?:boolean;pluralFacts?:PluralWorkbookChoice;comparativeFacts?:ComparativeWorkbookFacts; schwaFacts?: SchwaWorkbookFacts; prefixMeaning?: string; suffixFacts?: SuffixWorkbookFacts; compoundFacts?: CompoundWorkbookFacts } };
export const familyMeaningKey = (value: string) => value.normalize("NFC").trim().toLocaleLowerCase("en-GB").replace(/\s+/gu, " ").replace(/[.!]$/u, "");
type Family = { family_key: string; base_lemma: string; base_kind: string; base_meaning: string; review_status: string; revision?: number; canonical_family_key?: string };
export function matchingDependencyFamily(dependency: Pick<FamilyDependency, "confirmed_family_key" | "expected_meaning" | "base_form" | "base_kind">, families: Family[]) {
  const eligible = families.filter(family => family.review_status === "approved" && family.base_lemma === dependency.base_form
    && family.base_kind === dependency.base_kind);
  const matching = dependency.confirmed_family_key ? eligible.filter(family => family.family_key === dependency.confirmed_family_key)
    : eligible.filter(family => familyMeaningKey(family.base_meaning) === familyMeaningKey(dependency.expected_meaning));
  const keys = new Set(matching.map(family => family.canonical_family_key ?? family.family_key));
  if (keys.size !== 1) return null;
  return eligible.find(family => family.family_key === [...keys][0]) ?? null;
}

/** A bounded, leased worker. It links and rechecks reviewed facts; it never publishes. */
export async function recheckWaitingFamilyWords(db: Db, environment: "staging" | "production", base?: string, limit = 10, wordId?: string): Promise<{ checked: number; ready: number; changed: number }> {
  if (wordId) {
    const seeded = await db.rpc("enqueue_dictionary_suffix_fact_refresh", { p_environment: environment, p_word: wordId });
    if (seeded.error) throw new Error("Could not queue the approved Dictionary facts for their assigned suffix lessons.");
  }
  // Old application workers use the generic claimers. Native -ves decisions
  // require the worker that understands their reviewed alternatives and parts.
  const irregularEnabled=pluralNativeWorkbookEnabled('D4_INF_IRREGULAR_INFLECTIONS_IRREGULAR_PLURALS')&&environment===pluralReviewEnvironment();
  const irregularClaimed=irregularEnabled?(wordId?await db.rpc('claim_plural_irregular_family_dependencies_for_word',{p_environment:environment,p_limit:limit,p_word:wordId}):await db.rpc('claim_plural_irregular_family_dependencies',{p_environment:environment,p_limit:limit,p_base:base??null})):{data:[],error:null};
  if(irregularClaimed.error)throw Error('Could not claim irregular-plural family reviews.');
  const nativeRemaining=Math.max(0,limit-(irregularClaimed.data?.length??0));
  const vesEnabled = process.env.ADLE_PLURAL_VES_NATIVE_WORKBOOK === "enabled"
    && environment === pluralReviewEnvironment();
  const vesClaimed = vesEnabled&&nativeRemaining>0 ? wordId
    ? await db.rpc("claim_plural_ves_family_dependencies_for_word", { p_environment: environment, p_limit: nativeRemaining, p_word: wordId })
    : await db.rpc("claim_plural_ves_family_dependencies", { p_environment: environment, p_limit: nativeRemaining, p_base: base ?? null })
    : { data: [], error: null };
  if (vesClaimed.error) throw new Error("Could not claim saved -ves family reviews.");
  const remaining = Math.max(0, nativeRemaining - (vesClaimed.data?.length ?? 0));
  const claimed = remaining === 0 ? { data: [], error: null } : wordId
    ? await db.rpc("claim_dictionary_family_dependencies_for_word", { p_environment: environment, p_limit: remaining, p_word: wordId })
    : await db.rpc("claim_dictionary_family_dependencies", { p_environment: environment, p_limit: remaining, p_base: base ?? null });
  if (claimed.error) throw new Error("Could not claim saved family reviews.");
  const rows = [...(irregularClaimed.data??[]), ...(vesClaimed.data ?? []), ...(claimed.data ?? [])] as FamilyDependency[];
  let ready = 0, changed = 0;
  for (const claimedRow of rows) {
    let row = claimedRow;
    let familyResolved = false;
    const finish = async (status: string, detail: string) => {
      const saved = await db.from("teaching_dictionary_family_dependencies").update({ status, detail, family_resolved: familyResolved, lease_until: null })
        .eq("id", row.id).eq("updated_at", row.updated_at);
      if (saved.error) throw new Error("Could not save the family recheck result.");
    };
    try {
      let [bundle] = await loadReviewedMeaningBundles(db, [row.canonical_word_id]);
      const morphology = await db.from("teaching_dictionary_current_sense_morphology").select("id")
        .eq("canonical_word_id", row.canonical_word_id).eq("sense_id", row.sense_id).maybeSingle();
      if (morphology.error) throw new Error("Could not read the current approved parts.");
      if (!bundle || !morphology.data) {
        await finish("needs_review", "Approve the current meaning and word parts on the word page. Saved drafts do not replace approved facts."); continue;
      }
      const currentLinks = await reviewedSpellingFamilyMemberships(db, { wordIds: [row.canonical_word_id] })
        .select("family_key,component_part_id").eq("canonical_word_id", row.canonical_word_id)
        .eq("sense_id", row.sense_id).eq("sense_morphology_id", morphology.data.id);
      if (currentLinks.error) throw new Error("Could not read the current approved family links.");
      const facts = savedFamilyFacts(bundle, row.sense_id, row.component_part_id, currentLinks.data);
      if (!facts || facts.families.length > 1) {
        await finish("needs_choice", "Choose the teaching component and family on the word page; the approved analysis has multiple possible choices."); continue;
      }
      const lastDecision = facts.families.length ? null : await db.from("teaching_dictionary_sense_family_membership_events")
        .select("action,reviewed_at").eq("canonical_word_id", row.canonical_word_id).eq("sense_id", row.sense_id)
        .eq("sense_morphology_id", morphology.data.id).eq("component_part_id", facts.component.id)
        .order("event_sequence", { ascending: false }).limit(1).maybeSingle();
      if (lastDecision?.error) throw new Error("Could not check the latest family decision.");
      // Removing a link is an editorial decision, not permission to restore the
      // old workbook choice. A later explicit Bulk review choice may relink it.
      const withdrawn = lastDecision?.data?.action === "withdraw" && (!row.confirmed_family_key ||
        Date.parse(row.updated_at) <= Date.parse(lastDecision.data.reviewed_at));
      const sameComponent = facts.component.id === row.component_part_id && facts.base === row.base_form && facts.kind === row.base_kind;
      const confirmed = withdrawn ? null : facts.families[0] ?? (sameComponent && familyMeaningKey(facts.meaning) === familyMeaningKey(row.expected_meaning) ? row.confirmed_family_key : null);
      if (!sameComponent || bundle.sourceSenseReviewedAt !== row.expected_reviewed_at || morphology.data.id !== row.expected_morphology_id ||
        facts.meaning !== row.expected_meaning || confirmed !== row.confirmed_family_key) {
        const next = { component_part_id: facts.component.id, base_form: facts.base, base_kind: facts.kind,
          expected_meaning: facts.meaning, expected_morphology_id: morphology.data.id,
          expected_reviewed_at: bundle.sourceSenseReviewedAt, confirmed_family_key: confirmed,
          updated_at: new Date().toISOString() };
        const updated = await db.from("teaching_dictionary_family_dependencies").update(next)
          .eq("id", row.id).eq("updated_at", row.updated_at).select("id");
        if (updated.error) throw new Error("Could not refresh the saved review from approved dictionary facts.");
        if (!updated.data.length) continue; // A newer editor decision owns this row.
        row = { ...row, ...next };
      }
      if (withdrawn) {
        await finish("needs_choice", "Family link removed on the word page. Choose a family here or approve a new link on the word page."); continue;
      }
      if (bundle.senseSet.senses.find(sense => sense.id === row.sense_id)?.partOfSpeech === "root") {
        await finish("needs_review", "This is a root support entry. Use dedicated root-family review, not an ordinary spelling target."); continue;
      }
      const families = await db.from("teaching_dictionary_families_with_current_meaning")
        .select("family_key,canonical_family_key,base_lemma,base_kind,base_meaning,review_status,revision").eq("base_lemma", row.base_form).order("revision", { ascending: false });
      if (families.error) throw new Error("Could not read the approved families.");
      const latest = [...new Map([...families.data].reverse().map(family => [family.family_key, family])).values()];
      const family = matchingDependencyFamily(row, latest);
      if (!family) {
        await finish(latest.some(f => f.review_status === "approved" && f.base_kind === row.base_kind) ? "needs_choice" : "waiting",
          latest.some(f => f.review_status === "approved" && f.base_kind === row.base_kind)
            ? "Choose the family meaning. No unique approved family matches the reviewed meaning." : "Waiting for this base/root family to be approved."); continue;
      }
      if(isGreekRootReviewSkill(row.micro_skill_key)&&!await greekRootApprovedWorkbookFamily(db,family.family_key)){
        await finish("needs_choice", "Choose the exact current approved Greek root family; spelling alone is insufficient.");continue;
      }
      if (family.base_kind === "bound_root") {
        const root = await db.from("canonical_teaching_dictionary_lexical_root_metadata").select("root_text,root_meaning,origin_language")
          .eq("family_key", family.family_key).eq("revision", family.revision).maybeSingle();
        if (root.error) throw new Error("Could not read the reviewed root entry.");
        if (!root.data || !root.data.origin_language || root.data.root_text !== family.base_lemma) {
          await finish("waiting", "The bound-root family needs its dedicated reviewed root entry and origin."); continue;
        }
      }
      const existingLinks = await reviewedSpellingFamilyMemberships(db, { wordIds: [row.canonical_word_id] }).select("family_key")
        .eq("canonical_word_id", row.canonical_word_id).eq("sense_id", row.sense_id).eq("component_part_id", row.component_part_id);
      if (existingLinks.error) throw new Error("Could not check current family choices.");
      if (existingLinks.data.some(link => link.family_key !== family.family_key)) {
        await finish("needs_review", "A different family has already been linked. Review that choice on the word page."); continue;
      }
      const analysis = bundle.analyses.find(analysis => analysis.senseId === row.sense_id)!;
      const relationship = (row.micro_skill_key==='D4_INF_PLURALS_VES'||row.micro_skill_key==='D4_INF_IRREGULAR_INFLECTIONS_IRREGULAR_PLURALS') ? (bundle.displayWord===row.base_form?'free_base':(bundle.analyses.find(a=>a.senseId===row.sense_id)?.parts.filter(p=>['base','root'].includes(p.kind)).length??0)>1?'derived':'irregular_inflection') : isPluralWorkbookSkill(row.micro_skill_key)
        ? bundle.displayWord===(row.micro_skill_key==='D4_INF_PLURALS_IES'?row.base_form.slice(0,-1)+'ies':row.base_form+(row.micro_skill_key==='D4_INF_PLURALS_ES'?'es':'s'))?'regular_inflection':'derived'
        : row.micro_skill_key.startsWith("D4_INF_") ? "regular_inflection" : "derived";
      const wholeBase = bundle.displayWord === row.base_form && analysis.parts.length === 1;
      const linked = existingLinks.data.some(link => link.family_key === family.family_key) ? { error: null } : await db.rpc("review_teaching_dictionary_sense_family_membership", {
        p_request_id: randomUUID(), p_word_id: row.canonical_word_id, p_sense_id: row.sense_id,
        p_sense_morphology_id: morphology.data.id, p_family_key: family.family_key, p_component_part_id: row.component_part_id,
        p_relationship_kind: wholeBase ? "free_base" : relationship, p_action: "approve", p_actor: row.reviewed_by,
        p_source_reference: `Saved workbook family dependency ${row.id}`,
      });
      if (linked.error) throw new Error("The family could not be linked to the reviewed component.");
      familyResolved = true;
      if (!existingLinks.data.length) changed++;
      [bundle] = await loadReviewedMeaningBundles(db, [row.canonical_word_id]);
      if (bundle.senseSet.senses.find(sense => sense.id === row.sense_id)?.partOfSpeech === "root") {
        await finish("needs_review", "Root support entry linked. It is not an ordinary spelling or dictation target."); continue;
      }
      if(environment===pluralReviewEnvironment()&&isPluralWorkbookSkill(row.micro_skill_key)){
        if(row.context.dictionaryOnly===true){await finish('ready','Supporting Dictionary family linked. This entry is not a lesson target.');ready++;continue;}
        if(!row.context.pluralFacts){await finish('needs_review','Family linked. Review the complete singular base and plural lesson decisions in the native workbook.');continue;}
        await savePluralChoice(db,row.reviewed_by,bundle,row.sense_id,row.context.pluralFacts,row.micro_skill_key);
        const assigned=await saveBulkSkillApprovalsAsActor({microSkillKey:row.micro_skill_key,applyWordIds:[row.canonical_word_id],excludeWordIds:[],clearWordIds:[],deassignWordIds:[],senseIds:{[row.canonical_word_id]:row.sense_id},requestId:randomUUID(),sourceKind:'teaching_dictionary_import',workbookReadback:true,allowReassignment:false},row.reviewed_by);
        if(!assigned.ok){await finish('needs_review',assigned.blocked[0]?.reason??assigned.error??'Review the current assignment before Publish.');continue;}
        changed+=assigned.approvedCount;await finish('ready','Reviewed plural facts, family and choices are ready. Publish the ready words from Preview.');ready++;continue;
      }
      if (hasCandidateRule(row.micro_skill_key) && row.micro_skill_key !== IRREGULAR_COMPARISON_SKILL) {
        const approval = await saveBulkSkillApprovalsAsActor({ microSkillKey: row.micro_skill_key,
          applyWordIds: [row.canonical_word_id], excludeWordIds: [], clearWordIds: [], deassignWordIds: [],
          senseIds: { [row.canonical_word_id]: row.sense_id }, requestId: randomUUID(), workbookReadback: true,
          sourceKind: "teaching_dictionary_import", ...(isEdSoundSkill(row.micro_skill_key)?{allowReassignment:false}:{}) }, row.reviewed_by);
        if (!approval.ok) {
          await finish("needs_review", approval.blocked[0]?.reason ?? approval.error ?? "Family linked; complete the remaining lesson facts."); continue;
        }
        changed += approval.approvedCount;
      }
      const skill = row.micro_skill_key;
      let draftId: string | undefined;
      if (isSchwaWorkbookSkill(skill) && row.context.schwaFacts)
        draftId = await stageSchwaWorkbookDraft(db, row.reviewed_by, bundle, skill, row.sense_id, row.context.schwaFacts);
      else if (prefixWorkbookEnabled(skill) && row.context.prefixMeaning)
        draftId = await stagePrefixWorkbookDraft(db, row.reviewed_by, bundle, skill, row.sense_id, row.context.prefixMeaning);
      else if (isSuffixWorkbookPilot(skill) && row.context.suffixFacts)
        await stageAbleIbleWord(db, row.reviewed_by, bundle, row.sense_id, row.context.suffixFacts, skill);
      else if (isComparativeReviewSkill(skill) && row.context.comparativeFacts)
        draftId = await stageComparativeWorkbookDraft(db,row.reviewed_by,bundle,skill,row.sense_id,row.context.comparativeFacts,row.context.suffixFacts);
      else if (isCompoundWorkbookSkill(skill) && row.context.compoundFacts)
        draftId = await stageCompoundWorkbookDraft(db, row.reviewed_by, bundle, skill, row.sense_id, row.context.compoundFacts, row.context.suffixFacts);
      if (draftId) {
        const staged = await db.from("teaching_dictionary_manager_drafts").select("payload").eq("id", draftId).single();
        if (staged.error) throw new Error("Could not verify the staged word facts.");
        const payload = staged.data.payload as WordDraftPayload;
        const blockers = [...publicationBlockers(payload, bundle.displayWord.toLocaleLowerCase("en-GB")),
          ...payload.routeContents.filter(route => route.microSkillKey === skill && !(skill === IRREGULAR_COMPARISON_SKILL && route.content.comparison)).flatMap(route => routeBlockers(route, payload))];
        if (blockers.length) { await finish("needs_review", `Family linked. ${[...new Set(blockers)].join(" ")}`); continue; }
      }
      await finish("ready", "Family linked and lesson checks rerun. Open Preview to review and publish; no automatic publication."); ready++;
    } catch (error) {
      await finish("error", error instanceof Error ? error.message : "Family recheck failed. It will be retried.");
    }
  }
  if (wordId) {
    const synced = await db.rpc("sync_dictionary_family_components", { p_environment: environment, p_word: wordId, p_skill: null });
    if (synced.error) throw new Error("Could not discover the word's other family components.");
    if (synced.data > 0) {
      const next = await recheckWaitingFamilyWords(db, environment, undefined, limit, wordId);
      return { checked: rows.length + next.checked, ready: ready + next.ready, changed: changed + next.changed };
    }
  }
  return { checked: rows.length, ready, changed };
}

export async function loadSavedFamilyReviews(db: Db, environment: string, skill?: string,
  scope?: { wordId: string; senseId: string }, focusedTask?: string) {
  const columns = "id,canonical_word_id,sense_id,micro_skill_key,component_part_id,base_form,base_kind,expected_meaning,confirmed_family_key,status,detail,family_resolved,updated_at";
  let query = db.from("teaching_dictionary_family_dependencies")
    .select(columns)
    .eq("environment_key", environment).order("updated_at", { ascending: false }).limit(100);
  if (skill) query = query.eq("micro_skill_key", skill);
  if (scope) query = query.eq("canonical_word_id", scope.wordId).eq("sense_id", scope.senseId);
  const result = await query;
  if (result.error) throw new Error("Could not load saved family reviews.");
  // A saved link must still reach its exact task after it leaves the latest 100.
  if (focusedTask && skill && !scope && !result.data.some(row => row.id === focusedTask)) {
    const focused = await db.from("teaching_dictionary_family_dependencies").select(columns)
      .eq("environment_key", environment).eq("micro_skill_key", skill).eq("id", focusedTask).maybeSingle();
    if (focused.error) throw new Error("Could not load the linked saved review.");
    if (focused.data) result.data.push(focused.data);
  }
  const deassigned = skill ? await loadLessonDeassignments(db, environment, skill, { forReview: true }) : new Set<string>();
  if (scope && !skill) {
    const exclusions = new Map(await Promise.all([...new Set(result.data.map(row => row.micro_skill_key))]
      .map(async key => [key, await loadLessonDeassignments(db, environment, key, { forReview: true })] as const)));
    return result.data.filter(row => !exclusions.get(row.micro_skill_key)?.has(row.canonical_word_id)) as FamilyDependency[];
  }
  return result.data.filter(row => !deassigned.has(row.canonical_word_id)) as FamilyDependency[];
}
