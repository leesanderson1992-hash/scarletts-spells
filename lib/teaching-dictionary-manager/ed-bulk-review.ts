import 'server-only';
import type {SupabaseClient} from '@supabase/supabase-js';
import {loadEdReviewedPool} from './ed-reviewed-pool';
import {loadReviewedMeaningBundles} from './multi-sense-export';
import {loadEdSoundsRelease} from '@/lib/adle/ed-sounds/readiness-loader';
import {resolveAdleRouteActivationEnvironment} from '@/lib/adle/route-activation-environment';
import {semanticJson} from '@/lib/adle/inflection/semantic-json';
import {ED_SOUNDS_ROUTE} from '@/lib/adle/ed-sounds/contracts';
/** One editorial roster serves the three separately scored sound skills. */
export async function loadEdBulkReview(db:SupabaseClient,skill:string,includeBundles=false){
 const environment=resolveAdleRouteActivationEnvironment();if(!environment)throw Error('Choose a configured lesson environment.');
 const [review,active]=await Promise.all([loadEdReviewedPool(db),loadEdSoundsRelease({client:db,environmentKey:environment})]);
 const current=(active?.words??[]).flatMap(w=>[w,...w.meaningVariants??[]]).map(w=>({canonicalWordId:w.canonicalWordId,word:w.word,base:w.base,meaning:w.meaning,dictationSentence:w.dictationSentence,senseId:w.senseId,pronunciationIpa:w.pronunciationIpa}));
 const rows=[...review.blocked.map(w=>({id:w.wordId,word:w.word,note:w.reason,href:`/admin/teaching-dictionary/${w.wordId}#td-overview`})),...review.words.filter(w=>!active?.words.some(a=>a.canonicalWordId===w.canonicalWordId&&semanticJson(a)===semanticJson(w))).map(w=>({id:w.canonicalWordId,word:w.word,note:'Ready to publish in the shared -ed ending sounds lesson.',href:`/admin/teaching-dictionary/${w.canonicalWordId}#td-overview`}))].sort((a,b)=>a.word.localeCompare(b.word,'en-GB'));
 const bundles=includeBundles?await loadReviewedMeaningBundles(db,rows.map(r=>r.id)):[];
 return {skill,routeId:ED_SOUNDS_ROUTE,title:'The three sounds of -ed',current,rows,bundles};
}
