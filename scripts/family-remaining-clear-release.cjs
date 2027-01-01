const a=require('assert/strict');
const environment=process.argv[2],mode=process.argv[3];
a(['staging','production'].includes(environment));a(['rehearse','apply','verify'].includes(mode));
process.env.FAMILY_MEANING_REVIEW_DIR=process.env.FAMILY_REMAINING_CLEAR_DIR||'outputs/adle-family-alignment/remaining-clear-ten-20270101/';a(/^outputs\/adle-family-alignment\/[a-z0-9-]+\/$/.test(process.env.FAMILY_MEANING_REVIEW_DIR));
if(mode==='apply'){
  const fs=require('fs'),D=process.env.FAMILY_MEANING_REVIEW_DIR,G=process.env.FAMILY_GLOBAL_PROOF_DIR||D;a(/^outputs\/adle-family-alignment\/[a-z0-9-]+\/$/.test(G));
  a(fs.existsSync(G+environment+'-groups-before.private.json'));
  if(environment==='production'){
    a(JSON.parse(fs.readFileSync(D+'stage-workbook-proof.json')).passed);
    a(JSON.parse(fs.readFileSync(G+'staging-groups-final.json')).passed);
    a(fs.existsSync(G+'production-readiness-before.private.json'));
    if(D!==G)a(JSON.parse(fs.readFileSync(G+'production-workbook-proof.json')).passed);
  }
}
process.argv[2]=mode;
if(environment==='staging'){
  a(mode!=='verify');
  const {pg}=require('./family-batch-cleanup-staging.cjs');pg.connectionParameters.query_timeout=90000;
  pg.on('error',error=>console.error('Database connection interrupted:',error.code||error.message));
  require('./family-meaning-clear-staging.cjs');
}else{
  const {pg}=require('./helpers/family-batch-release/common.cjs');pg.connectionParameters.query_timeout=90000;
  pg.on('error',error=>console.error('Database connection interrupted:',error.code||error.message));
  require('./family-meaning-clear-production.cjs');
}
