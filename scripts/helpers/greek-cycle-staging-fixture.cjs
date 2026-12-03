// Synthetic, rollback-only support for the guarded native Greek workflow proof.
const {randomUUID}=require('node:crypto');
const verb='To ride a bicycle.',meaning='Wheel; circle';
const part=(id,kind,gloss)=>({id,kind,sourceText:'cycle',surfaceText:'cycle',gloss,displayRange:{start:0,end:5}});
exports.create=async(sql,actor,skill)=>{
 const senseSet={senses:[{id:'cycle-verb',definition:verb,partOfSpeech:'verb',pronunciationId:'cycle-uk',dictationSentence:'Please cycle on the safe path beside an adult.',dictationTargetTokenIndex:1},{id:'cycle-greek-root',definition:meaning,partOfSpeech:'root',pronunciationId:null}],pronunciations:[{id:'cycle-uk',ipa:'/ˈsaɪ.kəl/',stressPattern:'primary-unstressed',spokenSyllableCount:2}]};
 const analyses=[['cycle-verb',part('cycle-verb-base','base',verb)],['cycle-greek-root',part('cycle-root','root',meaning)]].map(([senseId,p])=>({senseId,parts:[p],joins:[],transformations:[],wordSum:'cycle → cycle',familyKey:'',componentPartId:'',relationshipKind:'',familyLinks:[],requestedSkillKeys:[]}));
 const id=(await sql.query('select import_reviewed_teaching_dictionary_word($1,null,$2,$3,$4,$5,$6,$7) id',[randomUUID(),'cycle','',JSON.stringify(senseSet),JSON.stringify(analyses),actor,'Synthetic cycle staging proof; rollback only'])).rows[0].id;
 await sql.query('select create_reviewed_free_base_family_from_sense($1,$2,$3,$2,$3,$4,$5,$6,$7)',[randomUUID(),id,'cycle-verb','cycle-verb-base','free_base',actor,'Synthetic cycle proof; rollback only']);
 const family=(await sql.query("select create_reviewed_root_family_from_entry($1,'cycle-greek-root','Greek','not_applicable',null,$2) family",[id,actor])).rows[0].family;
 await sql.query("insert into teaching_dictionary_lesson_review_requests(environment_key,micro_skill_key,canonical_word_id,sense_id,request_id,requested_by) values('staging',$1,$2,'cycle-verb',$3,$4)",[skill,id,randomUUID(),actor]);
 return{id,family};
};
exports.link=async(sql,actor,id,family,reference='Synthetic cycle connection proof; rollback only')=>{
 const source=(await sql.query("select m.id,ss.reviewed_at::text from teaching_dictionary_current_sense_morphology m join teaching_dictionary_reviewed_sense_sets ss using(canonical_word_id) where m.canonical_word_id=$1 and m.sense_id='cycle-verb'",[id])).rows[0];
 return(await sql.query("select teaching_dictionary_review_root_ancestry_v1($1,'cycle-verb',$2,$3,$4,1,'cycle-verb-base','cycle-root',$5,$6,'[]',$7,$8) proof",[id,source.id,source.reviewed_at,family,verb,JSON.stringify([part('cycle-root','root',meaning)]),actor,reference])).rows[0].proof;
};
