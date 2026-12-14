import assert from 'node:assert/strict';
import {parseResolutionFilters,resolutionHref,resolutionActionHref} from '../app/(authenticated)/admin/canonical-mappings/resolution-filters';
const child='e4f9fc37-3f85-4eb5-9fbd-4eabf4f2528e';
const current=resolutionHref(parseResolutionFilters({child,skill:'D4_MOR_SUFFIXES_ION_NOUNS',status:'confirmed',page:'2'}));
const returned=new URL(resolutionActionHref(current,'saved','Updated'),'https://resolver.invalid');
assert.equal(returned.pathname,'/admin/canonical-mappings');assert.equal(returned.searchParams.has('child'),false);
for(const [key,value] of [['skill','D4_MOR_SUFFIXES_ION_NOUNS'],['status','confirmed'],['page','2'],['saved','Updated']])assert.equal(returned.searchParams.get(key),value);
for(const bad of ['https://attacker.invalid/steal','//attacker.invalid/admin/canonical-mappings','/admin/settings'])
 assert.equal(new URL(resolutionActionHref(bad,'error','Failed'),'https://resolver.invalid').pathname,'/admin/canonical-mappings');
assert.equal(new URL(resolutionActionHref(current+'&error=old&token=ignored','saved','Done'),'https://resolver.invalid').searchParams.has('token'),false);
console.log('canonical-resolver-return-regression: global filter continuity, restricted redirects passed');
