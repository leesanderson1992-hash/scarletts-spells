// The reviewed Log operation shared by the staging trial and Production release.
exports.createLogMeaningSplit=({q,a,requests,actor,ref,wordId,old,root,environment})=>{
 a(['staging','production'].includes(environment));
 return async function split(fixture){
 const current=(await q('select *,reviewed_at::text token from teaching_dictionary_reviewed_sense_sets where canonical_word_id=$1',[wordId]))[0],set=structuredClone(current.sense_set);a.equal(set.senses.length,1);a.equal(set.senses[0].partOfSpeech,'root');
 const pronunciation={id:'log-careful-british',ipa:'/ˈlɒɡ/',spokenSyllableCount:1,stressPattern:'primary'};set.pronunciations.push(pronunciation);
 const senses=[{id:'log-wood',definition:'A piece of wood cut from a tree.',partOfSpeech:'noun',pronunciationId:pronunciation.id,dictationSentence:'We put a log on the fire.',dictationTargetTokenIndex:3},{id:'log-written-record',definition:'A written record of events.',partOfSpeech:'noun',pronunciationId:pronunciation.id,dictationSentence:'I kept a log of our journey.',dictationTargetTokenIndex:3}];set.senses.push(...senses);
 const existing=await q('select * from teaching_dictionary_current_sense_morphology where canonical_word_id=$1',[wordId]);
 const analyses=existing.map(m=>({senseId:m.sense_id,parts:m.morphology_parts,joins:m.morphology_joins,transformations:m.morphology_transformations,wordSum:m.word_sum,requestedSkillKeys:[]}));
 for(const sense of senses)analyses.push({senseId:sense.id,parts:[{id:'whole-log',kind:'base',sourceText:'log',surfaceText:'log',gloss:sense.definition,displayRange:{start:0,end:3}}],joins:[],transformations:[],wordSum:'log → log',requestedSkillKeys:[]});
 await q('select review_teaching_dictionary_multi_sense_csv($1,$2,$3,$4,$5,$6,$7)',[requests[4],wordId,current.token,JSON.stringify(set),JSON.stringify(analyses),actor,ref]);
 await q('insert into teaching_dictionary_legacy_family_sense_anchors(family_key,canonical_word_id,sense_id,reviewed_by,source_reference) values($1,$2,$3,$4,$5)',[old,wordId,senses[0].id,actor,ref+' Atomic split preparation.']);
 const create=async(s,request)=>{const key=(await q("select create_reviewed_free_base_family_from_sense($1,$2,$3,$2,$3,'whole-log','free_base',$4,$5) key",[request,wordId,s.id,actor,ref]))[0].key;return{wordId:wordId,senseId:s.id,componentPartId:'whole-log',targetFamilyKey:key};};
 const review=async(mappings,request)=>{const preview=(await q('select preview_family_disposition_v2($1,$2) value',[old,JSON.stringify(mappings)]))[0].value;return(await q('select review_family_disposition_v2($1,$2,$3,$4,$5,$6,$7) version',[request,old,preview.version,JSON.stringify(mappings),actor,ref,preview.fingerprint]))[0].version;};
 const second=await create(senses[1],requests[5]);a.notEqual(second.targetFamilyKey,old);await review([second],requests[6]);const first=await create(senses[0],requests[7]);a.notEqual(first.targetFamilyKey,second.targetFamilyKey);
 for(const [i,t]of [first,second].entries()){const payload={coreMeaning:senses[i].definition,primarySense:senses[i].id,senseIds:[senses[i].id]},preview=(await q("select preview_admin_family_review_v1($1,'keep',$2,$3) value",[t.targetFamilyKey,JSON.stringify(payload),environment]))[0].value;a.deepEqual(preview.blocked,[]);await q("select save_admin_family_review_v1($1,$2,'keep',$3,$4,$5,$6,$7)",[requests[8+i],t.targetFamilyKey,JSON.stringify(payload),preview.fingerprint,actor,ref,environment]);}
 const rootMapping={wordId:fixture.biologyWordId,senseId:fixture.biologySenseId,componentPartId:fixture.biologyPartId,targetFamilyKey:root};
 const version=await review([first,second,rootMapping],requests[10]);
 return{version,mappings:[first,second,rootMapping],senses,rootSenseUnchanged:fixture.rootSenseId};
};
};
