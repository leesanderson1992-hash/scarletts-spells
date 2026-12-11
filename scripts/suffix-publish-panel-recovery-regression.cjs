/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require('node:assert/strict'), Module = require('node:module');
const original = Module._load, React = require('react');
let slots=[], index=0, effects=[], refreshes=0, calls=[], store=new Map();
const old='a'.repeat(64), fresh='b'.repeat(64), ids=['10000000-0000-4000-8000-000000000001'];
const key='dictionary-suffix-publication:D4_MOR_SUFFIXES_ATION';
global.localStorage={getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
Module._load=function(n,...args){
 if(n==='react')return {...React,useState(v){const i=index++;if(!(i in slots))slots[i]=v;return[slots[i],v=>{slots[i]=typeof v==='function'?v(slots[i]):v}]},
 useRef(v){const i=index++;return slots[i] ||= {current:v}},useEffect(fn,deps){const i=index++;if(!slots[i]||deps.some((v,j)=>v!==slots[i][j])){slots[i]=deps;effects.push(fn)}}};
 if(n==='next/navigation')return {useRouter:()=>({refresh(){refreshes++}})};
 if(n==='next/link')return {default:'a'};
 return original.call(this,n,...args);
};
const {SuffixPublishPanel}=require('../app/(authenticated)/admin/teaching-dictionary/lesson-updates/suffix-publish-panel');
function render(){index=0;return SuffixPublishPanel({skill:'D4_MOR_SUFFIXES_ATION',fingerprint:old,versionIds:ids,ready:true,held:true})}
function find(node,predicate){if(!node||typeof node!=='object')return null;if(predicate(node))return node;for(const c of [node.props?.children].flat(Infinity)){const found=find(c,predicate);if(found)return found}return null}
const settle=()=>new Promise(resolve=>setImmediate(resolve));
async function start(responses){slots=[];index=0;effects=[];refreshes=0;calls=[];store=new Map([[key,JSON.stringify({fingerprint:old,phase:'publishing'})]]);
 global.fetch=async(url,init={})=>{calls.push({method:init.method||'GET',body:init.body&&JSON.parse(init.body)});const next=responses.shift();assert(next,'Unexpected extra request');return {ok:next.status<400,status:next.status,json:async()=>next.body}};
 render();effects.splice(0).forEach(fn=>fn());await settle();await settle();
 const button=find(render(),n=>n.type==='button');assert(button);await button.props.onClick();await settle();await settle();return render();}
(async()=>{try{
 const conflict={status:409,body:{code:'SUFFIX_PREVIEW_CHANGED',error:'The ready word selection has changed. Updating word status; saved approvals are retained.'}};
 let tree=await start([{status:200,body:{progress:null}},conflict,{status:200,body:{progress:null}}]);
 assert.equal(refreshes,1);assert.equal(store.has(key),false,'Rejected intent must not trap the next click in Resume');
 assert.equal(find(tree,n=>n.type==='button').props.children,'Publish ready words');assert.deepEqual(calls[1].body.versionIds,ids);
 const remote={fingerprint:fresh,phase:'verifying',completedWords:0,totalWords:1};
 tree=await start([{status:200,body:{progress:null}},conflict,{status:200,body:{progress:remote}},
 {status:200,body:{progress:{...remote,phase:'completed',completedWords:1}}}]);
 assert.equal(calls[3].body.fingerprint,fresh,'Saved server plan must win over the rejected browser intent');
 assert.equal(calls[3].body.action,'verify');assert.equal(JSON.parse(store.get(key)).phase,'completed');
 await start([{status:200,body:{progress:null}},{status:503,body:{error:'Response interrupted'}}]);
 assert.equal(JSON.parse(store.get(key)).fingerprint,old,'Unknown network failures retain resumable intent');assert.equal(refreshes,0);
 console.log('PASS: actual Publish panel reconciles stale intents, preserves real server plans, sends reviewed IDs and retains retries after network failure.');
 }finally{Module._load=original;delete global.fetch;delete global.localStorage;}})().catch(e=>{console.error(e);process.exitCode=1});
