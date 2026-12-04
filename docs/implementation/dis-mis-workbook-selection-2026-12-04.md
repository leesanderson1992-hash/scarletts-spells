# Dis-/mis- workbook selection and saved reviews — 4 December 2026

The live browser retained a successful import result for teaching-dictionary-review-D4_MOR_PREFIXES_DIS_MIS-1 (8).xlsx: four Yes selections and four saved words. The seven words reported by the owner were marked Review in that file and were therefore not imported. The old result called the file Uploaded and did not list the skipped words. The family screen also described its saved subset as though every review had saved.

The completed dis-mis-review-completed.xlsx contains eleven Yes selections. Both the database import RPC and the complete importer action accepted all eleven inside rolled-back Production diagnostic transactions. Recovery then used the authenticated live upload UI to save that completed file. The page confirmed eleven saved words, no family tasks and eleven ready-to-publish drafts. Preview still showed all eleven after a full browser reload. Discredit retained Not or opposite. This recovery saved and staged facts; it did not publish another lesson version or deploy code.

The shared workbook reader now reports every unimported word and its row numbers, distinguishing Review/blank selections from intentional No selections. Bulk review shows these omissions explicitly and labels success Selected words saved. Ready prefix drafts now return Ready to publish, and the preview summary separates them from words needing information. Family-screen confirmation applies only to the reviews actually listed there. No Review or No row is automatically approved.

Validation: mixed-selection regression including retained alternate meanings; existing partial identity and canonical prefix workbook regressions; application and focused regression typechecks; focused lint (one pre-existing unused rootWorkflow warning). Full importer rollback proof verifies the original seven omitted words are reported and the completed file returns eleven ready drafts with no issues. Ignored local evidence: outputs/dis-mis-blockers-20261204/.

The code reporting changes require a separate authorised exact-SHA release. Live recovery is complete; the reporting changes are not yet deployed.
