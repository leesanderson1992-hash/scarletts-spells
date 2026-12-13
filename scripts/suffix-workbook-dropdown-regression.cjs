/* eslint-disable @typescript-eslint/no-require-imports -- Exercise the real download route with scoped data fixtures. */
const assert=require('node:assert/strict'),Module=require('node:module'),Excel=require('exceljs');
Object.assign(process.env,{NEXT_PUBLIC_SUPABASE_URL:'https://qkpjbajicacbrphthibk.supabase.co',ADLE_ROUTE_ACTIVATION_ENVIRONMENT:'staging',ADLE_SUFFIX_CURRICULUM_V2:'enabled'});
const original=Module._load,choices=['The action of','The process of','The result of'];let catalogueReads=0,allowed=true;
Module._load=function(name,...args){
 if(name==='server-only')return{};
 if(name==='@/lib/admin/access')return{requireAdminUser:async()=>{if(!allowed)throw Error('admin required');return{id:'fixture-admin'};}};
 if(name==='@/lib/supabase/service-role')return{createServiceRoleClient:()=>({})};
 if(name==='next/cache')return{unstable_cache:f=>f,cacheTag(){},cacheLife(){}};
 if(name==='@/lib/teaching-dictionary-manager/workbook-affix-choices')return{loadWorkbookAffixChoices:async()=>{catalogueReads++;return{prefix:{},suffix:{ation:choices,ion:choices}};}};
 if(name==='@/lib/teaching-dictionary-manager/lesson-review-requests')return{loadLessonReviewRequests:async()=>new Map()};
 if(name==='@/lib/teaching-dictionary-manager/able-ible-review')return{loadAbleIbleReview:async()=>({rows:[],current:[],lesson:{words:[]}}),loadAbleIbleWorkbook:async()=>({bundles:[],families:new Map(),suffixFacts:new Map()})};
 if(name==='@/lib/teaching-dictionary-manager/active-workbook-review')return{includeActiveWorkbookReview:async()=>[]};
 if(name==='@/lib/teaching-dictionary-manager/multi-sense-export')return{prefillReviewWorkbookMeanings:async(_db,bundles)=>bundles};
 if(name==='@/lib/teaching-dictionary-manager/review-workbook-facts')return{prefillReviewWorkbookFacts:async(_db,bundles)=>({bundles,families:new Map()})};
 return original.call(this,name,...args);
};
(async()=>{const {GET}=require('../app/(authenticated)/admin/teaching-dictionary/export/review-workbook/route');
 for(const {key:skill} of require('../lib/adle/morphology/suffix-curriculum').SUFFIX_CURRICULUM)for(const scope of ['blank','review']){
 const response=await GET(new Request('https://fixture.invalid/?skill='+skill+'&scope='+scope));assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'no-store');
 const book=new Excel.Workbook();await book.xlsx.load(await response.arrayBuffer());const catalogue=book.getWorksheet('Affix meanings');assert(catalogue,scope+' needs the shared catalogue');
 for(const form of ['ation','ion']){const row=catalogue.getRows(1,catalogue.rowCount).find(r=>r.getCell(1).text==='suffix:'+form);assert(row);assert.deepEqual(row.values.slice(5),choices);}
 const sheet=book.getWorksheet('Words to review'),headers=sheet.getRow(3).values;const meaning=sheet.getRow(4).getCell(headers.indexOf('Part 2 meaning'));assert.equal(meaning.dataValidation.type,'list');assert(meaning.dataValidation.formulae[0].includes('ReviewedAffixMeaningLists'));
 }
 assert.equal(catalogueReads,30);allowed=false;await assert.rejects(()=>GET(new Request('https://fixture.invalid/?skill=D4_MOR_SUFFIXES_ATION&scope=blank')),/admin required/);
 console.log('PASS: all fifteen actual blank and review routes include shared reviewed affix meanings, dependent dropdowns and admin guard.');
})().catch(error=>{console.error(error);process.exitCode=1});
