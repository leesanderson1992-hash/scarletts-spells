# Suffix -wise: word review preparation — 13 December 2026

The owner approved the curriculum and selected otherwise, likewise, clockwise, anticlockwise, lengthwise, money-wise, time-wise, weather-wise and health-wise.

## Production data completed

Created D4_MOR_SUFFIXES_WISE in the Morphology / Derivational suffixes catalogue, with a non-enabled suffix profile and two meaning bins. Saved nine lesson review requests. Eight new lesson-word shells and clock are active Dictionary rows with in_review status; their proposed facts are NOT approved yet. Otherwise's prior approved facts are unchanged. Its existing resolver record was moved from Closed Compounds to WISE with its ID and event history preserved. All prior deassignments, including otherwise's Closed Compounds and Identify the Base decisions, were fingerprint-checked unchanged. The original fifteen suffix lessons remain enabled.

The guarded setup script was rehearsed in a rolled-back staging transaction (synthetic resolver fixture where staging lacked the Production record), then committed in Production. Evidence: root outputs/wise-suffix-20261213/production-setup.json; private operator helper root .tmp/wise-suffix-20261213/setup-review.cjs. Do not rerun as an unrelated migration.

## Workbook

Root outputs/wise-suffix-20261213/teaching-dictionary-review-D4_MOR_SUFFIXES_WISE-prefilled.xlsx contains all nine words, with meanings, British IPA, stress, spoken divisions, canonical parts, joins, sentences, target positions and bands. Supporting bases contains only missing meanings/facts for clock, like (similar adjective sense, preserving its existing verb sense), length, money and time. Existing otherwise sense/pronunciation are exactly retained.

Clockwise and anticlockwise need the clock family; likewise needs a separate similar-meaning like family; lengthwise needs the length family. Other applicable existing families are prefilled. No new family approval has been invented. The workbook was parsed by readReviewWorkbook and parseMultiSenseCsv with actual read-only Production family lookup: fourteen entries, nine lesson selections, five supporting entries and four family tasks. Hyphen joins and otherwise's original sense set match exactly.

Artifact-tool export required normalizing spreadsheet XML namespace prefixes, relationship targets and VML filename for the site's ExcelJS reader. The final file reopens correctly. Blank source cells were restored from the native template to avoid an artifact import blank-string index error. Hidden identity columns, hidden row 2, veryHidden option sheets and dropdowns were verified after export. Formula/package checks passed. These corrections are workbook packaging, not website changes.

## Code prepared, NOT deployed

Added WISE to the shared suffix curriculum/registry and meaning sort. Added adverb eligibility (retaining otherwise's reviewed conjunction sense) and correct hyphen join/ranges in its spelling teaching projection. The current live build does not yet contain this registration. Do not tell the owner this workbook can already be uploaded to WISE on Production. Do not activate the lesson before reviewed facts/publication and activity proof.

Focused wise-suffix-review-regression, shared suffix-curriculum-regression, full typecheck and relevant lint passed. No real new-word upload/publisher/Finish proof has been completed for WISE yet. Before releasing registration, complete the affected staging importer/resume/publisher checks and required named Finish/retry proof under AGENTS.md. Later activate only after owner word review and canonical activity verification. Application deployment still requires a bounded exact-SHA candidate, owner release authority and provider/scheduler gates. The original suffix retirement release remains unchanged.

## Uploader release preparation

Owner authorized releasing uploader support while retaining word approvals and leaving WISE inactive. Staging exposed missing meaning-bin selection, join-blind validation and the one-form/two-meaning activity count. Reviewed component glosses now select the exact two bins, with the existing otherwise gloss retained; ambiguous glosses remain blocked. WISE-only join-aware validation reuses the existing part-surface helper in the importer, native reader, transfer selector, payload validator and SQL publisher. Canonical parts and joins remain separate. The one-form meaning-sort recipe uses two distinct Build examples, contrasting meanings when both are represented, and retains the established eighteen-item assignment contract.

Migration supabase/migrations/20261213155331_wise_suffix_publish_scope.sql extends only the named canonical publisher scope, preserves both suffix publishers' non-WISE spelling checks, and normalizes only the newly provisioned inactive WISE profile's choice/introduction schema. It does not approve words or activate the lesson. Staging lacks the already released first-publication wrapper migration; the rollback fixture applies that existing migration for Production parity.

Focused regressions, existing curriculum regression, relevant lint and full typecheck passed. Release evidence is being recorded under root outputs/wise-suffix-20261213/release. Production activation must remain absent from ADLE_SUFFIX_CURRICULUM_ACTIVE_SKILLS; canonical suffix revalidation may include WISE for review and publication.
