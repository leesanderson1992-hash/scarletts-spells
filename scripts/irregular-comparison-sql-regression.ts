/** Native functions in disposable in-memory PostgreSQL; no staging or Production connection. */
import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";
import {resolve,delimiter} from "node:path";
import {createRequire} from "node:module";
import {fingerprintSnapshotValue} from "../lib/adle/composable-lesson/canonical-fingerprint";
import {irregularFixture} from "./irregular-comparison-regression";
import {IRREGULAR_COMPARISON_SKILL as skill} from "../lib/adle/inflection/irregular";
import {irregularBootstrapPackage} from "../lib/teaching-dictionary-manager/comparative-bootstrap";
import {buildGovernedPackage} from "../lib/teaching-dictionary-manager/governed-package";
async function main() {
  const require = createRequire(import.meta.url);
  const root = process.env.PATH?.split(delimiter).map(p => resolve(p, "../@electric-sql/pglite")).find(p => existsSync(p));
  if (!root) throw new Error("Run with: npx --package=@electric-sql/pglite --package=tsx -c 'tsx scripts/adle-comparative-sql-regression.ts'");
  const { PGlite } = require(root);
  const { pgcrypto } = require(resolve(root, "dist/contrib/pgcrypto.cjs"));
  const db = new PGlite({ extensions: { pgcrypto } });
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role;
      create schema extensions; create extension pgcrypto with schema extensions;
      create table micro_skill_catalog(micro_skill_key text primary key);
      create table canonical_teaching_dictionary_words(id uuid primary key,display_word text,dialect_code text,row_status text,review_status text);
      create table adle_curriculum_dependency_authorities(id uuid primary key default gen_random_uuid(),authority_key text,authority_type text,schema_version int,source_classification text,manifest_file_sha256 text,authority_manifest jsonb,authority_manifest_sha256 text,semantic_projection jsonb,semantic_fingerprint text,source_provenance jsonb,approval_refs jsonb,published_by text,unique(authority_type,authority_key),constraint adle_curriculum_dependency_authorities_type_check check(true));
      create table adle_curriculum_release_manifests(id uuid primary key default gen_random_uuid(),release_key text unique,schema_version int,manifest_file_sha256 text,manifest_payload jsonb,release_manifest_sha256 text,dependency_fingerprint text,route_id text,route_version text,activation_route_key text,payload_version int,approval_refs jsonb,published_by text);
      create table adle_curriculum_release_dependencies(release_manifest_id uuid,micro_skill_key text,authority_type text,authority_key text,authority_schema_version int,semantic_fingerprint text,authority_id uuid,constraint adle_curriculum_release_dependencies_type_check check(true));
      create table adle_route_activation_revisions(id uuid primary key,route_id text,route_version text,micro_skill_key text,release_manifest_id uuid);
      create table daily_assignments(id uuid primary key default gen_random_uuid(),child_id uuid,parent_user_id uuid,assignment_date date,title text,status text,target_words text[],review_words text[],assignment_generation_source text,lesson_route_metadata jsonb,compiled_lesson_snapshot jsonb,compiled_review_snapshot jsonb);
      create table adle_today_session_orchestrations(daily_assignment_id uuid primary key,child_id uuid,parent_user_id uuid,assignment_date date,major_stage text,review_generation_status text,specialist_generation_status text,specialist_started_at timestamptz);
      create table assignment_items(id uuid primary key default gen_random_uuid(),daily_assignment_id uuid,child_id uuid,parent_user_id uuid,domain_module text,item_type text,source_type text,source_entity_id text,template_key text,target_word text,position int,status text,prompt_data jsonb,metadata jsonb);
      create table children(id uuid,parent_user_id uuid,is_archived boolean);
      create table adle_learning_items(id uuid,child_id uuid,canonical_word_id uuid,micro_skill_key text,row_status text,item_status text,source_kind text,reteach_priority boolean,ejected_on date,updated_at timestamptz);
      create table adle_specialist_stage_checkpoints(daily_assignment_id uuid primary key,adapter_key text,checkpoint_schema_version text,checkpoint_payload jsonb,completed_at timestamptz);
      create function prevent_adle_release_authority_mutation() returns trigger language plpgsql as $$begin raise exception 'immutable'; end$$;
      create function adle_lesson_route_metadata_is_valid_v2(jsonb) returns boolean language sql as $$select true$$;
      create function adle_release_activation_allows_child_v2(uuid,uuid) returns boolean language sql as $$select true$$;
      create function adle_route_activation_revision_is_current_v2(uuid,uuid,text,text) returns boolean language sql as $$select true$$;
      create function append_adle_specialist_stage_r6(uuid,jsonb,jsonb,jsonb,jsonb) returns jsonb language sql as $$select '{}'::jsonb$$;
      create table adle_review_bundles(id uuid,child_id uuid,source_ref text,interval_index int,next_due_on date,schedule_policy_version text,bundle_status text,row_status text);
      create table adle_review_schedule_words(id uuid default gen_random_uuid(),child_id uuid,canonical_word_id uuid,bundle_id uuid,membership_status text,catch_up_stage int,next_retest_due_on date,failed_review_on date,pre_retirement_check_due_on date,last_28_day_review_on date,reteach_cycle_count int,taught_on date,row_status text,updated_at timestamptz);
      create table adle_review_schedule_word_routes(schedule_word_id uuid,learning_item_id uuid,micro_skill_key text,attached_on date,attachment_ordinal int,row_status text);
      create table adle_taught_word_history(child_id uuid,canonical_word_id uuid,event_kind text,occurred_on date,source_ref text,row_status text,attempt_text text);
      create table adle_assignment_attempt_events(id uuid default gen_random_uuid(),child_id uuid,parent_user_id uuid,daily_assignment_id uuid,assignment_item_id uuid,canonical_word_id uuid,micro_skill_key text,section_key text,template_key text,target_word text,attempt_text text,is_correct boolean,attempt_kind text,evidence_class text,source_ref text,unique(assignment_item_id,attempt_kind,source_ref));
      create table adle_assignment_attempt_event_routes(attempt_event_id uuid,learning_item_id uuid,micro_skill_key text,unique(attempt_event_id,learning_item_id));
      create table adle_child_learning_reflections(child_id uuid,parent_user_id uuid,daily_assignment_id uuid,micro_skill_key text,content_version text,prompt_key text,prompt_text text,reflection_text text,updated_at timestamptz,unique(daily_assignment_id,prompt_key));
    `);
    const foundation = readFileSync("supabase/migrations/20260809140000_add_adle_release_authority_foundation.sql", "utf8");
    await db.exec(foundation.slice(foundation.indexOf("create or replace function public.adle_canonical_json_text_v1"), foundation.indexOf("revoke all on function public.adle_canonical_json_text_v1")));
    await db.exec("create function adle_generic_snapshot_json_sha256_v1(jsonb) returns text language sql as $$select adle_canonical_json_sha256_v1($1)$$;");
    for (const name of ["adle_generic_lesson_snapshot_is_structurally_valid_v2", "adle_generic_lesson_snapshot_is_structurally_valid_v3", "adle_specialist_lesson_snapshot_is_structurally_valid_v3", "adle_dynamic_affix_specialist_snapshot_is_structurally_valid_v3", "adle_prefix_base_specialist_snapshot_is_structurally_valid_v3"]) await db.exec(`create function ${name}(jsonb) returns boolean language sql as $$select true$$;`);
    await db.exec(readFileSync("supabase/migrations/20260930120000_add_comparative_superlative_adle_v1.sql", "utf8"));
    await db.exec(readFileSync("supabase/migrations/20260930121000_add_comparative_superlative_finish_v1.sql", "utf8"));
    await db.exec(readFileSync("supabase/migrations/20261002110000_comparative_four_question_sequence.sql", "utf8"));
    await db.exec(readFileSync("supabase/migrations/20261213210000_comparative_single_target_practice.sql", "utf8"));

    await db.exec(readFileSync("supabase/migrations/20261215165204_comparative_canonical_families.sql", "utf8"));
    // Native row types allow the unaltered launch functions to compile; none is called in this capability test.
    await db.exec(`
      create table adle_route_activation_heads(environment_key text,route_id text,route_version text,micro_skill_key text,current_revision_id uuid);
      alter table adle_route_activation_revisions add column activation_status text;
      create table teaching_dictionary_route_content_versions(id uuid,draft_id uuid,route_id text,micro_skill_key text,canonical_word_id uuid,content jsonb,published_at timestamptz);
      create table teaching_dictionary_manager_drafts(id uuid,payload jsonb,canonical_word_id uuid);
      create table teaching_dictionary_lesson_launches(id uuid,route_id text,micro_skill_key text,content_version_ids uuid[],preflight_fingerprint text,previous_profile_id uuid,published_profile_id uuid,dictionary_before jsonb,published_by uuid,compiler_witnesses jsonb,previous_activation_revision_id uuid,published_activation_revision_id uuid,environment_key text,published_at timestamptz);
    `);
    const functionSql=(file:string,name:string) => {
      const text=readFileSync(file,"utf8"), start=text.indexOf(`create or replace function public.${name}(`);
      return text.slice(start,text.indexOf("end $$;",start)+7);
    };
    const memberSource=readFileSync("supabase/migrations/20261015160000_scope_native_group_compiler_witnesses.sql","utf8");
    await db.exec(memberSource.slice(memberSource.indexOf("create function public.teaching_dictionary_package_required_member_ids"), memberSource.indexOf("revoke all on function")));
    await db.exec(functionSql("supabase/migrations/20261015160000_scope_native_group_compiler_witnesses.sql","launch_teaching_dictionary_governed_package_v1"));
    await db.exec(functionSql("supabase/migrations/20261015152000_teaching_dictionary_governed_launch.sql","rollback_teaching_dictionary_launch_v2"));
    await db.exec(readFileSync("supabase/migrations/20261219100000_irregular_comparison_workbook_activity_support.sql","utf8"));
    await db.exec(readFileSync("supabase/migrations/20261218233922_restrict_comparative_native_publish_permissions.sql","utf8"));
    const grants=await db.query("select has_function_privilege('anon','publish_adle_comparative_package_v1(jsonb,text,text)','execute') anon,has_function_privilege('authenticated','launch_teaching_dictionary_governed_package_v1(text,text,uuid[],jsonb,text,uuid,text,text,uuid,jsonb)','execute') authenticated,has_function_privilege('service_role','publish_adle_comparative_package_v1(jsonb,text,text)','execute') service");
    assert.deepEqual(grants.rows[0],{anon:false,authenticated:false,service:true});
    const families=["good","bad","many","far"].map(base => irregularFixture(base));
    await db.query("insert into micro_skill_catalog values($1)",[skill]);
    for (const f of families) {
      const valid=(await db.query("select adle_degree_family_valid_v1($1) ok",[f])).rows[0].ok;
      if(!valid) {
        const original=(await db.query("select pg_get_functiondef('adle_degree_family_valid_v1(jsonb)'::regprocedure) body")).rows[0].body;
        let index=0;
        const debug=original.replaceAll("adle_degree_family_valid_v1", "debug_irregular_family").replace("exception when others then return false;", "").replaceAll("return false;", () => `raise exception 'debug return ${++index}';`);
        await db.exec(debug); await db.query("select debug_irregular_family($1)",[f]);
      }
      assert.equal(valid,true);
      for(const w of [...f.words,...(f.supportingWords??[])]) await db.query("insert into canonical_teaching_dictionary_words values($1,$2,'en-GB','active','approved_for_first_exposure')",[w.canonicalWordId,w.word]);
    }
    const broken=structuredClone(families[2]);delete broken.supportingWords;
    assert.equal((await db.query("select adle_degree_family_valid_v1($1) ok",[broken])).rows[0].ok,false);
    const wrong=structuredClone(families[0]);wrong.transformations[0].ending="er";
    assert.equal((await db.query("select adle_degree_family_valid_v1($1) ok",[wrong])).rows[0].ok,false);
    const seed=irregularBootstrapPackage(families);
    seed.manifest.approvalRefs=["synthetic-reviewed-fixture"];
    const pkg=buildGovernedPackage({routeId:"comparative_superlative_word_lab",...seed,candidates:[]}).package!;
    assert.equal((await db.query("select cardinality(teaching_dictionary_package_required_member_ids($1,$2)) n",[pkg,skill])).rows[0].n,15);
    const result=await db.query("select publish_adle_comparative_package_v1($1,$2,'synthetic-only') id",[pkg,fingerprintSnapshotValue(pkg)]);
    const retry=await db.query("select publish_adle_comparative_package_v1($1,$2,'synthetic-only') id",[pkg,fingerprintSnapshotValue(pkg)]);
    assert.equal(result.rows[0].id,retry.rows[0].id);
    assert.equal((await db.query("select count(*)::integer n from adle_route_activation_heads")).rows[0].n,0);
    assert.equal((await db.query("select count(*)::integer n from canonical_teaching_dictionary_adjective_families_v1")).rows[0].n,4);
    const badPackage=structuredClone(pkg);
    badPackage.authorities.find(a => a.authorityType === "teaching_dictionary_closure").semanticProjection.supportingWords=[];
    for(const a of badPackage.authorities) a.semanticFingerprint=fingerprintSnapshotValue(a.semanticProjection);
    const body={schemaVersion:badPackage.schemaVersion,activation:badPackage.activation,manifest:badPackage.manifest,authorities:badPackage.authorities};badPackage.packageSha256=fingerprintSnapshotValue(body);
    await assert.rejects(() => db.query("select publish_adle_comparative_package_v1($1,$2,'synthetic-only')",[badPackage,fingerprintSnapshotValue(badPackage)]));
    console.log("Irregular comparison native SQL: capability migration compiled; approved four-group publish/retry and support closure guards passed; no activation created (in-memory only).");
  } finally {await db.close();}
}
void main().catch(error => { console.error(error.message); process.exitCode=1; });
