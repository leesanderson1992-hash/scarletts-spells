# Apply, Operate and Cream — Production release

## Owner authority

On 2026-12-31 the owner approved releasing the tested Apply, Operate and Cream
core-family alignment to Production, preserving workbook keys, existing lessons,
levelling and ice cream's separate Ice link, followed by Production checks.
Policy: `REVIEWED_CORE_FAMILIES_V1`, owned by the canonical spelling word-map
contract. This decision record is separate from the shared decision log, which
belongs to another active thread and is preserved untouched.

## Reviewed application and data

Application code and the four schema migrations are unchanged from the final
staging proof at `1149e8b5389f3cb315506786686290b9b1fe6759`. The release commit
also records the owner's Production authority. The staged proof covers the
Dictionary, family list, native workbook, lesson previews/exports, saved lesson
reload and fixed-evidence proficiency comparisons.

Apply keeps `apply_verb_base_family`; its specific surface-use family moves to
History. All three existing Production meanings remain. The existing combined
review meaning is its compatibility primary reference, while the reviewed core
summary defines the family. Operate keeps `operate_verb_base_family`; its machine
and broad legacy-specific keys move to History. Its three base meanings and
both operation meanings remain. Cream keeps `cream_noun_base_family`; existing
approved dairy/skin facts are carried into the modern Dictionary review format,
as tested in staging. Ice cream gains its reviewed Cream component and retains
its original Ice approval. No word, precise definition, family, lesson target,
word–skill assignment or proficiency group is invented.

The source History keys remain usable in workbooks. Original approved events
and their component/meaning references are retained. Only explicitly reviewed
core successions project to the retained family; separate homonyms, roots and
grammatical relationships keep their earlier rules. Family teaching identity
and proficiency grouping remain separate.

## Release and verification receipts

Evidence directory:
`outputs/adle-family-alignment/core-meaning-release-20261231/`.
The final release receipt records schema/data application, exact application
SHA and deployment, authenticated candidate/public readbacks, native Production
checks, saved snapshots and release-head preservation, all completed-lesson
readiness, unchanged word–skill grouping and fixed-evidence levelling results.
It also records the normal scheduler delivery and safety monitor after cutover.

The project release hold and disabled Git main auto-deployment remain intact.
The deployed build receives its exact-SHA provider approval under the owner's
2026-10-09 standing permission. AI project, model, endpoint, retention, data
sharing, runtime/config fingerprints, learner authorisations and request/spend
limits remain unchanged. No further family cases are part of this release.

## Migration compatibility check

The initial Production attempt stopped at `CORE_FAMILY_SUCCESSION_PREIMAGE_CHANGED`
and rolled back completely. Production predates the separate classification
review field/guard present in staging. The initial core migration now recognises
both existing validator preimages and reads the optional field through the row's
JSON representation. It retains each environment's original equivalence,
reclassification, classification and sense-split guards without installing
staging-only features in Production.

`20261231172937_core_family_succession_schema_compatibility.sql` aligns an already
installed staging validator with that optional-field handling. The focused
`scripts/core-family-schema-compatibility-regression.cjs` runs Production's exact
validator preimage in a rolled-back staging transaction, exercises all three
core History links against a row without the optional column, rejects an
unreviewed classification object, and confirms the original guard clauses remain.
The installed staging authoring/workbook regression passes again afterwards.
The application UI remains byte-identical to the final R3 proof; the additional
release changes are this compatibility repair, its test and authority documents.
