import 'server-only';
import type {SupabaseClient} from '@supabase/supabase-js';
import {loadEdReviewedPool} from './ed-reviewed-pool';
import {loadReviewedMeaningBundles} from './multi-sense-export';
import {loadEdSoundsRelease} from '@/lib/adle/ed-sounds/readiness-loader';
import {resolveAdleRouteActivationEnvironment} from '@/lib/adle/route-activation-environment';
import {semanticJson} from '@/lib/adle/inflection/semantic-json';
import {ED_SOUNDS_ROUTE} from '@/lib/adle/ed-sounds/contracts';
import {scopeEdBulkReview} from './ed-bulk-review-scope';
/** Show the selected assignment scope; publication and learner selection stay shared. */
export async function loadEdBulkReview(db:SupabaseClient,skill:string,includeBundles=false){
 const environment=resolveAdleRouteActivationEnvironment();if(!environment)throw Error('Choose a configured lesson environment.');
 const [review,active]=await Promise.all([loadEdReviewedPool(db),loadEdSoundsRelease({client:db,environmentKey:environment})]);
 const scope=scopeEdBulkReview(skill,review,active?.words);
 const current=scope.current.flatMap(w=>[w,...w.meaningVariants??[]]).map(w=>({canonicalWordId:w.canonicalWordId,word:w.word,base:w.base,meaning:w.meaning,dictationSentence:w.dictationSentence,senseId:w.senseId,pronunciationIpa:w.pronunciationIpa}));
 const rows=[...scope.blocked.map(w=>({id:w.wordId,word:w.word,note:w.reason,href:`/admin/teaching-dictionary/${w.wordId}#td-overview`})),...scope.words.filter(w=>!scope.current.some(a=>a.canonicalWordId===w.canonicalWordId&&semanticJson(a)===semanticJson(w))).map(w=>({id:w.canonicalWordId,word:w.word,note:'Ready to publish in the shared -ed ending sounds lesson.',href:`/admin/teaching-dictionary/${w.canonicalWordId}#td-overview`}))].sort((a,b)=>a.word.localeCompare(b.word,'en-GB'));
 const bundles=includeBundles?await loadReviewedMeaningBundles(db,rows.map(r=>r.id)):[];
 return {skill,routeId:ED_SOUNDS_ROUTE,title:scope.title,current,rows,bundles};
}
