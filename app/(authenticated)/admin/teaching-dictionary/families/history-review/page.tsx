import Link from "next/link";
import {notFound} from "next/navigation";
import {requireAdminUser} from "@/lib/admin/access";
import {createServiceRoleClient} from "@/lib/supabase/service-role";
import {familyManagementEnabled} from "@/lib/teaching-dictionary-manager/family-management";
import {loadFamilyDispositionReview} from "@/lib/teaching-dictionary-manager/family-disposition";
import {DispositionReview} from "./review";
export const dynamic="force-dynamic";
export default async function HistoryReviewPage({searchParams}:{searchParams:Promise<{family?:string}>}){
 await requireAdminUser();if(!familyManagementEnabled())notFound();
 const {family}=await searchParams;if(!family||!/^[a-z0-9_]{1,240}$/.test(family))notFound();
 const db=createServiceRoleClient();
 const source=await db.from("teaching_dictionary_families_with_current_meaning").select("canonical_family_key,review_status,base_lemma").eq("family_key",family).order("revision",{ascending:false}).limit(1).maybeSingle();
 if(source.error)throw Error("The family record could not load.");
 if(source.data&&source.data.review_status!=="retired"&&source.data.canonical_family_key!==family)return <main className="mx-auto max-w-5xl p-4"><h1 className="text-xl font-semibold">Older {source.data.base_lemma} workbook links</h1><p className="my-3 text-sm">This older key follows its reviewed successor. Manage its current meaning and members under the retained family.</p><Link className="underline" href={`/admin/teaching-dictionary/families?family=${source.data.canonical_family_key}`}>Open the retained family →</Link></main>;
 const review=await loadFamilyDispositionReview(db,family);
 return <main className="mx-auto max-w-5xl p-4 text-[color:var(--ink)] sm:p-6"><Link prefetch={false} className="text-sm underline" href={`/admin/teaching-dictionary/families?filter=history&family=${family}`}>← Family History</Link><h1 className="mt-3 text-xl font-semibold">Review older {review.base} workbook links</h1><p className="mt-1 text-sm">{review.originalMeaning}</p><p className="my-3 text-xs">Choose the approved meaning and relationship each older row should use. Saving records a new review; earlier decisions, lessons and levelling are retained.</p><DispositionReview review={review}/></main>;
}
