const C=require('./helpers/family-closeout.cjs'),S=require('./helpers/admin-family-review/state.cjs'),D='outputs/adle-family-alignment/family-closeout-20270101/';
C.a.equal(C.environment,'production');
(async()=>{await C.begin(true);try{
 const state=await S.capture((sql,args)=>C.q(sql.replace("h.environment_key='staging'","h.environment_key='production'"),args)),before=JSON.parse(C.fs.readFileSync(D+'production-mixed-hold-apply-state.private.json')).after,checks=S.preserve(before,state);C.a.deepEqual(state,before);
 const result={passed:true,environment:'production',afterPublicBrowser:true,readOnly:true,...checks,noFurtherDictionaryFamilyLessonOrLearnerWrites:true,mixedMeaningHeldForChoice:true};C.fs.writeFileSync(D+'post-browser-integrity.json',JSON.stringify(result,null,2));console.log(result);
 }finally{await C.q('rollback').catch(()=>{});await C.pg.end()}})().catch(e=>{console.error(e.stack?.slice(0,2500));process.exitCode=1});
