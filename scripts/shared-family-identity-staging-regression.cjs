/* Disposable staging transactions only; --install-in-rollback tests unapplied DDL. */
const fs = require('node:fs');
const assert = require('node:assert/strict');
const {parseEnv} = require('node:util');
const {randomUUID, createHash} = require('node:crypto');
const {Client} = require('pg');
const env = parseEnv(fs.readFileSync('.env.staging.local', 'utf8'));
assert.equal(env.NEXT_PUBLIC_SUPABASE_URL, 'https://qkpjbajicacbrphthibk.supabase.co');
assert(env.SUPABASE_STAGING_DB_URL?.includes('qkpjbajicacbrphthibk'));
const db = new Client({connectionString:env.SUPABASE_STAGING_DB_URL, statement_timeout:30000});
const actor = env.STAGING_ADMIN_USER_ID;
const source = 'Rollback-only shared family identity regression';
const hash = value => createHash('sha256').update(value).digest('hex');
const migration = 'supabase/migrations/20261230091024_shared_reviewed_family_identity.sql';
const checks = [];

(async () => {
  await db.connect();
  try {
    await db.query('begin');
    await db.query('set local jit=off');
    if (process.argv.includes('--install-in-rollback')) {
      const sql = fs.readFileSync(migration,'utf8').replace(/^begin;\s*/i,'').replace(/commit;\s*$/i,'');
      await db.query(sql);
    }
    const q = async (sql,args) => (await db.query(sql,args)).rows;
    const rejects = async (action,pattern) => {
      await db.query('savepoint negative');
      await assert.rejects(action,pattern);
      await db.query('rollback to savepoint negative');
      await db.query('release savepoint negative');
    };
    const [actual] = await q(`select f.*,m.id morphology_id,m.morphology_parts from
      (select * from teaching_dictionary_families_with_current_meaning where family_key='actual_adjective_base_family' order by revision desc limit 1) f
      join teaching_dictionary_current_sense_morphology m on (m.canonical_word_id,m.sense_id)=(f.canonical_base_word_id,f.canonical_base_sense_id)`);
    assert(actual?.is_current_family);
    const ensure = async (word,sense,part,relationship='free_base',baseWord=word,baseSense=sense) =>
      (await q('select create_reviewed_free_base_family_from_sense($1,$2,$3,$4,$5,$6,$7,$8,$9) family',
        [randomUUID(),baseWord,baseSense,word,sense,part,relationship,actor,source]))[0].family;
    const [beforeRetry]=await q('select count(*)::int n from teaching_dictionary_sense_family_membership_events');
    assert.equal(await ensure(actual.canonical_base_word_id,actual.canonical_base_sense_id,actual.morphology_parts[0].id), actual.family_key);
    assert.equal(await ensure(actual.canonical_base_word_id,actual.canonical_base_sense_id,actual.morphology_parts[0].id), actual.family_key);
    assert.deepEqual((await q('select count(*)::int n from teaching_dictionary_sense_family_membership_events'))[0],beforeRetry);
    checks.push('Existing reviewed family is reused on repeated native creation');

    const newWord = randomUUID();
    const form = 'zzfamily' + randomUUID().replaceAll('-','').slice(0,10);
    await q(`insert into canonical_teaching_dictionary_words
      (id,import_batch_id,row_status,source_sheet,source_row_number,source_row_hash,word_key,
       normalised_word,display_word,dialect_code,frequency_band,age_band,complexity_band,
       source_category,source_name,source_use_note,confidence,review_status)
      select $1,import_batch_id,'active','staging rollback proof',2,$2,$3,$3,$3,'en-GB',
        frequency_band,age_band,complexity_band,'internal_authored','staging rollback proof',
        'transaction rollback proof','high','approved_for_first_exposure'
      from canonical_teaching_dictionary_words where id=$4`,[newWord,hash(form),form,actual.canonical_base_word_id]);
    const senseSet = {pronunciations:[{id:'p',ipa:'/tɛst/',spokenSyllableCount:1,stressPattern:'stressed'}],senses:[{id:'meaning',partOfSpeech:'noun',definition:'A disposable test item.',pronunciationId:'p'}]};
    await q('insert into teaching_dictionary_reviewed_sense_sets(canonical_word_id,sense_set,reviewed_by) values($1,$2,$3)',[newWord,JSON.stringify(senseSet),actor]);
    const parts=[{id:'base',kind:'base',sourceText:form,surfaceText:form,gloss:senseSet.senses[0].definition,displayRange:{start:0,end:form.length}}];
    await q('select approve_teaching_dictionary_word_parts($1,$2,$3,$4,$5,$6,$7,$8)',[randomUUID(),newWord,'meaning',JSON.stringify(parts),'[]','[]',`${form} → ${form}`,actor]);
    const key=await ensure(newWord,'meaning','base');
    assert.equal(await ensure(newWord,'meaning','base'),key);
    const [m]=await q('select id from teaching_dictionary_current_sense_morphology where canonical_word_id=$1 and sense_id=$2',[newWord,'meaning']);
    const [legacy]=await q('select create_reviewed_lexical_free_base_family_for_sense($1,$2,$2,$3,$3,$4,$4,$5,$6,$7,$8,$7) family',
      [randomUUID(),newWord,m.id,'meaning','base','free_base',source,actor]);
    assert.equal(legacy.family,key);
    assert.equal((await q('select count(distinct family_key)::int n from canonical_teaching_dictionary_lexical_base_families where canonical_base_word_id=$1',[newWord]))[0].n,1);
    checks.push('New native/suggestion calls converge on one family key');
    assert.equal((await q("select review_plural_complete_noun_base_family($1,'meaning',null,$2,$3,'staging') family",[newWord,actor,source]))[0].family,key);
    checks.push('Complete noun adapter reuses the exact same identity');
    const [oldMorph]=await q(`insert into canonical_teaching_dictionary_word_morphology
      (import_batch_id,canonical_word_id,source_sheet,source_row_number,source_row_hash,
       morphology_parts,morphology_joins,morphology_transformations,word_sum,analysis_status,
       source_category,source_name,source_use_note,confidence,review_status,reviewed_by,reviewed_at)
      select import_batch_id,$1,'staging rollback proof',2,$2,$3,'[]','[]',$4,'approved',
        'internal_authored','staging rollback proof','transaction rollback proof','high','approved_for_first_exposure',$5,now()
      from canonical_teaching_dictionary_word_morphology where row_status='active' limit 1 returning id`,
      [newWord,hash(form+':global'),JSON.stringify(parts),`${form} → ${form}`,actor]);
    await rejects(()=>q('select create_reviewed_lexical_free_base_family($1,$1,$2,$2,$3,$3,$4,$5,$5,$6,$7,$6)',
      [newWord,oldMorph.id,'noun','free_base',senseSet.senses[0].definition,source,actor]),/FAMILY_IDENTITY_EXISTING_FAMILY_REQUIRED/);
    checks.push('Old compatibility constructor cannot create a parallel edition');
    await rejects(()=>q("select resolve_reviewed_family_identity_v1($1,'meaning','bound_root')",[newWord]),/FAMILY_IDENTITY_KIND_CONFLICT/);
    await rejects(()=>q('select create_reviewed_lexical_free_base_family_for_sense($1,$2,$2,$3,$3,$4,$4,$5,$6,$7,$8,$7) family',
      [randomUUID(),newWord,randomUUID(),'meaning','base','free_base',source,actor]),/SENSE_FAMILY_COMPONENT_INVALID|FAMILY_IDENTITY_FACTS_CHANGED/);
    checks.push('Kind mismatch and stale morphology rejected');

    await db.query('savepoint competing_identity');
    const otherKey=form+'_noun_base_family';
    await q(`insert into canonical_teaching_dictionary_lexical_base_families
      (family_key,revision,base_lemma,base_part_of_speech,base_kind,canonical_base_word_id,
       base_meaning,source_reference,review_status,reviewed_by,reviewed_at,approval_reference,semantic_fingerprint)
      select $1,1,base_lemma,base_part_of_speech,base_kind,canonical_base_word_id,
        base_meaning,source_reference,review_status,reviewed_by,reviewed_at,approval_reference,semantic_fingerprint
      from canonical_teaching_dictionary_lexical_base_families where family_key=$2`,[otherKey,key]);
    await q('insert into teaching_dictionary_legacy_family_sense_anchors(family_key,canonical_word_id,sense_id,reviewed_by,source_reference) values($1,$2,$3,$4,$5)',[otherKey,newWord,'meaning',actor,source]);
    await rejects(()=>q("select resolve_reviewed_family_identity_v1($1,'meaning','free_base')",[newWord]),/FAMILY_IDENTITY_CONFLICT/);
    await db.query('rollback to savepoint competing_identity');
    await db.query('release savepoint competing_identity');
    checks.push('Competing current keys are rejected instead of choosing the first');

    await db.query('savepoint different_meaning_id');
    const second=structuredClone(senseSet);second.senses.push({...second.senses[0],id:'another-meaning'});
    await q('update teaching_dictionary_reviewed_sense_sets set sense_set=$2 where canonical_word_id=$1',[newWord,JSON.stringify(second)]);
    await rejects(()=>q("select resolve_reviewed_family_identity_v1($1,'another-meaning','free_base')",[newWord]),/FAMILY_IDENTITY_MEANING_REVIEW_REQUIRED/);
    await db.query('rollback to savepoint different_meaning_id');
    await db.query('release savepoint different_meaning_id');
    checks.push('Identical wording with another meaning ID requires explicit equivalence review');

    await db.query('savepoint legacy_meaning_review');
    const otherSense=structuredClone(senseSet);
    otherSense.senses.push({...otherSense.senses[0],id:'distinct-meaning',definition:'A different reviewed meaning.'});
    await q('update teaching_dictionary_reviewed_sense_sets set sense_set=$2 where canonical_word_id=$1',[newWord,JSON.stringify(otherSense)]);
    assert.equal((await q("select resolve_reviewed_family_identity_v1($1,'distinct-meaning','free_base') family",[newWord]))[0].family,null);
    await q(`insert into canonical_teaching_dictionary_lexical_base_families
      (family_key,revision,base_lemma,base_part_of_speech,base_kind,canonical_base_word_id,
       base_meaning,source_reference,review_status,reviewed_by,reviewed_at,approval_reference,semantic_fingerprint)
      select $1,1,base_lemma,base_part_of_speech,base_kind,canonical_base_word_id,
        'An older differently worded description.',source_reference,review_status,reviewed_by,reviewed_at,approval_reference,semantic_fingerprint
      from canonical_teaching_dictionary_lexical_base_families where family_key=$2`,[otherKey,key]);
    await rejects(()=>q("select resolve_reviewed_family_identity_v1($1,'distinct-meaning','free_base')",[newWord]),/FAMILY_IDENTITY_MEANING_REVIEW_REQUIRED/);
    await db.query('rollback to savepoint legacy_meaning_review');
    await db.query('release savepoint legacy_meaning_review');
    checks.push('Unanchored older wording requires meaning review; an anchored distinct meaning still permits a separate family');
    await db.query('savepoint removed_anchor_review');
    const replacedSense=structuredClone(senseSet);
    replacedSense.senses=[{...replacedSense.senses[0],id:'replacement',definition:'A replacement reviewed meaning.'}];
    await q('update teaching_dictionary_reviewed_sense_sets set sense_set=$2 where canonical_word_id=$1',[newWord,JSON.stringify(replacedSense)]);
    await rejects(()=>q("select resolve_reviewed_family_identity_v1($1,'replacement','free_base')",[newWord]),/FAMILY_IDENTITY_MEANING_REVIEW_REQUIRED/);
    await db.query('rollback to savepoint removed_anchor_review');
    await db.query('release savepoint removed_anchor_review');
    checks.push('An anchor whose meaning was removed requires review before another edition');

    const [root]=await q(`select distinct on(f.family_key) f.* from teaching_dictionary_families_with_current_meaning f
      where f.base_lemma='port' and f.base_kind='bound_root' and f.is_current_family and f.review_status='approved' order by f.family_key,f.revision desc`);
    assert(root);
    assert.equal((await q("select create_reviewed_root_family_from_entry($1,$2,'Latin','not_applicable',null,$3) family",
      [root.canonical_base_word_id,root.canonical_base_sense_id,actor]))[0].family,root.family_key);
    checks.push('Root path reuses its current identity');
    const [cry]=await q("select resolve_reviewed_family_identity_v1($1,'review','free_base') family",['eb2eac94-e63a-5b49-ba7b-0d6e90848daf']);
    assert.equal(cry.family,'cry_verb_y_ed_base_cry_verb_1_base_family');
    checks.push('Recorded meaning equivalence resolves an older Cry meaning to its reviewed successor');
    const [stop]=await q(`select distinct on(f.family_key) f.* from teaching_dictionary_families_with_current_meaning f
      where f.base_lemma='stop' and f.is_current_family and f.review_status='approved' and f.canonical_base_sense_id is not null order by f.family_key,f.revision desc`);
    assert.equal((await q('select review_complete_verb_base_family($1,$2,null,$3,$4) family',
      [stop.canonical_base_word_id,stop.canonical_base_sense_id,actor,source]))[0].family,stop.family_key);
    checks.push('Complete verb adapter reuses its current identity');

    const [grants]=await q(`select has_function_privilege('anon','resolve_reviewed_family_identity_v1(uuid,text,text)','execute') anon,
      has_function_privilege('authenticated','resolve_reviewed_family_identity_v1(uuid,text,text)','execute') authenticated,
      has_function_privilege('service_role','resolve_reviewed_family_identity_v1(uuid,text,text)','execute') service`);
    assert.deepEqual(grants,{anon:false,authenticated:false,service:true});
    checks.push('Resolver is service-role-only');
    await db.query('rollback');
    assert.equal((await q('select count(*)::int n from canonical_teaching_dictionary_words where id=$1',[newWord]))[0].n,0);
    console.log(JSON.stringify({project:'qkpjbajicacbrphthibk',rolledBack:true,checks},null,2));
  } finally { await db.query('rollback').catch(()=>{}); await db.end(); }
})().catch(error=>{ console.error(JSON.stringify({error:error.message,completed:checks})); process.exitCode=1; });
