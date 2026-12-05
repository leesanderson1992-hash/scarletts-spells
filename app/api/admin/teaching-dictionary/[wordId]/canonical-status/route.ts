import {NextResponse} from "next/server";
import {revalidatePath,revalidateTag} from "next/cache";
import {requireAdminUser} from "@/lib/admin/access";
import {createServiceRoleClient} from "@/lib/supabase/service-role";
import {isUuid} from "@/lib/writing-engine/whole-writing/knowledge-review";
import {loadIdentifyBaseReview} from "@/lib/teaching-dictionary-manager/base-word-review";
import {loadDynamicSuffixProfiles} from "@/lib/adle/morphology/dynamic-suffix-profile-loader";
import {selectDynamicAffixWordLab} from "@/lib/adle/morphology/affix-word-lab";
import {compileDynamicAffixWordLabDecision,resolveDynamicAffixCompilerMode} from "@/lib/adle/morphology/dynamic-affix-compiler-rollout";
import {publishApprovedCanonicalDictionaryWord} from "@/lib/teaching-dictionary-manager/canonical-word-workflow";
import {TEACHING_DICTIONARY_EVIDENCE_TAG} from "@/lib/teaching-dictionary-manager/evidence-authority";
const ABLE="D4_MOR_SUFFIXES_ABLE_IBLE",BASE="D4_MOR_BASE_WORDS_IDENTIFY_BASE";
const json=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
type Context={params:Promise<{wordId:string}>};
export async function GET(request:Request,{params}:Context){
 await requireAdminUser();const {wordId}=await params;if(!isUuid(wordId))return json({error:"Choose a Dictionary word."},400);
 const skill=new URL(request.url).searchParams.get("skill");if(skill&&![ABLE,BASE].includes(skill))return json({error:"Choose a supported lesson."},400);
 const db=createServiceRoleClient(),result:Record<string,unknown>={wordId};
 if(!skill||skill===BASE){const review=await loadIdentifyBaseReview(db);const current=review.current.find(w=>w.canonicalWordId===wordId),row=review.rows.find(w=>w.id===wordId);
  result.base={status:current?"active":row?.choices.length?"ready":"needs_information",word:current,row};}
 if(!skill||skill===ABLE){
  const loaded=await loadDynamicSuffixProfiles(db,"00000000-0000-4000-8000-000000000001",{microSkillKeys:[ABLE]});const profile=loaded.profiles.find(p=>p.microSkillKey===ABLE),word=profile?.wordsByCanonicalId.get(wordId);
  const suffix:Record<string,unknown>={status:word?"active":"needs_information",compilerMode:resolveDynamicAffixCompilerMode(),nativeIds:[...profile?.wordsByCanonicalId.keys()??[]]};
  if(profile&&word){
   const item=(id:string)=>({learningItemId:id,childId:"readiness-preview",canonicalWordId:id,microSkillKey:ABLE,itemStatus:"pending" as const,sourceKind:"verified_misspelling" as const,sourceRef:"readiness-preview",sourceAttemptText:null,reteachPriority:false,ejectedOn:null,intakeOn:"2026-01-01",rowStatus:"active" as const});
   const selection=selectDynamicAffixWordLab({profiles:[profile],learningItems:[item(wordId)]});const target=selection?compileDynamicAffixWordLabDecision(selection,{sourceKind:"teaching_dictionary",purpose:"readiness_preview"}):null;
   suffix.compiled=target?.ok??false;suffix.authority=target?.authority;suffix.introduction=profile.introduction;
   if(target?.ok)suffix.target=target.payload.words.lesson.find(w=>w.canonicalWordId===wordId);
   const other=[...profile.wordsByCanonicalId.values()].find(w=>w.canonicalWordId!==wordId&&w.affixVariant!==word.affixVariant)??[...profile.wordsByCanonicalId.values()].find(w=>w.canonicalWordId!==wordId);
   const otherSelection=other?selectDynamicAffixWordLab({profiles:[profile],learningItems:[item(other.canonicalWordId)]}):null;
   if(otherSelection){const practice=compileDynamicAffixWordLabDecision({...otherSelection,transfers:[word,...otherSelection.transfers.filter(w=>w.canonicalWordId!==wordId)].slice(0,3)},{sourceKind:"teaching_dictionary",purpose:"readiness_preview"});suffix.practiceCompiled=practice.ok;if(practice.ok)suffix.practice=practice.payload.words.lesson.find(w=>w.canonicalWordId===wordId);}
  }
  result.suffix=suffix;
 }
 return json(result);
}
export async function POST(_request:Request,{params}:Context){
 const actor=await requireAdminUser();const {wordId}=await params;if(!isUuid(wordId))return json({error:"Choose a Dictionary word."},400);
 try{const result=await publishApprovedCanonicalDictionaryWord(createServiceRoleClient(),actor.id,wordId);
  if(!result.handled)return json({error:"This word has no supported assigned lesson."},409);
  revalidateTag(TEACHING_DICTIONARY_EVIDENCE_TAG,{expire:0});revalidatePath("/admin/teaching-dictionary/lesson-updates");revalidatePath("/admin/teaching-dictionary/"+wordId);
  return json({published:true,skills:result.skills});
 }catch(error){return json({error:error instanceof Error?error.message:"Could not publish the approved facts."},409);}
}
