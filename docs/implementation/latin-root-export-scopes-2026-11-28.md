# Latin root review exports

The default Latin root workbook export contains only Needs attention words. Optional exports use the same mutually exclusive Already live, Ready to publish and Excluded groups as the review page. Unknown status values are rejected. Filtering happens before batches of 100 words are selected; all existing meanings of each selected word are retained. The separate active-pool snapshot remains available.

The page and workbook distinguish three action types from shared structured feedback:

- **Fix in spreadsheet:** select one reviewed teaching meaning, approve missing word parts, complete dictionary facts or choose a reviewed root family. Leaving a whole-base word out uses No; removing an existing lesson request still uses its Dictionary entry.
- **Needs lesson development:** reviewed spelling changes, linking vowels, multiple roots or a root combined with another base. Preserve the approved analysis. A word can also require spreadsheet fixes.
- **Other publishing requirements:** family size, combined lesson capacity or route availability. Complete facts alone do not imply publication readiness.

The workbook includes a read-only status and separate action columns, with pink spreadsheet actions and amber lesson-development actions. Guidance is informational: edits to these columns cannot change facts or selections on upload. Existing dropdowns and missing-field highlights remain. Excluded exports default to No, and their existing exclusion still applies. Uploading or exporting does not publish a lesson. Older Latin workbooks remain accepted.

The read-only Production projection found 77 Already live, 0 Ready to publish, 52 Needs attention and 3 Excluded. The prepared lesson package still has the exact current release key; this change adds no dictionary or learner writes and does not alter the lesson pool.

Validation covers mutually exclusive groups, omitted/explicit/invalid export statuses, pagination after filtering, combined editorial/development blockers, family-capacity requirements, dropdowns, excluded defaults, ignored guidance columns, selected-meaning import and legacy workbook import. TypeScript and targeted ESLint cover the application and regression scripts. Preview and Production browser checks verify the visible links and real downloaded workbooks.
