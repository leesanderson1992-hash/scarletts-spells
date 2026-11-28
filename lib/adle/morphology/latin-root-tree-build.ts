import { latinRootFamilyPartIndex, latinRootPartSource, type LatinRootLessonFamily } from "./latin-root-lesson";
import type { OrderedBuildTarget } from "@/components/adle/activities/shared/ordered-build-engine";

export function latinRootTreeBuildModel(family: LatinRootLessonFamily) {
  const pieces = family.words.flatMap(word => word.parts.flatMap((part, index) => index === latinRootFamilyPartIndex(word) ? [] : [{ ...part, text:latinRootPartSource(part), id: `${word.id}:${index}` }]));
  const targets: OrderedBuildTarget[] = family.words.map(word => {
    const parts = word.parts.filter((_,index) => index !== latinRootFamilyPartIndex(word));
    return {
      id: word.id,
      expectedPieceIds: word.parts.flatMap((_, index) => index === latinRootFamilyPartIndex(word) ? [] : [`${word.id}:${index}`]),
      // Identical copies from the bank are interchangeable, including after resume.
      acceptedPieceIdsBySlot: parts.map(part => pieces.filter(piece => piece.text === latinRootPartSource(part) && piece.role === part.role && piece.meaning === part.meaning).map(piece => piece.id)),
    };
  });
  return { pieces, targets };
}
