import assert from 'node:assert/strict';
import {spawnSync,execFileSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const dir=mkdtempSync(join(tmpdir(),'suffix-retirement-authority-'));
const sha=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const base={environment:'production',projectRef:'wwohrqtunajrbwxyssjf',sourceSha:sha,productionApproved:false};
try{for(const [patch,expected] of [[{},'Production remains held'],[{sourceSha:'0'.repeat(40)},'Manifest must match exact source SHA'],[{environment:'staging'},'production']] as const){
 const path=join(dir,'manifest.json');writeFileSync(path,JSON.stringify({...base,...patch}));
 const result=spawnSync(process.execPath,['--import','tsx','scripts/retire-suffix-identities.mts','--production','--apply','--manifest='+path,'--output=outputs/suffix-retirement-20261213/authority-regression'],{encoding:'utf8',env:{...process.env,SUPABASE_PRODUCTION_DB_URL_POOLER_SHARED:'postgresql://postgres.wwohrqtunajrbwxyssjf:unused@127.0.0.1:1/postgres',PRODUCTION_ADMIN_USER_ID:'00000000-0000-0000-0000-000000000001'}});
 assert.notEqual(result.status,0);assert((result.stderr+result.stdout).includes(expected),result.stderr);assert(!/ECONNREFUSED|connect ECONN/.test(result.stderr),'Authority guard must fail before any database connection');
 }console.log(JSON.stringify({passed:true,productionHold:true,exactShaRequired:true,environmentRequired:true,databaseConnections:0}));
}finally{rmSync(dir,{recursive:true,force:true});}
