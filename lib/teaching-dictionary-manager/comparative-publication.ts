import { IRREGULAR_COMPARISON_SKILL } from "@/lib/adle/inflection/irregular";
import { irregularBootstrapPackage } from "./comparative-bootstrap";
import "server-only";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fingerprintSnapshotValue } from "@/lib/adle/composable-lesson/canonical-fingerprint";
import {
  compileComparativeLesson,
  validateComparativeLesson,
} from "@/lib/adle/inflection/lesson";
import { selectDegreeFamilies } from "@/lib/adle/inflection/selection";
import type {
  AdjectiveFamilyV1,
  ComparativeMicroSkill,
} from "@/lib/adle/inflection/contracts";
import { loadComparativeSelectionPool } from "@/lib/adle/inflection/readiness-loader";
import { canonicalComparativeReview } from "./comparative-drafts";
import {
  buildGovernedPackage,
  type GovernedCandidate,
} from "./governed-package";
import { saveBulkSkillApprovalsAsActor } from "./bulk-approval-service";
import { preflightItems } from "./governed-preflight";
import { ingReviewEnvironment } from "./ing-staging-scope";

async function checked<T>(
  query: PromiseLike<{ data: T; error: { message: string } | null }>,
) {
  const r = await query;
  if (r.error) throw new Error(r.error.message);
  return r.data;
}
const requestId = (text: string) => {
  const hash = createHash("sha256").update(text).digest("hex");
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-a${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
};

/** Publish one complete ready family. Original reviews survive interruptions and retry reuses the exact payload. */
export async function publishCanonicalComparativeFamily(
  db: SupabaseClient,
  actor: string,
  skill: ComparativeMicroSkill,
  base: string,
) {
  const environment = ingReviewEnvironment();
  if (!environment)
    throw new Error("Comparison publication requires a verified environment.");
  const pool = await loadComparativeSelectionPool({
    client: db,
    microSkillKey: skill,
    environmentKey: environment,
  });
  if (pool.status !== "ready" && skill !== IRREGULAR_COMPARISON_SKILL) throw new Error(pool.reason);
  const inactiveHead = pool.status !== "ready" ? await checked(db.from("adle_route_activation_heads")
    .select("current_revision_id").eq("environment_key", environment).eq("route_id", "comparative_superlative_word_lab")
    .eq("route_version", "v1").eq("micro_skill_key", skill).maybeSingle()) : null;
  if (inactiveHead) {
    const revision = await checked(db.from("adle_route_activation_revisions").select("activation_status")
      .eq("id", inactiveHead.current_revision_id).single());
    if (revision?.activation_status !== "paused") throw new Error("The current comparison release needs repair before publication; initial publication cannot replace an enabled or safety-revoked head.");
  }
  const expectedRevision = pool.status === "ready" ? pool.revision.id : inactiveHead?.current_revision_id ?? null;
  const review = await canonicalComparativeReview(db, skill, pool.status === "ready" ? pool.families : []);
  const row = review.rows.find((r) => r.family.words[0].word === base);
  if (!row?.compiled || row.blockers.length)
    throw new Error(
      row?.blockers.join(" ") || "Complete this adjective family first.",
    );
  const family = row.compiled;
  const published = pool.status === "ready" ? pool.families.find((f) => f.words[0].word === base) : undefined;
  if (
    published?.provenance.contentVersion === "canonical_comparison_v2" &&
    fingerprintSnapshotValue(published.words) ===
      fingerprintSnapshotValue(family.words) &&
    fingerprintSnapshotValue({content:published.content, supportingWords:published.supportingWords}) ===
      fingerprintSnapshotValue({content:family.content, supportingWords:family.supportingWords})
  )
    return { alreadyPublished: true };
  const rows = pool.status === "ready" ? [row] : review.rows.filter(r => r.compiled && !r.blockers.length);
  const bootstrap = pool.status !== "ready" ? irregularBootstrapPackage(rows.map(r => r.compiled!)) : null;
  const candidates: GovernedCandidate[] = [];
  const targetItems = rows.flatMap(r => r.selected.filter(w => r.compiled!.words.slice(1).some(target => target.canonicalWordId === w.id)));
  for (const item of targetItems) {
    const owner = rows.find(r => r.selected.some(w => w.id === item.id))!;
    const family = owner.compiled!;
    const payload = {
      ...item.payload,
      skillKeys: [skill],
      skillSenseIds: { [skill]: item.senseId },
      routeContents: [
        {
          routeId: "comparative_superlative_word_lab",
          routeVersion: "v1",
          microSkillKey: skill,
          wordMeaning: item.payload.definition,
          wordSum: item.payload.canonicalMorphology.wordSum,
          content: {
            familyKey: family.familyKey,
            degreeWords: family.words,
            transformations: family.transformations,
            lexicalVerification: family.lexicalVerification,
            pairedSentence: family.content.pairedSentence,
            sourceRefs: family.provenance.sourceRefs,
            groupFamily: family,
            comparison: owner.choices,
          },
        },
      ],
    };
    let source = `comparative-ready:${skill}:${fingerprintSnapshotValue(payload)}`;
    let draft = await checked(
      db
        .from("teaching_dictionary_manager_drafts")
        .select("id")
        .eq("canonical_word_id", item.id)
        .eq("source_reference", source)
        .limit(1)
        .maybeSingle(),
    );
    if (draft) {
      const existingVersions = await checked(
        db
          .from("teaching_dictionary_route_content_versions")
          .select("id")
          .eq("draft_id", draft.id),
      );
      if (existingVersions?.length) {
        const rolledBack = await checked(
          db
            .from("teaching_dictionary_route_content_rollbacks")
            .select("content_version_id")
            .in(
              "content_version_id",
              existingVersions.map((v) => v.id),
            ),
        );
        if (rolledBack?.length) {
          source += `:republish:${pool.status === "ready" ? pool.release.id : expectedRevision ?? "initial"}`;
          draft = await checked(
            db
              .from("teaching_dictionary_manager_drafts")
              .select("id")
              .eq("canonical_word_id", item.id)
              .eq("source_reference", source)
              .limit(1)
              .maybeSingle(),
          );
        }
      }
    }
    if (!draft)
      draft = await checked(
        db
          .from("teaching_dictionary_manager_drafts")
          .insert({
            canonical_word_id: item.id,
            normalised_word: item.payload.displayWord.toLowerCase(),
            dialect_code: "en-GB",
            payload,
            source_kind: "manual",
            source_reference: source,
            created_by: actor,
          })
          .select("id")
          .single(),
      );
    const versions = await checked(
      db.rpc("stage_teaching_dictionary_route_draft", {
        p_draft: draft!.id,
        p_actor: actor,
      }),
    );
    const id = (versions as string[])[0];
    await checked(
      db.rpc("review_teaching_dictionary_overview", {
        p_draft: draft!.id,
        p_actor: actor,
      }),
    );
    await checked(
      db.rpc("review_teaching_dictionary_route_content", {
        p_content_version: id,
        p_actor: actor,
      }),
    );
    candidates.push({
      id,
      canonicalWordId: item.id,
      route: payload.routeContents[0],
      dictionary: payload,
      reviewedBy: actor,
    });
  }
  const dependencies = pool.status === "ready" ? await checked(
    db
      .from("adle_curriculum_release_dependencies")
      .select("authority_id")
      .eq("release_manifest_id", pool.release.id),
  ) : [];
  const authorities = bootstrap ? bootstrap.authorities : await checked(
    db
      .from("adle_curriculum_dependency_authorities")
      .select("*")
      .in(
        "id",
        (dependencies ?? []).map((d) => d.authority_id),
      ),
  );
  const result = buildGovernedPackage({
    routeId: "comparative_superlative_word_lab",
    manifest: pool.status === "ready" ? pool.release.manifest_payload : bootstrap!.manifest,
    authorities: authorities ?? [],
    candidates,
  });
  if (!result.package || result.blockers.length)
    throw new Error(
      result.blockers.join(" ") || "Could not build the comparison package.",
    );
  const families = result.package.authorities.find(
    (a) =>
      a.authorityType === "adjective_degree_families" &&
      a.semanticProjection.microSkillKey === skill,
  )!.semanticProjection.families as AdjectiveFamilyV1[];
  const witnesses: Record<string, string[]> = {};
  for (let i = 0; i < families.length; i++) {
    const partner = families[(i + 1) % families.length];
    const selected = selectDegreeFamilies(
      "00000000-0000-4000-8000-000000000001",
      skill,
      families,
      preflightItems(skill, [
        families[i].words[1].canonicalWordId,
        partner.words[1].canonicalWordId,
      ]),
    );
    if (!selected.ok) throw new Error(selected.blockers.join(" "));
    const lesson = compileComparativeLesson(
      selected,
      `comparison-publication:${i}`,
    );
    if (!validateComparativeLesson(lesson))
      throw new Error("The complete comparison lesson failed compilation.");
    const compiledWords = [...lesson.words, ...lesson.families.flatMap(f => f.supportingWords ?? [])];
    for (const word of compiledWords)
      witnesses[word.canonicalWordId] = compiledWords.map(w => w.canonicalWordId);
  }
  const approvals = await saveBulkSkillApprovalsAsActor(
    {
      microSkillKey: skill,
      applyWordIds: targetItems.map((w) => w.id),
      senseIds: Object.fromEntries(
        targetItems.map((w) => [w.id, w.senseId]),
      ),
      excludeWordIds: [],
      clearWordIds: [],
      deassignWordIds: [],
      allowReassignment: false,
      requestId: requestId(result.package.packageSha256),
      sourceKind: "teaching_dictionary_import",
      workbookReadback: true,
    },
    actor,
  );
  if (!approvals.ok)
    throw new Error(
      approvals.blocked[0]?.reason ??
        approvals.error ??
        "Could not approve this family assignment.",
    );
  const launched = await checked(
    db.rpc("launch_teaching_dictionary_governed_package_v1", {
      p_route_id: "comparative_superlative_word_lab",
      p_micro_skill_key: skill,
      p_versions: candidates.map((c) => c.id),
      p_package: result.package,
      p_package_sha256: result.package.packageSha256,
      p_expected_revision: expectedRevision,
      p_environment: environment,
      p_preflight_fingerprint: fingerprintSnapshotValue({
        family,
        candidates: candidates.map((c) => c.id),
      }),
      p_actor: actor,
      p_compiler_witnesses: witnesses,
    }),
  );
  const actual = await loadComparativeSelectionPool({
    client: db,
    microSkillKey: skill,
    environmentKey: environment,
  });
  if (
    actual.status !== "ready" ||
    !actual.selectableFamilies.some(
      (f) =>
        fingerprintSnapshotValue(f.words) ===
        fingerprintSnapshotValue(family.words),
    )
  )
    throw new Error("Publication needs a retry to confirm runtime readback.");
  return { launchId: launched };
}
