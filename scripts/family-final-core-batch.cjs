/* Owner-approved Dictionary work. Rehearse first; no lesson admission is created. */
const fs=require('fs'),a=require('assert/strict'),{Client}=require('pg'),{randomUUID,createHash}=require('crypto');
const common=require('./helpers/family-batch-release/common.cjs'),environment=process.argv[2],mode=process.argv[3];
a(['staging','production'].includes(environment));a(['rehearse','apply','verify'].includes(mode));
const D='outputs/adle-family-alignment/final-fifteen-20270101/',source=JSON.parse(fs.readFileSync(D+'production-inventory.private.json'));
const rawSource=JSON.parse(fs.readFileSync('outputs/adle-family-alignment/remaining-twenty-six-20270101/production-inventory.private.json'));
const env=environment==='production'?common.env:require('util').parseEnv(fs.readFileSync('.env.staging.local','utf8'));
a.equal(env.NEXT_PUBLIC_SUPABASE_URL,'https://'+(environment==='production'?'wwohrqtunajrbwxyssjf':'qkpjbajicacbrphthibk')+'.supabase.co');
const pg=new Client({connectionString:environment==='production'?env.SUPABASE_PRODUCTION_DB_URL_POOLER_SHARED:env.SUPABASE_STAGING_DB_URL,connectionTimeoutMillis:20000,statement_timeout:60000,query_timeout:90000,keepAlive:true});
pg.on('error',e=>console.error('Connection interrupted:',e.code));
const q=async(s,p)=>{try{return(await pg.query(s,p)).rows;}catch(e){e.message+=' ['+s.slice(0,110)+']';if(/read timeout|connection terminated/i.test(e.message))pg.connection?.stream?.destroy();throw e;}},actor=environment==='production'?common.actor:env.STAGING_ADMIN_USER_ID;
const plain=x=>JSON.parse(JSON.stringify(x)),hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const state=require(environment==='production'?'./helpers/family-batch-release/state.cjs':'./helpers/admin-family-review/state.cjs');
const reference='Owner approved Auto, Cycle, Log and Your recommendations on 2027-01-01 and autonomous technical releases. Current named review; preserve older workbook identities, precise meanings, component roles, lessons and levelling. No word-skill or lesson-content assignment.';
const word=name=>source.words.find(w=>w.normalised_word===name),sid=name=>'family-final:'+name;
const pairs={became:'become',broke:'break',fed:'feed',stole:'steal'};
const batchLabel=process.env.FAMILY_FINAL_BATCH||'core';a(['core','your'].includes(batchLabel));
const selected=process.env.FAMILY_FINAL_WORDS?.split(',')||(batchLabel==='your'?['your']:['auto','cycle',...Object.keys(pairs)]);
a(selected.length>0&&selected.every(n=>['auto','cycle','your',...Object.keys(pairs)].includes(n)));a(batchLabel==='your'?selected.length===1&&selected[0]==='your':!selected.includes('your'));
const receipt=D+environment+'-'+batchLabel+'-'+mode+'.json';
const planFile=D+batchLabel+'-requests.private.json';
if(!fs.existsSync(planFile))fs.writeFileSync(planFile,JSON.stringify({authority:reference,requests:Object.fromEntries(['auto','cycle','your',...Object.keys(pairs)].map(n=>[n,Array.from({length:16},()=>randomUUID())]))}),{mode:0o600,flag:'wx'});
const plan=JSON.parse(fs.readFileSync(planFile));

async function setOf(id){return(await q('select *,reviewed_at::text token from teaching_dictionary_reviewed_sense_sets where canonical_word_id=$1',[id]))[0];}
async function mirror(name){
  const original=word(name);a(original,'Production word missing: '+name);
  let w=(await q("select * from canonical_teaching_dictionary_words where normalised_word=$1 and dialect_code='en-GB' and row_status='active'",[name]))[0];
  if(!w){a.equal(environment,'staging');const template=(await q("select * from canonical_teaching_dictionary_words where normalised_word='actual' and row_status='active' limit 1"))[0];
    w={...original,import_batch_id:template.import_batch_id,source_id:template.source_id,source_sheet:'Owner-authorised final family QA mirror',source_row_hash:hash(['final-family',original.id]),source_use_note:'QA mirror; no learner, assignment or publication'};
    await q('insert into canonical_teaching_dictionary_words select * from jsonb_populate_record(null::canonical_teaching_dictionary_words,$1)',[JSON.stringify(w)]);
  }
  a.equal(w.id,original.id,'Independent staged identity requires its own mapping');
  if(environment==='staging'){
    const prodSet=source.sets.find(s=>s.canonical_word_id===w.id),current=await setOf(w.id);
    if(prodSet&&!current){const analyses=source.morph.filter(m=>m.canonical_word_id===w.id).map(m=>({senseId:m.sense_id,parts:m.morphology_parts,joins:m.morphology_joins,transformations:m.morphology_transformations,wordSum:m.word_sum,requestedSkillKeys:[]}));
      await q('select review_teaching_dictionary_multi_sense_csv($1,$2,null,$3,$4,$5,$6)',[randomUUID(),w.id,JSON.stringify(prodSet.sense_set),JSON.stringify(analyses),actor,reference+' QA mirror of existing reviewed facts.']);}
    for(const raw of rawSource.rawFamilies.filter(f=>f.canonical_base_word_id===w.id&&f.review_status==='approved')){
      if((await q('select 1 from canonical_teaching_dictionary_lexical_base_families where family_key=$1 and revision=$2',[raw.family_key,raw.revision])).length)continue;
      const row={...raw,review_status:'draft',reviewed_by:actor,reviewed_at:new Date().toISOString(),created_at:new Date().toISOString(),source_reference:reference+' QA identity mirror; original source retained in frozen inventory.'};
      await q('insert into canonical_teaching_dictionary_lexical_base_families select * from jsonb_populate_record(null::canonical_teaching_dictionary_lexical_base_families,$1)',[JSON.stringify(row)]);
      if(raw.base_kind==='bound_root'){
        const metadata=JSON.parse(fs.readFileSync(D+'root-metadata.private.json')).find(r=>r.family_key===raw.family_key&&r.revision===raw.revision);a(metadata,'Keep the reviewed root entry with its family');
        await q('insert into canonical_teaching_dictionary_lexical_root_metadata select * from jsonb_populate_record(null::canonical_teaching_dictionary_lexical_root_metadata,$1)',[JSON.stringify({...metadata,reviewed_by:actor,reviewed_at:new Date().toISOString()})]);
      }
      await q("update canonical_teaching_dictionary_lexical_base_families set review_status='approved' where family_key=$1 and revision=$2",[raw.family_key,raw.revision]);
      const reviewed=source.families.find(f=>f.family_key===raw.family_key&&f.revision===raw.revision);
      if(!raw.canonical_base_sense_id&&reviewed?.canonical_base_sense_id){const anchor=(await q('select * from teaching_dictionary_legacy_family_sense_anchors where family_key=$1',[raw.family_key]))[0];if(anchor){a.equal(anchor.canonical_word_id,w.id);a.equal(anchor.sense_id,reviewed.canonical_base_sense_id);}else await q('insert into teaching_dictionary_legacy_family_sense_anchors(family_key,canonical_word_id,sense_id,reviewed_by,source_reference) values($1,$2,$3,$4,$5)',[raw.family_key,w.id,reviewed.canonical_base_sense_id,actor,reference+' QA mirror of the confirmed Production meaning reference.']);}
    }
  }
  return w;
}
function whole(w,sense){return{senseId:sense.id,parts:[{id:'base',kind:'base',sourceText:w.normalised_word,surfaceText:w.display_word,gloss:sense.definition,displayRange:{start:0,end:w.display_word.length}}],joins:[],transformations:[],wordSum:w.normalised_word+' → '+w.display_word,requestedSkillKeys:[]};}
async function meanings(w,added,request){
  const current=await setOf(w.id),next=current?structuredClone(current.sense_set):{senses:[],pronunciations:[]};
  let pronunciation=next.pronunciations.find(p=>p.id===added[0]?.pronunciationId)||next.pronunciations[0];
  if(!pronunciation){const m=source.metadata.find(m=>m.canonical_word_id===w.id&&m.row_status==='active');a(m);pronunciation={id:sid(w.normalised_word+'-uk'),ipa:m.phoneme_hint,spokenSyllableCount:Number(m.syllables),stressPattern:m.stress_pattern};a.equal(pronunciation.stressPattern.split('-').length,pronunciation.spokenSyllableCount);next.pronunciations.push(pronunciation);}
  const morph=await q('select * from teaching_dictionary_current_sense_morphology where canonical_word_id=$1',[w.id]);
  const analyses=morph.map(m=>({senseId:m.sense_id,parts:m.morphology_parts,joins:m.morphology_joins,transformations:m.morphology_transformations,wordSum:m.word_sum,requestedSkillKeys:[]}));
  for(const input of added){const sense={...input,pronunciationId:input.pronunciationId||pronunciation.id},old=next.senses.find(s=>s.id===sense.id);
    if(old)a.deepEqual(old,sense,'Keep independent existing precise meaning');else next.senses.push(sense);
    if(!analyses.some(m=>m.senseId===sense.id))analyses.push(whole(w,sense));
  }
  await q('select review_teaching_dictionary_multi_sense_csv($1,$2,$3,$4,$5,$6,$7)',[request,w.id,current?.token??null,JSON.stringify(next),JSON.stringify(analyses),actor,reference]);
  return added.map(s=>next.senses.find(n=>n.id===s.id));
}
async function core(key,coreMeaning,senses,primary,request,target){
  const action=target?'merge':'keep',payload={coreMeaning,primarySense:primary,senseIds:senses,...(target?{targetFamilyKey:target.key,targetPrimarySense:target.primary}: {})};
  const preview=(await q('select preview_admin_family_review_v1($1,$2,$3,$4) value',[key,action,JSON.stringify(payload),environment]))[0].value;
  a.deepEqual(preview.blocked,[],'Blocked family preview: '+JSON.stringify(preview.blocked));
  await q('select save_admin_family_review_v1($1,$2,$3,$4,$5,$6,$7,$8)',[request,key,action,JSON.stringify(payload),preview.fingerprint,actor,reference,environment]);
}
async function link(w,sense,key,request){const m=(await q('select * from teaching_dictionary_current_sense_morphology where canonical_word_id=$1 and sense_id=$2',[w.id,sense.id]))[0];a(m);const p=m.morphology_parts.find(p=>p.kind==='base'&&p.sourceText===w.normalised_word&&p.surfaceText===w.display_word);a(p);
  await q("select approve_teaching_dictionary_spelling_family_member($1,$2,$3,$4,$5,$6,'free_base',$7)",[request,w.id,sense.id,m.id,key,p.id,actor]);return{wordId:w.id,senseId:sense.id,componentPartId:p.id,targetFamilyKey:key};}
async function disposition(key,mappings,request){const p=(await q('select preview_family_disposition_v2($1,$2) value',[key,JSON.stringify(mappings)]))[0].value;
  return(await q('select review_family_disposition_v2($1,$2,$3,$4,$5,$6,$7) version',[request,key,p.version,JSON.stringify(mappings),actor,reference,p.fingerprint]))[0].version;}
async function auto(){
  const w=await mirror('auto'),r=plan.requests.auto,old='auto_noun_base_family';
  const senses=await meanings(w,[{id:sid('auto-car'),partOfSpeech:'noun',definition:'A car; a short form of automobile.',dictationSentence:'The auto factory made new cars.',dictationTargetTokenIndex:1},{id:sid('auto-automatic'),partOfSpeech:'adjective',definition:'Working automatically, without a person controlling each action.',dictationSentence:'The camera has an auto setting.',dictationTargetTokenIndex:4}],r[0]);
  a.equal((await q('select id from teaching_dictionary_current_sense_family_memberships where family_key=$1',[old])).length,0);
  await q('insert into teaching_dictionary_legacy_family_sense_anchors(family_key,canonical_word_id,sense_id,reviewed_by,source_reference) values($1,$2,$3,$4,$5)',[old,w.id,senses[0].id,actor,reference+' Atomic mixed-key preparation.']);
  const create=async(s,request)=>{const m=(await q('select * from teaching_dictionary_current_sense_morphology where canonical_word_id=$1 and sense_id=$2',[w.id,s.id]))[0];const key=(await q("select create_reviewed_free_base_family_from_sense($1,$2,$3,$2,$3,$4,'free_base',$5,$6) key",[request,w.id,s.id,m.morphology_parts[0].id,actor,reference]))[0].key;return{wordId:w.id,senseId:s.id,componentPartId:m.morphology_parts[0].id,targetFamilyKey:key};};
  const second=await create(senses[1],r[1]);a.notEqual(second.targetFamilyKey,old);await disposition(old,[second],r[2]);const first=await create(senses[0],r[3]);a.notEqual(first.targetFamilyKey,second.targetFamilyKey);
  for(const [n,t]of [first,second].entries())await core(t.targetFamilyKey,senses[n].definition,[senses[n].id],senses[n].id,r[4+n]);
  await disposition(old,[first,second],r[6]);return{word:'auto',wordId:w.id,sourceKey:old,targets:[first,second],kind:'distinct_meanings',noAffixChanges:true};
}
async function cycle(){
  const w=await mirror('cycle'),r=plan.requests.cycle,old='cycle_noun_base_family',target='cycle_verb_cycle_verb_base_family';
  const senses=await meanings(w,[{id:sid('cycle-bicycle'),partOfSpeech:'noun',definition:'A bicycle.',dictationSentence:'Leave your cycle beside the gate.',dictationTargetTokenIndex:2},{id:sid('cycle-series'),partOfSpeech:'noun',definition:'A series of events that repeats in the same order.',dictationSentence:'The seasons follow a yearly cycle.',dictationTargetTokenIndex:5}],r[0]);
  const payloadIds=['cycle-verb',...senses.map(s=>s.id)],meaning='A bicycle or riding it, or a series that goes round and repeats.';
  await core(old,meaning,payloadIds,senses[0].id,r[1],{key:target,primary:'cycle-verb'});
  const targets=[];for(const [n,s]of senses.entries())targets.push(await link(w,s,target,r[2+n]));
  const verb=(await setOf(w.id)).sense_set.senses.find(s=>s.id==='cycle-verb');a(verb);if(!(await q('select id from teaching_dictionary_current_sense_family_memberships where canonical_word_id=$1 and sense_id=$2 and family_key=$3',[w.id,verb.id,target])).length)await link(w,verb,target,r[4]);
  return{word:'cycle',wordId:w.id,sourceKey:old,retainedKey:target,kind:'related_core_merge',targets,rootSenseUnchanged:'cycle-greek-root'};
}
async function your(){
  const w=await mirror('your');await mirror('you');const r=plan.requests.your,key='your_function_word_base_family',parent='you_function_word_base_family',set=await setOf(w.id),sense=set.sense_set.senses.find(s=>s.id==='homophone-your_youre-1');a(sense);
  const old=(await q('select * from teaching_dictionary_current_sense_morphology where canonical_word_id=$1 and sense_id=$2',[w.id,sense.id]))[0];a(old);
  const links=await q('select * from teaching_dictionary_current_sense_family_memberships where canonical_word_id=$1 and sense_id=$2',[w.id,sense.id]);
  for(const l of links){a.equal(l.family_key,parent);await q("select review_teaching_dictionary_sense_family_membership($1,$2,$3,$4,$5,$6,$7,'withdraw',$8,$9)",[r[4],w.id,sense.id,l.sense_morphology_id,l.family_key,l.component_part_id,l.relationship_kind,actor,reference+' Replace the misleading literal suffix-r spelling explanation; retain its approval in History and its You relationship as grammar.']);}
  const parts=source.globalMorph.find(m=>m.canonical_word_id===w.id&&m.row_status==='active').morphology_parts.map((p,n)=>({...p,id:p.id||'part_'+(n+1),displayRange:{start:0,end:w.display_word.length}}));a.equal(parts.length,1);a.equal(parts[0].sourceText,'your');
  await q("select review_teaching_dictionary_sense_morphology($1,$2,$3,'approve',$4,'[]','[]','your → your',$5,$6)",[r[0],w.id,sense.id,JSON.stringify(parts),actor,reference+' Whole-word Your uses the already owner-reviewed global analysis.']);
  const provenance=source.memberships.filter(m=>m.canonical_word_id===w.id&&m.family_key===parent);a.equal(provenance.length,1);
  a.equal((await q('select 1 from teaching_dictionary_grammatical_family_links where family_key=$1 and canonical_word_id=$2',[parent,w.id])).length,0);
  await q("insert into teaching_dictionary_grammatical_family_links(family_key,canonical_word_id,relation_kind,source_memberships,approval_reference) values($1,$2,'grammatical_form',$3,$4)",[parent,w.id,JSON.stringify(provenance),reference+' Current review: Your is possessive of You, without a productive suffix r. Original spelling-link snapshot preserved as provenance.']);
  await core(key,'Belonging to you.',[sense.id],sense.id,r[1]);const target=await link(w,sense,key,r[2]);
  return{word:'your',wordId:w.id,sourceKey:key,retainedKey:key,targets:[target],kind:'whole_word_correction',supersededMorphologyId:old.id,withdrawnLinks:links.map(l=>l.id),grammaticalParent:parent};
}
async function past(name){
  const w=await mirror(name),base=await mirror(pairs[name]),r=plan.requests[name];
  const raw=source.families.find(f=>f.canonical_base_word_id===w.id&&f.is_current_family),target=source.families.find(f=>f.canonical_base_word_id===base.id&&f.is_current_family&&f.base_kind==='free_base');a(raw&&target?.canonical_base_sense_id);
  const example=source.sentences.find(s=>s.canonical_word_id===w.id&&s.row_status==='active');a(example);
  const [sense]=await meanings(w,[{id:sid(name),partOfSpeech:'verb',definition:raw.base_meaning,dictationSentence:example.dictation_sentence,dictationTargetTokenIndex:example.dictation_target_token_index}],r[0]);
  const bs=await setOf(base.id),b=bs?.sense_set.senses.find(s=>s.id===target.canonical_base_sense_id);a(b,'Independently reviewed parent meaning required');
  const facts=async(id,s)=>{const set=await setOf(id),m=(await q('select * from teaching_dictionary_current_sense_morphology where canonical_word_id=$1 and sense_id=$2',[id,s.id]))[0];a(m);return{sense:s,pronunciation:set.sense_set.pronunciations.find(p=>p.id===s.pronunciationId),parts:m.morphology_parts,joins:m.morphology_joins,transformations:m.morphology_transformations,wordSum:m.word_sum};};
  const wf=await facts(w.id,sense),bf=await facts(base.id,b);a.equal(wf.parts.length,1);a.equal(wf.parts[0].sourceText,name);a.equal(wf.transformations.length,0);
  // Dictionary relationship only. The existing lesson writer also creates an
  // irregular-past teaching choice, which this cleanup must not authorise.
  // Use its exact canonical native relation fact shape and fingerprint, then
  // validate it through the existing disposition authority before committing.
  const witness={word:w.id,sense:sense.id,base:base.id,baseSense:b.id,family:target.family_key,wordFacts:wf,baseFacts:bf};
  const fingerprint=(await q('select adle_generic_snapshot_json_sha256_v1($1::jsonb) value',[JSON.stringify(witness)]))[0].value;
  const [relation]=await q("insert into teaching_dictionary_verb_form_versions(canonical_word_id,sense_id,base_word_id,base_sense_id,grammatical_form,family_key,source_fingerprint,word_facts,base_facts,reviewed_by,source_reference) values($1,$2,$3,$4,'simple_past',$5,$6,$7,$8,$9,$10) returning id",[w.id,sense.id,base.id,b.id,target.family_key,fingerprint,JSON.stringify(wf),JSON.stringify(bf),actor,'Owner-authorised current Dictionary-only past-form review: '+name+' → '+pairs[name]+'. Keep immutable source facts and keys; no teaching choice, assignment, or admission.']);
  a.equal((await q('select count(*)::int n from teaching_dictionary_irregular_past_choices where relationship_id=$1',[relation.id]))[0].n,0);
  await q('select family_disposition_facts_v2($1,$2,\'\',$3,$4)',[w.id,sense.id,target.family_key,relation.id]);
  const mapping={wordId:w.id,senseId:sense.id,componentPartId:'',targetFamilyKey:target.family_key,verbFormId:relation.id};await disposition(raw.family_key,[mapping],r[1]);
  return{word:name,wordId:w.id,sourceKey:raw.family_key,retainedKey:target.family_key,targets:[mapping],kind:'grammatical_past',base:pairs[name],noLessonChoiceCreated:true};
}
async function snapshot(){return plain({state:await state.capture(q),reviews:await q("select id,md5(coalesce(compiled_review_snapshot::text,'')) hash from daily_assignments order by id"),choices:await q('select * from teaching_dictionary_irregular_past_choices order by id'),verbForms:await q('select * from teaching_dictionary_verb_form_versions order by id'),grammarRows:await q('select * from teaching_dictionary_grammatical_family_links order by family_key,canonical_word_id')});}
async function sourceGuard(){
  if(environment!=='production')return;
  for(const name of new Set(selected.flatMap(n=>[n,...(pairs[n]?[pairs[n]]:n==='your'?['you']:[])]))){const w=word(name);a(w);a.deepEqual(plain((await q('select * from canonical_teaching_dictionary_words where id=$1',[w.id]))[0]),w,'Word changed since inventory');
    a.deepEqual(plain(await q('select * from teaching_dictionary_families_with_current_meaning where canonical_base_word_id=$1 order by family_key,revision',[w.id])),source.families.filter(f=>f.canonical_base_word_id===w.id),'Family scope changed since inventory: '+name);
    for(const [label,table]of Object.entries({metadata:'canonical_teaching_dictionary_word_metadata',globalMorph:'canonical_teaching_dictionary_word_morphology',sentences:'canonical_teaching_dictionary_dictation_sentences',sets:'teaching_dictionary_reviewed_sense_sets'})){
      const actual=plain(await q('select * from '+table+' where canonical_word_id=$1',[w.id])),expected=source[label].filter(r=>r.canonical_word_id===w.id),sort=rows=>rows.sort((x,y)=>String(x.id??x.canonical_word_id).localeCompare(String(y.id??y.canonical_word_id)));
      a.deepEqual(sort(actual),sort(expected),label+' changed since inventory: '+name);
    }
  }
}
async function affectedReadiness(){
  if(environment!=='production')return null;
  const R=require('./helpers/family-batch-release/readiness.cjs'),baseline=JSON.parse(fs.readFileSync(D+'production-readiness-before.private.json')),ids=new Set(selected.map(n=>word(n).id)),skills=new Set([...source.support,...source.bindings].filter(r=>ids.has(r.canonical_word_id)).map(r=>r.micro_skill_key)),scopes=baseline.scopes.filter(s=>skills.has(s.microSkillKey));
  const rows=await R.capture(pg,scopes,D,'production-'+batchLabel+'-'+mode+'-affected'),prior=baseline.rows.filter(r=>scopes.some(s=>r.routeId===s.routeId&&r.microSkillKey===s.microSkillKey));return R.compare(prior,rows);
}
async function preservation(before,after,results){
  const comparable=structuredClone(before.state),mappings=results.filter(r=>r.kind==='related_core_merge').map(r=>({sourceKeys:[r.sourceKey],familyKey:r.retainedKey,revision:1}));
  const correction=results.find(r=>r.kind==='whole_word_correction');
  if(correction){const old=before.state.facts.teaching_dictionary_current_sense_morphology.find(m=>m.id===correction.supersededMorphologyId),event=(await q('select * from teaching_dictionary_sense_morphology_events where id=$1',[correction.supersededMorphologyId]))[0];
    if(old){a(event);a.deepEqual(plain(event.morphology_parts),old.morphology_parts);comparable.facts.teaching_dictionary_current_sense_morphology=comparable.facts.teaching_dictionary_current_sense_morphology.filter(m=>m.id!==old.id);}
    comparable.facts.teaching_dictionary_current_sense_family_memberships=comparable.facts.teaching_dictionary_current_sense_family_memberships.filter(m=>!correction.withdrawnLinks.includes(m.id));
    const added=after.grammarRows.filter(g=>!before.grammarRows.some(old=>old.family_key===g.family_key&&old.canonical_word_id===g.canonical_word_id));a.equal(added.length,1);a.equal(added[0].canonical_word_id,correction.wordId);a.equal(added[0].family_key,correction.grammaticalParent);a.equal(added[0].relation_kind,'grammatical_form');a.deepEqual(plain(added[0].source_memberships),source.memberships.filter(m=>m.canonical_word_id===correction.wordId&&m.family_key===correction.grammaticalParent));
    a.deepEqual(after.grammarRows.filter(g=>g!==added[0]),before.grammarRows);comparable.protectedData.teaching_dictionary_grammatical_family_links=after.state.protectedData.teaching_dictionary_grammatical_family_links;
  }else if(before.grammarRows)a.deepEqual(after.grammarRows,before.grammarRows);
  const pronunciationNormalisations=[];
  if(results.some(r=>r.word==='cycle'))for(const old of comparable.facts.canonical_teaching_dictionary_word_metadata.filter(m=>m.canonical_word_id===word('cycle').id&&m.row_status==='active')){
    const now=after.state.facts.canonical_teaching_dictionary_word_metadata.find(m=>m.id===old.id);if(now.row_status===old.row_status)continue;
    const active=after.state.facts.canonical_teaching_dictionary_word_metadata.filter(m=>m.canonical_word_id===old.canonical_word_id&&m.row_status==='active');a.equal(active.length,1);
    a.equal(old.phoneme_hint,'/sˈaɪkəl/');a.equal(active[0].phoneme_hint,'/ˈsaɪ.kəl/');a.equal(active[0].stress_pattern,old.stress_pattern);a.equal(active[0].syllables,old.syllables);a.equal(active[0].has_schwa,old.has_schwa);a.equal(now.row_status,'superseded');
    a.equal(old.phoneme_hint.replace(/[ˈˌ./]/g,''),active[0].phoneme_hint.replace(/[ˈˌ./]/g,''));
    old.row_status=now.row_status;old.updated_at=now.updated_at;pronunciationNormalisations.push({word:'cycle',existingModernPronunciationReused:true,phonemesSyllablesAndStressUnchanged:true,oldMetadataRetained:true});
  }
  for(const old of comparable.facts.teaching_dictionary_reviewed_sense_sets){const next=after.state.facts.teaching_dictionary_reviewed_sense_sets.find(s=>s.canonical_word_id===old.canonical_word_id);if(JSON.stringify(old)===JSON.stringify(next))continue;
    a(results.some(r=>r.wordId===old.canonical_word_id),'Unrelated precise facts changed');for(const s of old.sense_set.senses)a.deepEqual(next.sense_set.senses.find(n=>n.id===s.id),s);for(const p of old.sense_set.pronunciations)a.deepEqual(next.sense_set.pronunciations.find(n=>n.id===p.id),p);Object.assign(old,next);
  }
  for(const m of comparable.facts.teaching_dictionary_current_sense_family_memberships)for(const r of results)if(r.kind==='related_core_merge'&&[r.sourceKey,r.retainedKey].includes(m.family_key)){
    const now=after.state.facts.teaching_dictionary_current_sense_family_memberships.find(n=>n.id===m.id);a(now);m.base_meaning=now.base_meaning;
  }
  const preserved=state.preserve(comparable,after.state,mappings);a.deepEqual(after.reviews,before.reviews);a.deepEqual(after.choices,before.choices);
  for(const v of before.verbForms)a.deepEqual(after.verbForms.find(n=>n.id===v.id),v);
  if(environment==='production'){a.equal(after.state.facts.canonical_teaching_dictionary_words.length,before.state.facts.canonical_teaching_dictionary_words.length);a.deepEqual(after.state.facts.canonical_teaching_dictionary_word_morphology,before.state.facts.canonical_teaching_dictionary_word_morphology);}
  return{...preserved,existingPreciseMeaningsAndPronunciationsPreserved:true,reviewSnapshotsPreserved:true,noLessonChoiceCreated:true,pronunciationNormalisations};
}
async function verify(results){for(const r of results){const old=(await q('select * from teaching_dictionary_families_with_current_meaning where family_key=$1 order by revision desc limit 1',[r.sourceKey]))[0];a(r.kind==='whole_word_correction'?old.is_current_family:!old.is_current_family,'Unexpected current/History state');
  if(r.kind==='whole_word_correction'){const m=(await q('select * from teaching_dictionary_current_sense_morphology where canonical_word_id=$1 and sense_id=$2',[r.wordId,r.targets[0].senseId]))[0];a.equal(m.morphology_parts.length,1);a.equal(m.morphology_parts[0].sourceText,'your');a.equal(m.morphology_parts[0].surfaceText,'your');a.equal((await q('select count(*)::int n from teaching_dictionary_grammatical_relationships where canonical_word_id=$1 and family_key=$2',[r.wordId,r.grammaticalParent]))[0].n,1);}
  for(const t of r.targets){if(['related_core_merge','whole_word_correction'].includes(r.kind))a.equal((await q("select resolve_reviewed_family_identity_v1($1,$2,'free_base') key",[t.wordId,t.senseId]))[0].key,r.retainedKey);else a.equal((await q('select resolve_family_disposition_v2($1,$2,$3,$4) value',[r.sourceKey,t.wordId,t.senseId,t.componentPartId]))[0].value.target,t.targetFamilyKey);}
  if(r.kind==='distinct_meanings'){const unresolved=(await q('select resolve_family_disposition_v2($1) value',[r.sourceKey]))[0].value;a(unresolved.needsMeaningReview&&!unresolved.target);}
}}
(async()=>{
 if(mode==='apply'&&batchLabel==='your')a(JSON.parse(fs.readFileSync(D+environment+'-core-verify.json')).passed,'Verify the preceding core batch before this separate correction');
 if(mode==='apply'){a(!fs.existsSync(receipt));a(fs.existsSync(D+environment+'-groups-before.private.json'));const rehearsal=JSON.parse(fs.readFileSync(D+environment+'-'+batchLabel+'-rehearse.json'));a(rehearsal.passed);a.deepEqual(rehearsal.selected,selected);if(environment==='production'){for(const name of ['staging-'+batchLabel+'-native.json','staging-'+batchLabel+'-workbooks.json']){const proof=JSON.parse(fs.readFileSync(D+name));a(proof.passed);a.deepEqual(proof.words,selected);}a(JSON.parse(fs.readFileSync(D+'staging-groups-final.json')).passed);a(fs.existsSync(D+'production-readiness-before.private.json'));}}
 await pg.connect();try{await q(mode==='verify'?'begin isolation level repeatable read read only':'begin isolation level repeatable read');await q('set local jit=off');await q("set local lock_timeout='5s'");await q("set local idle_in_transaction_session_timeout='90s'");await q("select set_config('application_name',$1,true)",['family-final-'+batchLabel+'-'+environment+'-'+mode]);console.log({environment,mode,batch:batchLabel,backend:(await q('select pg_backend_pid() pid'))[0].pid,transaction:'started'});
  if(mode==='verify'){const before=JSON.parse(fs.readFileSync(D+environment+'-'+batchLabel+'-before.private.json')),applied=JSON.parse(fs.readFileSync(D+environment+'-'+batchLabel+'-apply.json')),after=await snapshot();await verify(applied.results);const preserved=await preservation(before,after,applied.results);await q('rollback');fs.writeFileSync(receipt,JSON.stringify({passed:true,readOnly:true,environment,results:applied.results,preservation:preserved},null,2));console.log({passed:true,environment,checked:applied.results.length,preservation:preserved});return;}
  await sourceGuard();const before=await snapshot(),results=[],held=[];
  for(const name of selected){await q('savepoint one_case');try{results.push(await(name==='auto'?auto():name==='cycle'?cycle():name==='your'?your():past(name)));await q('release savepoint one_case');console.log({environment,mode,word:name,passed:true});}catch(e){await q('rollback to savepoint one_case');held.push({word:name,reason:e.message});console.log({environment,mode,word:name,held:e.message});}}
  const effectiveAffectedReadiness=await affectedReadiness(),after=await snapshot(),preserved=await preservation(before,after,results);await verify(results);
  if(mode==='apply'){a.equal(held.length,0,'Narrow the reviewed batch to passing cases before saving');fs.writeFileSync(D+environment+'-'+batchLabel+'-before.private.json',JSON.stringify(before),{mode:0o600,flag:'wx'});fs.writeFileSync(D+environment+'-'+batchLabel+'-after.private.json',JSON.stringify(after),{mode:0o600,flag:'wx'});}
  await q(mode==='apply'?'commit':'rollback');fs.writeFileSync(receipt,JSON.stringify({passed:held.length===0,environment,rolledBack:mode==='rehearse',selected,results,held,preservation:preserved,effectiveAffectedReadiness},null,2));console.log({environment,mode,passed:results.length,held,effectiveAffectedReadiness});
 }catch(e){await q('rollback').catch(()=>{});throw e;}finally{await pg.end();}
})().catch(e=>{console.error(e.stack?.slice(0,4500));process.exitCode=1});
