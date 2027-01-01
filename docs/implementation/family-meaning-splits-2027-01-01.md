# Separate meaning families — staging and Production proof

Subsequent review: [all 19 remaining meaning records](family-all-meaning-review-2027-01-01.md)
are now presented as one owner-review batch. Ever's separate clear reference
repair is also verified in that follow-up; its queue counts are the newer checkpoint.

The owner approved staging tests and release of Bank, Bat, Fan, Jam, Light and
Pupil, keeping their two meanings separate and preserving workbook keys,
lessons and levelling. All six passed and are released. This uses the existing
[reviewed core-family policy](../contracts/canonical-spelling-word-map-contract.md),
without changing the family model or the deployed application.

| Word | First meaning group | Second meaning group |
|---|---|---|
| Bank | A place that looks after money | A river's edge |
| Bat | The animal | Equipment for hitting a ball |
| Fan | A supporter | A device that moves air |
| Jam | Fruit spread | Things blocked or stuck |
| Light | Brightness | Not heavy |
| Pupil | A learner at school | The opening in the eye |

Each word now has two current precise families. Its original mixed record and
raw member remain under History. Both precise destinations are mapped from
the older workbook key; an unmatched or ambiguous older row has no guessed
default and requires a meaning choice. This does not split related contexts:
traffic jams and mechanical jams remain within the same blocked/stuck group.

Production had no modern precise sense set for these six words. The operation
added the approved definitions and examples using the existing British
pronunciation, syllable and stress facts. The staging Bat already had an animal
sense: its exact original facts and analysis were retained and the sport sense
appended. Missing staging source records were disposable mirrors. Their added
historical morphology dependencies were retired after the atomic split, so no
active global morphology or original proficiency grouping changed.

## Verification

Both environments passed a complete transaction rehearsal and rollback before
the save. Production was independently read back. Every original fact and
approval ID is retained. Production's 280 saved lesson/review snapshots,
116 release heads and currentness, existing lesson bindings, learner evidence,
registry inputs and global morphology are unchanged. No word, lesson assignment
or proficiency group was created in Production.

Native headless browser checks read the compact family list, both Dictionary
meanings, History and reload state. Current and older-key workbooks each parsed
all twelve destinations. Wrong-meaning choices and changed definitions against
the frozen older-key mappings were rejected. Retrying authoring reused the same
families and approval records. The full published readiness comparison matched
all 133 registered lesson rows, including 128 released lessons across 13 routes.

Actual proficiency grouping was compared for all 410,172 original Production
word-and-skill combinations. The same fixed synthetic evidence produced the
same proficiency results across all 133 skills. This comparison did not add
learner evidence. Staging also retained every original group; its disposable
word mirrors use the existing QA inference exclusion.

The first Production Pupil eye page hit an unrelated root-language read timeout;
the strict native retry passed. The first independent verification overlapped a
workbook authoring-retry advisory lock. The test now releases that transaction
after each word; the independent verification and workbook checks then passed.
Neither interruption required an application change.

## Clear cases continued autonomously

Past's older adjective record and existing precise preposition family describe
related temporal/spatial uses. They now share the reviewed core, **“The time
before now, or beyond a point in time or place.”** The precise Dictionary facts
and analysis remain unchanged. Both workbook keys resolve to the existing
precise family, with the old record under History. A fresh source self-approval
records this current review rather than attributing it to a historical reviewer.
Pass/passed remain separate. Staging and Production rehearsal, preservation,
native read/reload and both-key resolution passed. The bound ED_FOR_T homophone
lesson's complete readiness result is unchanged.

Bowl's current container family and rolling-a-ball verb family were already
distinct. The container family lacked a precise Dictionary noun reference.
That existing definition is now appended as a noun sense and linked to the
original noun family, with a fresh named core confirmation. No Bowl family was
merged or created in Production. The original verb sense, pronunciation,
analysis and family are unchanged. Staging and Production rehearsal, actual
workbook parsing, wrong-family rejection, idempotent authoring retries, native
Dictionary/family readbacks and reloads passed. The five relevant base-word and
regular-ing scopes returned two registered readiness rows (the other three
base-word scopes have no registered row); both results are unchanged.

The final proficiency comparison still preserves every original group and the
same evidence results. The public review queue now contains 47 of the earlier
55 held records, including 19 meaning records. These are review records, not
47 duplicates. Uncertain mixed meanings remain unchanged. The receipt directory
contains `remaining-decisions.json` and a read-only next-review proposal.

## Receipts and operational scripts

Receipts and private source manifests are under
`outputs/adle-family-alignment/meaning-split-six-20270101/`. The owner-facing
`released-families.md` includes direct links to each current family and History.
Private files contain raw operational evidence and are not committed.

The `family-meaning-split-*` scripts use the frozen reviewed plans to rehearse,
apply or verify the six splits, test the actual workbook reader/writer, check
native readbacks, compare published readiness and compare proficiency groups. The `family-past-core-*`
scripts record Past's bounded related-core consolidation. Mutation scripts
require the saved reviewed source manifests and passing prerequisite receipts;
they are not general automatic semantic-classification tools.

The `family-bowl-meaning-*` scripts cover the separate noun reference and its
preservation, workbook, native and affected-readiness checks. The final aggregate
receipt is `completion-summary.json` in the same evidence directory.

The deployed application remains
`a168c8f6f3ce3eb293368d55da7e1556cd8f0a2e`. This is a data-only release through
existing audited writers. No deployment, schema, permission, AI policy,
scheduler or release-control change was made. TypeScript typecheck and syntax
checks for the operational scripts passed.
