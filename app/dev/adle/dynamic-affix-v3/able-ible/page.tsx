import { notFound } from "next/navigation";
import { canOpenAdleDesignPreview } from "@/lib/adle/design-preview-access";
import { dynamicAffixRuntime } from "@/lib/adle/morphology/dynamic-affix-runtime";
import fixture from "@/scripts/fixtures/able-ible-meaning-preview.json";
import { DynamicAffixV3InteractionFixture } from "../fixture";

export const dynamic = "force-dynamic";

/** Frozen published Dictionary facts captured by the read-only compiler proof. */
export default function AbleIbleMeaningPreview() {
  if (!canOpenAdleDesignPreview()) notFound();
  const payload = dynamicAffixRuntime(fixture);
  if (!payload) throw new Error("The reviewed -able/-ible preview is invalid.");
  return <DynamicAffixV3InteractionFixture assignmentId="dev-able-ible-meaning-parts-v1" items={[]} payload={payload} />;
}
