// Run with: node --conditions=react-server --import tsx scripts/ing-workbook-metadata-retry-regression.cjs
const assert=require('node:assert/strict');
const {saveIngWorkbookMetadata}=require('../lib/teaching-dictionary-manager/ing-workbook-metadata');
const facts={age_band:'middle_primary',frequency_band:'medium',complexity_band:'medium',has_schwa:'No'};
(async()=>{let writes=0;const db={from(){const q={select(){return q},eq(){return q},order(){return q},limit(){return q},single:async()=>({data:{age_band:'middle_primary',frequency_band:'medium',complexity_band:'medium'},error:null}),maybeSingle:async()=>({data:{has_schwa:false},error:null}),insert(){writes++;throw Error('Unchanged facts must not create another approval')}};return q},rpc(){writes++;throw Error('Unchanged facts must not be reviewed again')}};
for(const label of ['-ed','-ing'])await saveIngWorkbookMetadata(db,'actor',{wordId:'existing'},'sense',facts,label);
assert.equal(writes,0);console.log('Unchanged reviewed -ed and -ing metadata reuses canonical values without another draft or approval.');})().catch(e=>{console.error(e);process.exitCode=1});
