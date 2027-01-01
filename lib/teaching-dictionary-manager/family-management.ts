import "server-only";
/* eslint-disable @typescript-eslint/no-explicit-any -- reviewed family views precede generated database types */
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadReviewedFamilyRelationships } from "./reviewed-family-relationships";
import { loadLessonDeassignments } from "./lesson-deassignments";
import { managedMemberRemovalReason, type ManagedFamily, type ManagedFamilyDetail } from "./family-management-contract";
import {loadNativeFamilyDispositionLinks,loadNativePresentFormLinks} from "./native-family-dispositions";
import { reviewedRetiredFamilyTarget } from "./reviewed-retired-family";
import { withCoreFamilySummaries } from "./core-family-summaries";

const columns = "family_key,canonical_family_key,revision,base_lemma,base_meaning,base_kind,base_part_of_speech,canonical_base_word_id,canonical_base_sense_id,review_status,is_current_family";
type FamilyRow = Omit<ManagedFamily, "reviewReasons">;

export function familyManagementEnabled() {
  return process.env.ADLE_FAMILY_MANAGEMENT === "enabled";
}

/** Carry only the requested family's own base-word context into the existing editor. */
export async function loadFamilyReviewContext(db: SupabaseClient, wordId: string | null, key?: string) {
  if (!familyManagementEnabled() || !wordId || !key || !/^[a-z0-9_]{1,240}$/.test(key)) return null;
  const result = await db.from("teaching_dictionary_families_with_current_meaning").select(columns)
    .eq("family_key", key).eq("canonical_base_word_id", wordId).eq("is_current_family", true)
    .order("revision", { ascending: false }).limit(1).maybeSingle();
  if (result.error) throw new Error("The requested family review could not load. Return to the family list and retry.");
  return result.data ? { ...(await withCoreFamilySummaries(db, [result.data]))[0], reviewReasons: [] } as ManagedFamily : null;
}

/** Explicit pagination: a REST row cap must never masquerade as the whole catalogue. */
async function allRows<T>(query: () => any): Promise<T[]> {
  const rows: T[] = [];
  for (let offset = 0; offset < 20000; offset += 500) {
    const result = await query().range(offset, offset + 499);
    if (result.error) throw new Error("Family records could not load. Refresh and retry.", { cause: result.error });
    rows.push(...result.data);
    if (result.data.length < 500) return rows;
  }
  throw new Error("Family scope is too large. Narrow the review.");
}

export async function loadManagedFamilyIndex(db: SupabaseClient) {
  const rows = await allRows<FamilyRow>(() => db.from("teaching_dictionary_families_with_current_meaning")
    .select(columns).order("family_key").order("revision", { ascending: false }));
  const latest = new Map<string, FamilyRow>();
  for (const row of rows) if (!latest.has(row.family_key)) latest.set(row.family_key, row);
  const identities = new Map<string, Set<string>>();
  for (const row of latest.values()) if (row.is_current_family && row.review_status === "approved" && row.canonical_base_sense_id) {
    const identity = `${row.canonical_base_word_id}:${row.canonical_base_sense_id}`;
    identities.set(identity, new Set([...(identities.get(identity) ?? []), row.family_key]));
  }
  return (await withCoreFamilySummaries(db, [...latest.values()])).map(row => ({ ...row, reviewReasons: [
    ...(row.review_status !== "approved" ? ["Family revision needs review"] : []),
    ...(row.base_kind === "free_base" && !row.canonical_base_sense_id ? ["Choose the family meaning"] : []),
    ...((identities.get(`${row.canonical_base_word_id}:${row.canonical_base_sense_id}`)?.size ?? 0) > 1
      ? ["Compare records sharing this meaning"] : []),
  ] })).sort((a, b) => a.base_lemma.localeCompare(b.base_lemma, "en-GB")
    || a.base_meaning.localeCompare(b.base_meaning, "en-GB") || a.family_key.localeCompare(b.family_key));
}

export async function findManagedFamilies(db: SupabaseClient, index: ManagedFamily[], q: string) {
  if (!q) return index;
  const text = q.toLocaleLowerCase("en-GB");
  // Member lookup is an exact whole spelling; family names, meanings and old keys use substring search.
  const words = await db.from("canonical_teaching_dictionary_words").select("id")
    .eq("normalised_word", text).eq("dialect_code", "en-GB").eq("row_status", "active");
  if (words.error) throw new Error("Member search could not load. Refresh and retry.");
  const links = await loadReviewedFamilyRelationships(db, (words.data ?? []).map(word => word.id));
  const matches = new Set(links.map(link => link.canonical_family_key));
  const oldMatches = index.filter(row => [row.family_key, row.base_lemma, row.base_meaning]
    .some(value => value.toLocaleLowerCase("en-GB").includes(text)));
  for (const row of oldMatches) { matches.add(row.family_key); matches.add(row.canonical_family_key); }
  const priority = (row: ManagedFamily) => row.base_lemma.toLocaleLowerCase("en-GB") === text ? 0
    : links.some(link => link.canonical_family_key === row.family_key) ? 1
    : row.base_lemma.toLocaleLowerCase("en-GB").startsWith(text) ? 2 : 3;
  return index.filter(row => matches.has(row.family_key)).sort((a, b) => priority(a) - priority(b));
}

export async function loadManagedFamilyRowMembers(db: SupabaseClient, index: ManagedFamily[], page: ManagedFamily[]) {
  const keys = new Set(page.filter(f => f.is_current_family).map(f => f.family_key));
  const sources = index.filter(f => keys.has(f.canonical_family_key)).map(f => f.family_key);
  if (!sources.length) return {} as Record<string, ManagedFamilyDetail["members"]>;
  const events = await allRows<{ canonical_word_id: string }>(() => db.from("teaching_dictionary_sense_family_membership_events")
    .select("id,canonical_word_id").in("family_key", sources).order("id"));
  const ids = [...new Set(events.map(e => e.canonical_word_id))];
  const result: Record<string, ManagedFamilyDetail["members"]> = {};
  for (let offset = 0; offset < ids.length; offset += 100) {
    const batch = ids.slice(offset, offset + 100);
    const [links, words, senses] = await Promise.all([
      loadReviewedFamilyRelationships(db, batch),
      db.from("canonical_teaching_dictionary_words").select("id,display_word").in("id", batch).eq("row_status", "active"),
      db.from("teaching_dictionary_reviewed_sense_sets").select("canonical_word_id,sense_set").in("canonical_word_id", batch),
    ]);
    if (words.error || senses.error) throw new Error("Current family members could not load.");
    const names = new Map((words.data ?? []).map(w => [w.id, w.display_word]));
    const meanings = new Map<string, string>();
    for (const row of senses.data ?? []) for (const sense of (row.sense_set as { senses?: { id: string; definition: string }[] }).senses ?? [])
      meanings.set(`${row.canonical_word_id}:${sense.id}`, sense.definition);
    for (const link of links) if (keys.has(link.canonical_family_key) && names.has(link.canonical_word_id)) {
      const family = page.find(f => f.family_key === link.canonical_family_key)!;
      const removalReason = managedMemberRemovalReason(link, family.canonical_base_word_id);
      (result[family.family_key] ??= []).push({ link, word: names.get(link.canonical_word_id)!,
        meaning: meanings.get(`${link.canonical_word_id}:${link.sense_id}`) ?? link.sense_id, removable: !removalReason, removalReason });
    }
  }
  for (const members of Object.values(result)) members.sort((a, b) => a.word.localeCompare(b.word, "en-GB")
    || a.link.sense_id.localeCompare(b.link.sense_id) || a.link.component_part_id.localeCompare(b.link.component_part_id));
  return result;
}

export async function loadManagedFamilyDetail(db: SupabaseClient, environment: string, key: string): Promise<ManagedFamilyDetail> {
  const index = await loadManagedFamilyIndex(db);
  const family = index.find(row => row.family_key === key);
  if (!family) throw new Error("This family is unavailable. Refresh the list.");
  const retiredHistory = family.is_current_family
    ? await db.rpc("reviewed_retired_family_history_v1", { p_targets: [family.family_key] }) : { data: [], error: null };
  if (retiredHistory.error) throw new Error("This family's reviewed History could not load. Refresh and retry.");
  const sources = [...new Set([...index.filter(row => row.canonical_family_key === family.canonical_family_key).map(row => row.family_key),
    ...(retiredHistory.data ?? []).map((row: { family_key: string }) => row.family_key)])];
  const [events, legacy, revisions] = await Promise.all([
    allRows<{ canonical_word_id: string }>(() => db.from("teaching_dictionary_sense_family_membership_events")
      .select("id,canonical_word_id").in("family_key", sources).order("id")),
    db.rpc("teaching_dictionary_lexical_members_read_v1", { p_families: sources }),
    allRows<{ family_key: string; revision: number; base_lemma: string; base_meaning: string; review_status: string }>(() =>
      db.from("teaching_dictionary_families_with_current_meaning").select("family_key,revision,base_lemma,base_meaning,review_status")
        .in("family_key", sources).order("family_key").order("revision", { ascending: false })),
  ]);
  if (legacy.error || (legacy.data?.length ?? 0) >= 1000) throw new Error("Older membership references could not load safely.");
  const wordIds = [...new Set([...events, ...(legacy.data ?? [])].map(row => row.canonical_word_id))] as string[];
  if (wordIds.length > 500) throw new Error("This family needs a narrower member review.");
  const [allLinks, wordResult, senses] = await Promise.all([
    loadReviewedFamilyRelationships(db, wordIds),
    wordIds.length ? db.from("canonical_teaching_dictionary_words").select("id,display_word,row_status").in("id", wordIds)
      : Promise.resolve({ data: [], error: null }),
    wordIds.length ? db.from("teaching_dictionary_reviewed_sense_sets").select("canonical_word_id,sense_set").in("canonical_word_id", wordIds)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (wordResult.error || senses.error) throw new Error("The member meanings could not load.");
  const words = new Map((wordResult.data ?? []).filter(row => row.row_status === "active").map(row => [row.id, row.display_word]));
  const meanings = new Map<string, string>();
  for (const row of senses.data ?? []) {
    const set = row.sense_set as { senses?: { id: string; definition: string }[] };
    for (const sense of set.senses ?? []) meanings.set(`${row.canonical_word_id}:${sense.id}`, sense.definition);
  }
  const links = allLinks.filter(link => link.canonical_family_key === family.canonical_family_key && words.has(link.canonical_word_id));
  const members = links.map(link => {
    const removalReason = family.is_current_family ? managedMemberRemovalReason(link, family.canonical_base_word_id)
      : "Historical record — manage members under the current family.";
    return { link, word: words.get(link.canonical_word_id)!, meaning: meanings.get(`${link.canonical_word_id}:${link.sense_id}`) ?? link.sense_id,
      removable: !removalReason, removalReason };
  }).sort((a, b) => a.word.localeCompare(b.word, "en-GB") || a.link.sense_id.localeCompare(b.link.sense_id)
    || a.link.component_part_id.localeCompare(b.link.component_part_id));
  // These remain provenance references, never silently promoted to current exact-meaning members.
  const legacyIds = [...new Set((legacy.data ?? []).filter((row: any) =>
    index.some(f => f.family_key === row.family_key && f.revision === row.revision)).map((row: any) => row.canonical_word_id))] as string[];
  const [retiredForms,presentForms]=await Promise.all([loadNativeFamilyDispositionLinks(db,{families:sources}),loadNativePresentFormLinks(db,{families:sources})]);
  const nativeForms=[...new Map([...presentForms,...retiredForms].map(link=>[JSON.stringify([link.wordId,link.senseId,link.targetFamilyKey,link.grammaticalForm]),link])).values()].filter(l=>l.targetFamilyKey===family.family_key||l.familyKey===family.family_key);
  const legacyMembers = legacyIds.filter(id => !nativeForms.some(l=>l.wordId===id) && words.has(id) && !members.some(member => member.link.canonical_word_id === id))
    .map(id => ({ wordId: id, word: words.get(id)! })).sort((a, b) => a.word.localeCompare(b.word, "en-GB"));
  const taskColumns = "id,canonical_word_id,sense_id,component_part_id,micro_skill_key,confirmed_family_key,status,detail,family_resolved";
  const scopedTasks = await Promise.all([
    wordIds.length ? allRows<any>(() => db.from("teaching_dictionary_family_dependencies").select(taskColumns)
      .eq("environment_key", environment).in("canonical_word_id", wordIds).order("id")) : Promise.resolve([]),
    allRows<any>(() => db.from("teaching_dictionary_family_dependencies").select(taskColumns)
      .eq("environment_key", environment).in("confirmed_family_key", sources).order("id")),
  ]);
  const taskRows = [...new Map(scopedTasks.flat().map(row => [row.id, row])).values()];
  const candidates = taskRows.filter(task => task.confirmed_family_key ? sources.includes(task.confirmed_family_key)
    : links.some(link => link.canonical_word_id === task.canonical_word_id && link.sense_id === task.sense_id
      && link.component_part_id === task.component_part_id
      && new Set(allLinks.filter(other => other.canonical_word_id === link.canonical_word_id && other.sense_id === link.sense_id
        && other.component_part_id === link.component_part_id).map(other => other.canonical_family_key)).size === 1));
  const skills = [...new Set(candidates.map(task => task.micro_skill_key))] as string[];
  const [skillRows, exclusions] = await Promise.all([
    skills.length ? db.from("micro_skill_catalog").select("micro_skill_key,display_name").in("micro_skill_key", skills)
      : Promise.resolve({ data: [], error: null }),
    Promise.all(skills.map(async skill => [skill, await loadLessonDeassignments(db, environment, skill, { forReview: true })] as const)),
  ]);
  if (skillRows.error) throw new Error("Lesson names could not load.");
  const names = new Map((skillRows.data ?? []).map(row => [row.micro_skill_key, row.display_name]));
  const extraWordIds = [...new Set(candidates.map(task => task.canonical_word_id).filter(id => !words.has(id)))] as string[];
  if (extraWordIds.length) {
    const extraWords = await db.from("canonical_teaching_dictionary_words").select("id,display_word").in("id", extraWordIds);
    if (extraWords.error) throw new Error("Saved task word names could not load.");
    for (const word of extraWords.data ?? []) words.set(word.id, word.display_word);
  }
  const excluded = new Map(exclusions);
  // A changed disposition must stay navigable so the admin can re-review it.
  let retainedFamilyKey: string | null = null;
  if (family.review_status === "retired") {
    try { retainedFamilyKey = await reviewedRetiredFamilyTarget(db, key); } catch { /* History remains readable; strict workbook reads still fail closed. */ }
  }
  const disposition = family.review_status === "retired" ? await db.from("teaching_dictionary_family_disposition_versions").select("mappings").eq("family_key",key).order("version",{ascending:false}).limit(1).maybeSingle() : {data:null,error:null};
  if(disposition.error)throw Error("The older-key review could not load.");
  const targetKeys=new Set<string>((disposition.data?.mappings??[]).map((m:{targetFamilyKey:string})=>m.targetFamilyKey));
  const retainedFamilies=index.filter(f=>f.is_current_family&&targetKeys.has(f.family_key)).map(f=>({key:f.family_key,meaning:f.base_meaning,base:f.base_lemma}));
  const reviews = process.env.ADLE_FAMILY_REVIEW_CONTROLS === "enabled"
    ? await db.from("teaching_dictionary_family_admin_reviews").select("request_id,action,reason,reviewed_at")
      .in("family_key", sources).order("reviewed_at", { ascending: false }).limit(30)
    : { data: [], error: null };
  if (reviews.error) throw Error("The family review history could not load. Refresh and retry.");
  return { family, members, legacyMembers, nativeForms, retainedFamilyKey, retainedFamilies,
    reviews: (reviews.data ?? []).map(row => ({ requestId: row.request_id, action: row.action, reason: row.reason, at: row.reviewed_at })), tasks: candidates.filter(task => !excluded.get(task.micro_skill_key)?.has(task.canonical_word_id))
    .map(task => ({ id: task.id, skillKey: task.micro_skill_key, lesson: names.get(task.micro_skill_key) ?? task.micro_skill_key,
      word: words.get(task.canonical_word_id) ?? "Dictionary word", wordId: task.canonical_word_id, senseId: task.sense_id,
      detail: task.detail, status: task.status, familyResolved: task.family_resolved })),
    history: revisions.filter(row => row.family_key !== family.family_key || row.revision !== family.revision)
      .map(row => ({ familyKey: row.family_key, revision: row.revision, meaning: row.base_meaning, status: row.review_status,
        label: `Earlier ${row.base_lemma} family` })) };
}
