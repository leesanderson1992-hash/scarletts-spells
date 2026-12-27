import fs from 'node:fs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import ts from 'typescript';
import {ADLE_ACTIVITY_CATALOGUE as catalogue} from '../lib/adle/activity-catalogue';
import {ADLE_CURRICULUM_ROUTE_REGISTRY as routes} from '../lib/adle/curriculum-readiness/route-registry';
import {REGISTERED_ACTIVITY_TEMPLATE_DEFINITIONS as templates} from '../lib/adle/activity-template-registry';

const path='components/adle/activities/canonical-renderer-registry.tsx';
const source=ts.createSourceFile(path,fs.readFileSync(path,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
const registrations:{concept:string;mode:string;component:string|null}[]=[];
function visit(node:ts.Node){
 if(ts.isCallExpression(node)&&node.expression.getText(source)==='registration'&&node.arguments[0]&&ts.isStringLiteral(node.arguments[0])){
  const [concept,mode,component]=node.arguments;
  assert(ts.isStringLiteral(concept)&&ts.isStringLiteral(mode));
  registrations.push({concept:concept.text,mode:mode.text,component:ts.isStringLiteral(component)?component.text:null});
 }
 ts.forEachChild(node,visit);
}
visit(source);
assert(registrations.length>0);
assert.equal(new Set(registrations.map(r=>r.concept+'.'+r.mode)).size,registrations.length);
const data={auditedAt:new Date().toISOString(),sourceSha:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),rendererSource:path,registrations,catalogue,routes:routes.map(r=>({id:r.routeId,version:r.routeVersion,skills:r.supportedMicroSkillKeys,activities:r.requiredActivities,state:r.implementationState,activationAuthority:r.activationAuthority})),templates:[...templates.values()]};
fs.writeFileSync('app/dev/adle/activity-picker/code-inventory.json',JSON.stringify(data,null,2));
console.log({rendererBindings:registrations.length,catalogueConcepts:catalogue.length,routes:routes.length,templateMetadata:templates.size});
