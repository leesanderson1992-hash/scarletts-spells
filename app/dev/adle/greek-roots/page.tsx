import { notFound } from "next/navigation";
import { canOpenAdleDesignPreview } from "@/lib/adle/design-preview-access";
import { GreekRootPreview } from "@/components/adle/morphology/greek-root-preview";

export const dynamic = "force-dynamic";

export default function GreekRootsDesignPage() {
  if (!canOpenAdleDesignPreview()) notFound();
  return <GreekRootPreview />;
}
