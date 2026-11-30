import type { GreekRootReviewContent } from "./greek-root-review-content";
import type { LatinRootPartRole } from "@/lib/adle/morphology/latin-root-morphology";
import type { GreekRootProgressContext } from "@/lib/adle/morphology/greek-root-progress";
import { greekForgeBank } from "@/lib/adle/morphology/greek-activity-progress";
import { reviewPresentation } from "./greek-root-review-presentation";

/** Explicit synthetic presentation adapter, NOT canonical admission/compiler. */
export function syntheticGreekProgressContext(content: GreekRootReviewContent): GreekRootProgressContext {
  const { FAMILIES, TEACHING } = reviewPresentation(content);
  const parts = content.words.flatMap(w => w.parts.map(p => ({ text: p.surfaceText, gloss: p.gloss, role: p.kind as LatinRootPartRole })));
  return { content: { id: content.id, families: FAMILIES }, oraclePageCount: TEACHING.pages.length + 1,
    words: FAMILIES.flatMap(f => f.words).map(w => {
      const source = content.words.find(x => x.id === w.id)!;
      const tiles = source.parts.map(p => ({ id: p.id, text: p.surfaceText, gloss: p.gloss, role: p.kind as LatinRootPartRole }));
      if (source.apollo.options.some(o => !o.id)) throw new Error("synthetic_archery_ids_missing");
      return { id: w.id, rootRange: source.targetFamilyComponent.displayRange, expectedForgePieceIds: tiles.map(t => t.id),
        forgeBankPieceIds: greekForgeBank(tiles, parts).map(t => t.id), archeryChoices: source.apollo.options.map(o => ({ id: o.id!, correct: o.text === source.word })) };
    }) };
}
