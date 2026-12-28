import {type PluralSkill} from '@/lib/adle/plurals/definition';
import {requirePluralReviewEnvironment} from './plural-staging-scope';
import 'server-only';
import type {SupabaseClient} from '@supabase/supabase-js';
import {PLURAL_S_SKILL} from '@/lib/adle/plurals/contracts';
import {loadTeachingDictionaryEvidenceAuthorityForWords} from './evidence-authority';

/** Scope governed interpretation to this lesson's actual sources and explicit
 * requests. Dictionary-only family dependencies are never target requests. */
export async function loadPluralRoster(db:SupabaseClient,skill:PluralSkill=PLURAL_S_SKILL){
 const environment=requirePluralReviewEnvironment();
 const sources=await Promise.all([
  db.from('canonical_teaching_dictionary_word_support').select('canonical_word_id').eq('micro_skill_key',skill),
  db.from('teaching_dictionary_lesson_sense_bindings').select('canonical_word_id').eq('environment_key',environment).eq('micro_skill_key',skill),
  db.from('teaching_dictionary_pair_latest_decisions').select('canonical_word_id,action').eq('environment_key',environment).eq('micro_skill_key',skill),
  db.from('teaching_dictionary_multi_sense_csv_skill_requests').select('canonical_word_id').eq('micro_skill_key',skill),
  db.from('teaching_dictionary_lesson_review_requests').select('canonical_word_id').eq('environment_key',environment).eq('micro_skill_key',skill),
  db.from('teaching_dictionary_family_dependencies').select('canonical_word_id,context').eq('environment_key',environment).eq('micro_skill_key',skill).contains('context',{dictionaryOnly:false}),
  db.from('teaching_dictionary_bulk_review_exclusions').select('canonical_word_id').eq('environment_key',environment).eq('micro_skill_key',skill),
 ]);
 if(sources.some(r=>r.error||r.data.length>=1000))throw Error('Could not read the bounded regular plural roster.');
 const excluded=new Set(sources[6].data!.map(r=>r.canonical_word_id));
 for(const r of sources[2].data!)if('action' in r&&r.action==='deassign')excluded.add(r.canonical_word_id);
 const ids=[...new Set(sources.slice(0,6).flatMap(r=>r.data!.map(w=>w.canonical_word_id)))].filter(id=>!excluded.has(id));
 const relationships=ids.length?(await loadTeachingDictionaryEvidenceAuthorityForWords(db,environment,ids,skill)).relationships:[];
 const assigned=new Set(relationships.filter(r=>r.microSkillKey===skill).map(r=>r.canonicalWordId));
 return {ids,assigned};
}
