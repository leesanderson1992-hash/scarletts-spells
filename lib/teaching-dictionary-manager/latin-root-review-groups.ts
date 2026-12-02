import {rootWorkflow,DEFAULT_ROOT_SKILL,type RootReviewSkill} from "./root-workflow";
export type LatinRootReviewListRow = {
  id: string; word: string; href: string; note: string; root: string;
  familyKey?: string; active: boolean; ready: boolean; excluded: boolean; issues: string[];
  spreadsheetFixes?: string[]; lessonDevelopment?: string[];
};
export type LatinRootReviewStatus = "already-live" | "ready-to-publish" | "needs-attention" | "excluded";
export type LatinRootReviewGroup = {
  key: LatinRootReviewStatus; label: string; description: string;
  rows: (LatinRootReviewListRow & LatinRootWorkbookReview & { nextSteps: string[] })[];
};
export type LatinRootWorkbookReview = {
  status: string; spreadsheetFixes: string[]; lessonDevelopment: string[]; publicationRequirements: string[];
};
export const LATIN_ROOT_REVIEW_BATCH_SIZE = 100;

/** Omitted status always means Needs attention, including direct/old download links. */
export function latinRootExportGroup(groups: readonly LatinRootReviewGroup[], status: string | null = null) {
  return groups.find(group => group.key === (status ?? "needs-attention"));
}

export function latinRootExportBatch(group: LatinRootReviewGroup, batch: number) {
  return Number.isSafeInteger(batch) && batch > 0
    ? group.rows.slice((batch - 1) * LATIN_ROOT_REVIEW_BATCH_SIZE, batch * LATIN_ROOT_REVIEW_BATCH_SIZE) : [];
}

/** Display groups mirror publication gates; complete word facts alone do not make a family publishable. */
export function groupLatinRootReview(input: {
  rows: readonly LatinRootReviewListRow[];
  familySummary: readonly { familyKey: string; ready: number }[];
  headStatus: string; skill?:RootReviewSkill;
}): LatinRootReviewGroup[] {
  const groups: LatinRootReviewGroup[] = [
    { key: "already-live", label: "Already live", description: `These reviewed word meanings are already available in the ${rootWorkflow(input.skill??DEFAULT_ROOT_SKILL).language} lesson.`, rows: [] },
    { key: "ready-to-publish", label: "Ready to publish", description: "These words meet the word and family requirements and can be added by publishing the reviewed pool.", rows: [] },
    { key: "needs-attention", label: "Needs attention", description: "Check the action beside each word. A lesson limitation does not mean its dictionary analysis is wrong.", rows: [] },
    { key: "excluded", label: "Excluded", description: "These words were excluded or deassigned. They stay out unless you explicitly approve them again.", rows: [] },
  ];
  const capacity = input.familySummary.filter(f => f.ready >= 2).map(f => f.ready).sort((a, b) => b - a).slice(0, 2).reduce((sum, n) => sum + n, 0);
  for (const row of input.rows) {
    const nextSteps: string[] = [];
    const spreadsheetFixes = [...(row.spreadsheetFixes ?? row.issues)];
    const lessonDevelopment = [...(row.lessonDevelopment ?? [])];
    const publicationRequirements: string[] = [];
    let key: LatinRootReviewStatus;
    if (row.excluded) key = "excluded";
    else if (row.active) key = "already-live";
    else {
      nextSteps.push(...row.issues);
      if (row.ready) {
        const family = input.familySummary.find(f => f.familyKey === row.familyKey);
        if (!family || family.ready < 2) publicationRequirements.push("Word facts are complete. Add at least one more compatible reviewed word to this root family before publishing.");
        if (capacity < 5) publicationRequirements.push("Publishing needs at least five compatible words across one or two eligible root families.");
        if (input.headStatus !== "enabled"&&!(input.skill==="D4_MOR_ROOTS_COMMON_GREEK_ROOTS"&&!input.headStatus)) publicationRequirements.push("The root lesson route must be enabled before publishing.");
      }
      nextSteps.push(...publicationRequirements);
      key = row.ready && !nextSteps.length ? "ready-to-publish" : "needs-attention";
    }
    const group = groups.find(group => group.key === key)!;
    const attention = key === "needs-attention";
    group.rows.push({ ...row, status: group.label, nextSteps: [...new Set(nextSteps)],
      spreadsheetFixes: attention ? [...new Set(spreadsheetFixes)] : [],
      lessonDevelopment: attention ? [...new Set(lessonDevelopment)] : [], publicationRequirements });
  }
  return groups;
}
