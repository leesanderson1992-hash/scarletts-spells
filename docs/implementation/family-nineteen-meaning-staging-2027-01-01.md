# Nineteen meaning records — staging and Production proof

The owner authorised testing all nineteen reviewed meaning records in staging,
then releasing passing cases while preserving workbook keys, existing lessons,
separate meanings and levelling. The approved grouping is recorded in
[the nineteen-word review](family-all-meaning-review-2027-01-01.md) and follows
the existing [core-family policy](../contracts/canonical-spelling-word-map-contract.md).

All nineteen are saved and fully verified in staging, including native browser
checks of all forty-three precise base meanings. The owner completed the
dashboard sign-in, a staging-only service restart restored access, and the
preservation and levelling checks passed again. A fresh complete Production
rehearsal also passed and rolled back. All nineteen are now committed in
Production with no held cases. Independent data, workbook, native browser,
lesson-readiness and levelling readbacks passed for the complete batch.

## Approved result

Nine words share related precise meanings in one family: Fit, Plain, Plane,
Court, Draw, Form, Sink, Suit and Whip. Ten retain distinct cores: Bear, Mean,
Right, Board, Even, Quack, Ring, Rock, Tick and Train. Together these cover
thirty current core families and forty-three precise base meanings. Mean's
existing message/verb family remains separate from its middle/intermediate
family; Tick has three groups. Meanwhile, Ringing and Suits retain the reviewed
member meanings and component links.

Every original precise Dictionary fact, pronunciation and analysis is retained.
Missing approved precise meanings are appended through the existing shared
audited writer, without assigning them to lessons. Mixed older family records
use History mappings to their exact destinations. An ambiguous older workbook
row requires a meaning choice rather than silently selecting a different core.

The committed review moved one current Bear animal membership from its mixed
source to the precise animal destination, preserving the original immutable
approval event and morphology identity. It also aligned two current display
labels, Plain and Plane, with their pre-existing precise defining senses.
These are explicit, narrow allowances, not deletion of historical evidence.

## Completed checks

| Check | Staging | Production |
|---|---|---|
| Complete transaction rehearsal | All 19 passed, no held cases | All 19 passed, rolled back |
| Save and preservation | All 19 saved; 422 saved snapshots and 54 release heads/currentness preserved | All 19 committed; 280 snapshots and 116 heads/currentness preserved |
| Current and older-key workbooks | Both complete workbooks parsed all 19 words / 43 meaning rows | Both complete workbooks parsed all 19 words / 43 meaning rows |
| Wrong-family rejection and authoring retries | Passed; no duplicate family or approval from retries | Passed; no duplicate family or approval from retries |
| Native list, precise Dictionary meanings, History and reload | All 19 words / 43 base meanings passed | All 19 words / 43 base meanings passed |
| Original proficiency groups and fixed synthetic evidence | All 194,040 original word/skill combinations unchanged | All 410,172 original combinations unchanged; same-evidence comparisons passed across 133 skills |
| Published lesson readiness | Existing heads/currentness preserved during each save | Five affected rows unchanged in rehearsal; final 142-scope comparison matched all 133 registered rows, including 128 released lessons across 13 routes |

The native checkpoints in both environments cover all nineteen words. Read-only native
checks made no browser writes and reported no client errors. Passing checkpoints
are fingerprint-bound to the saved result; the completed pre-outage cases were
resumed without repeating any data save. Independent verification and the final
combined proficiency check passed after recovery.

## Staging access recovery

From approximately 10:53 UTC on 2027-01-01, staging independently failed through
the application, direct pooler connection, Supabase SQL connector and service
REST read. Session connections could not be checked out; transaction connections
timed out during authentication. Form's family page showed the temporary
connection fallback; the subsequent precise comparison page returned 503 while
checking sign-in. Form's complete native check passed after access recovery.

During the outage, the control plane still reported the staging project active and healthy. Logs
contained statement timeouts in the lesson-review queue path and later aborted
reads; these do not establish the cause. Production remained available. No
database reset, pause/restore, billing change, security change, permission
change or environment change was performed.

The existing Chrome profile was used in an ordinary tab to inspect the named
staging project's service controls. The owner completed Supabase's GitHub sign-in.
A restart of this staging project restored ordinary database, Auth and application
access. A startup Auth 521 cleared once services finished starting. The saved
nineteen records, original evidence and snapshots remained intact. The original
outage's cause is unproven; no application or schema repair was needed. The staging project is
`qkpjbajicacbrphthibk`, **Scarletts Spells ADLE disposable staging 2026-10-25**.
Production is the separate project `wwohrqtunajrbwxyssjf`.

## Separate clear case completed

Scissors' existing approved plural-only noun now has its missing precise
Dictionary reference on the original `scissors_noun_base_family` key. Its exact
definition, example, British pronunciation and whole-word base are reused. The
verb Scissor remains separate; no `scissor + s` interpretation or new Production
word/family was introduced. Staging and Production rehearsal, save, independent
verification, native read/reload and workbook checks passed. Original snapshots,
heads/currentness, learner evidence and global levelling inputs were preserved.

The public queue was 45 after this separate repair and before the nineteen-word
release. The final public readback contains 26 remaining review records. A final
Scissors native and workbook recheck passed with its original key, whole-word
meaning and separate Scissor rejection intact. Earlier queue/proof receipts are
archived separately. The final combined
staging proficiency recheck was initially blocked by the same connection failure;
it passed after recovery with every original group and same-evidence result unchanged.

## Interrupted Production connection

The first Production apply connection stalled before any commit was confirmed.
An independent read of all nineteen source words, precise sets, analyses,
metadata and raw family revisions matched the frozen pre-release source.
Protected lesson inputs, heads/currentness and readiness scopes also remained
unchanged. The old local process was stopped, its uncommitted attempt and before
snapshot were archived, and the checked retry committed all nineteen cases.
The batch client now has a ninety-second query timeout and TCP keepalive in
addition to the existing server statement and connection timeouts. No semantic
or preservation check was relaxed.

## Release sequence and operational safeguards

Staging access was restored with the existing roles and normal disposable admin
sessions. The final group comparison and fingerprint-bound native resume passed
before Production apply was allowed. The complete staging save was not repeated.

Production source guards and protected baselines were revalidated. The failed
uncommitted attempt was archived before retry, retaining its own before-snapshot
and receipts. The committed result passed independent
verification, both complete workbooks, full registered readiness and the same
fixed-evidence proficiency comparison. Native checks confirmed all nineteen
words and forty-three precise base meanings in the public admin pages, with
History, member visibility and reloads. Authoring retries roll back per word and
create no committed assignments.

`released-families.md` uses actual Production result keys for direct current
family, History and Dictionary links. `remaining-review-records.md` provides
direct resolution links for all 26 remaining records. They comprise 13 approval
provenance/role records, ten Dictionary-fact records, two core-meaning reviews
and one existing-meaning/base confirmation; they are not 26 duplicate families.

## Owner pronunciation clarification

The owner selected full, careful British English for every word, including the
three-syllable teaching form **choc-o-late**. The shared
[pronunciation authoring standard](../contracts/canonical-spelling-word-map-contract.md#pronunciation-authoring-standard)
now records that policy, with an authoring-contract link. Audio, IPA, stress and
spoken syllable count must agree with the selected pronunciation; written
syllable and morphology boundaries remain separate facts. Corpus-wide
pronunciation alignment remains review work. Chocolate's current legacy IPA and
three-syllable count need alignment, and its precise modern Dictionary set is
still missing. No corpus-wide pronunciation rewrite was made in this release.

The five `scripts/family-nineteen-meaning-*.cjs` operations preserve the frozen
reviewed semantics; they are not general automatic meaning classifiers. Their
receipts and private manifests are under
`outputs/adle-family-alignment/meaning-nineteen-release-20270101/`. Separate
Scissors receipts are under
`outputs/adle-family-alignment/meaning-nineteen-clear-20270101/`.
The aggregate final receipt is `completion-summary.json` in the nineteen-word
directory, alongside `released-families.md` and `remaining-review-records.md`.

No application deployment, schema migration, AI policy, scheduler or Production
release-control change was needed or performed. The deployed application remains
`a168c8f6f3ce3eb293368d55da7e1556cd8f0a2e`. Three unrelated dirty documents remain
untouched. Script syntax and TypeScript typecheck passed. Raw manifests remain
private and uncommitted; temporary browser credentials and access-cookie files
were removed after verification.
