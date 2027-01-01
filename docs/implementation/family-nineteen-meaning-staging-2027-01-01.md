# Nineteen meaning records — staging proof and recovery checkpoint

The owner authorised testing all nineteen reviewed meaning records in staging,
then releasing passing cases while preserving workbook keys, existing lessons,
separate meanings and levelling. The approved grouping is recorded in
[the nineteen-word review](family-all-meaning-review-2027-01-01.md) and follows
the existing [core-family policy](../contracts/canonical-spelling-word-map-contract.md).

All nineteen are saved in staging. None of these nineteen has been applied in
Production. The Production rehearsal passed and rolled back. The release gate
still requires the complete staging native-browser receipt; it has not been
weakened to work around the current staging connection failure.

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

The Production rehearsal moves one current Bear animal membership from its mixed
source to the precise animal destination, preserving the original immutable
approval event and morphology identity. It also aligns two current display
labels, Plain and Plane, with their pre-existing precise defining senses.
These are explicit, narrow allowances, not deletion of historical evidence.

## Completed checks

| Check | Staging | Production |
|---|---|---|
| Complete transaction rehearsal | All 19 passed, no held cases | All 19 passed, rolled back |
| Save and preservation | All 19 saved; 422 saved snapshots and 54 release heads/currentness preserved | Not applied; rehearsal preserved 280 snapshots and 116 heads/currentness |
| Current and older-key workbooks | Both complete workbooks parsed all 19 words / 43 meaning rows | Awaiting release |
| Wrong-family rejection and authoring retries | Passed; no duplicate family or approval from retries | Awaiting release |
| Native list, precise Dictionary meanings, History and reload | 10 words / 23 base meanings passed | Awaiting release |
| Original proficiency groups and fixed synthetic evidence | All 194,040 original word/skill combinations unchanged | Baseline captured; final comparison pending |
| Published lesson readiness | Existing heads/currentness preserved during each save | Five affected registered rows unchanged in rehearsal; full 142-scope / 133-row before-snapshot captured |

The native staging checkpoints cover Bear, Fit, Mean, Plain, Plane, Right,
Board, Court, Draw and Even. Remaining native checks are Form, Quack, Ring,
Rock, Sink, Suit, Tick, Train and Whip. Read-only native checks made no browser
writes. Passing checkpoints are fingerprint-bound to the saved result and may
be resumed without repeating completed words or any data save.

## Required staging access repair

From approximately 10:53 UTC on 2027-01-01, staging independently failed through
the application, direct pooler connection, Supabase SQL connector and service
REST read. Session connections could not be checked out; transaction connections
timed out during authentication. Form's family page showed the temporary
connection fallback; the subsequent precise comparison page returned 503 while
checking sign-in. This is an access failure, not a completed Form teaching check.

The control plane still reported the staging project active and healthy. Logs
contained statement timeouts in the lesson-review queue path and later aborted
reads; these do not establish the cause. Production remained available. No
database reset, pause/restore, restart, billing change, security change, permission
change or environment change has been performed.

The existing Chrome profile was used in an ordinary tab to inspect the named
staging project's service controls. Supabase's last-used GitHub sign-in requires
the owner's authentication. The staging project is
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
release. This is a checkpoint, not the expected final queue. The final combined
staging proficiency recheck was blocked by the same connection failure and must
be rerun before release.

## Resume without duplicating work

1. Restore ordinary staging database/Auth/application access. Refresh the existing
   disposable native-test sessions and authorised Preview access cookie as needed;
   do not change access controls or create additional roles.
2. Run `family-nineteen-meaning-groups.cjs staging final` with `--require tsx/cjs`,
   then `family-nineteen-meaning-native.cjs staging --resume`. Do not rerun staging
   apply. Require the complete nineteen-word native receipt before promotion.
3. Revalidate the frozen Production source and receipt prerequisites. If concurrent
   lesson work has changed protected baselines, capture a fresh reviewed baseline
   in a new evidence attempt rather than overwrite old receipts or relax checks.
4. Run Production apply once, then independent verification, complete workbooks,
   native checks, full registered readiness comparison and original proficiency
   group comparison using the same fixed evidence. Inspect commit state before
   any retry after a lost connection.
5. Refresh the actual public queue and publish current-family/History links from
   the Production result, not staging-generated family keys. Recheck Scissors'
   distinct whole-word role in the final combined result.

The five `scripts/family-nineteen-meaning-*.cjs` operations preserve the frozen
reviewed semantics; they are not general automatic meaning classifiers. Their
receipts and private manifests are under
`outputs/adle-family-alignment/meaning-nineteen-release-20270101/`. Separate
Scissors receipts are under
`outputs/adle-family-alignment/meaning-nineteen-clear-20270101/`.

No application deployment, schema migration, AI policy, scheduler or Production
release-control change was needed or performed. The deployed application remains
`a168c8f6f3ce3eb293368d55da7e1556cd8f0a2e`. Three unrelated dirty documents remain
untouched. Script syntax and TypeScript typecheck passed. Raw manifests and
temporary browser credentials are private and are not committed.
