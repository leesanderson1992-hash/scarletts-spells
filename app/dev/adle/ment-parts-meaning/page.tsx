import { notFound } from "next/navigation";
import { canOpenAdleDesignPreview } from "@/lib/adle/design-preview-access";
import { dynamicAffixRuntime } from "@/lib/adle/morphology/dynamic-affix-runtime";
import type { DynamicAffixLessonPayloadV3 } from "@/lib/adle/morphology/affix-word-lab";
import snapshot from "@/data/adle/fixtures/ment-parts-meaning.json";
import { MentPartsMeaningFixture } from "./fixture";
export default function MentPartsMeaningPage() {
 if (!canOpenAdleDesignPreview()) notFound();
 const payload=dynamicAffixRuntime(snapshot as unknown as DynamicAffixLessonPayloadV3);
 if(!payload) throw new Error("Invalid -ment activity fixture");
 return <MentPartsMeaningFixture payload={payload}/>;
}
