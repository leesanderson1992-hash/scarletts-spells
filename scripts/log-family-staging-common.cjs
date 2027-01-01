const fs=require('fs'),a=require('assert/strict'),{Client}=require('pg'),{createHash}=require('crypto');
const D='outputs/adle-family-alignment/log-cross-lesson-staging-20270101/';fs.mkdirSync(D,{recursive:true});
const env=require('util').parseEnv(fs.readFileSync('.env.staging.local','utf8'));
a.equal(env.NEXT_PUBLIC_SUPABASE_URL,'https://qkpjbajicacbrphthibk.supabase.co');
const pg=new Client({connectionString:env.SUPABASE_STAGING_DB_URL,connectionTimeoutMillis:20000,statement_timeout:60000,query_timeout:90000,keepAlive:true});
pg.on('error',e=>console.error('Log staging connection:',e.code||e.message));
const q=async(s,p)=>{try{return(await pg.query(s,p)).rows;}catch(e){if(/read timeout|connection terminated/i.test(e.message))pg.connection?.stream?.destroy();throw e;}};
const plain=v=>JSON.parse(JSON.stringify(v)),hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
async function begin(readOnly=false){await pg.connect();await q('begin isolation level repeatable read'+(readOnly?' read only':''));await q('set local jit=off');await q("set local lock_timeout='5s'");await q("set local idle_in_transaction_session_timeout='90s'");await q("set local application_name='log-family-staging-proof'");}
module.exports={fs,a,D,env,pg,q,plain,hash,begin,actor:env.STAGING_ADMIN_USER_ID};
