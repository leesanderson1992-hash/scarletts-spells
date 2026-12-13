/* eslint-disable @typescript-eslint/no-require-imports -- Shared server-module CLI fixture. */
const assert=require('node:assert/strict');
exports.cutover=async({sql,db,actor,child,date,assignment,skill})=>{
 assert(process.env.SUPABASE_STAGING_DB_URL.includes('qkpjbajicacbrphthibk'));
 const {prepare,apply,verify,digest,rows}=require('./migration.mts');
 const {nativeInventory}=require('./native-inventory.mts');
 const sourceSha=require('node:child_process').execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
 const issued=(await rows(sql,'daily_assignments','t.id=$1',[assignment]))[0];
 const nativeBefore=await nativeInventory(sql);
 const manifest=await prepare(sql,{environment:'staging',sourceSha,actorId:actor,dispositions:[],nativePairs:nativeBefore.pairs,mappingIds:[],needIds:[],learningIds:[],allocationRows:nativeBefore.allocations});
 await apply(sql,manifest);await verify(sql,manifest);
 assert.equal(digest((await rows(sql,'daily_assignments','t.id=$1',[assignment]))[0]),digest(issued),'Cutover rewrote an issued lesson');
 const nativeAfter=await nativeInventory(sql);assert.equal(digest(nativeAfter.pairs),digest(nativeBefore.pairs),'Cutover changed native pools');
 const {SUFFIX_SKILL_SUCCESSORS}=require('../../../lib/adle/morphology/suffix-curriculum');
 const writer=require('../../../lib/adle/morphology/dynamic-affix-assignment-writer');
 // Every predecessor request for the target must resume the already issued assignment.
 const aliases=Object.keys(SUFFIX_SKILL_SUCCESSORS).filter(k=>SUFFIX_SKILL_SUCCESSORS[k]===skill);assert(aliases.length,'Expected a successor lesson');for(const old of aliases){
  const resumed=await writer.prepareDynamicAffixAssignment({userClient:db.userClient,serviceClient:db,parentUserId:actor,childId:child,planDate:date,requiredProfileKey:old,allowStagingProfiles:true});assert.equal(resumed.status,'existing',JSON.stringify(resumed));assert.equal(resumed.assignmentId,assignment);
 }
 console.log(JSON.stringify({step:'retirement_after_assignment',retired:4,issuedSnapshotUnchanged:true,nativePoolsUnchanged:true,skill}));
};
