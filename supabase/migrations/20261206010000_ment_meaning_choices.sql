begin;

-- Owner-requested Dictionary choices, shared by the editor, workbook and
-- import validation. Add choices without rewriting reviewed word facts or
-- invalidating the glosses in existing workbooks and issued lessons.
insert into public.canonical_teaching_dictionary_affix_meanings
  (part_kind, source_text, gloss, source_reference, reviewed_by)
values
  ('suffix', 'ment', 'The act of',
   'Owner requested separate -ment meaning options in the editor and workbook, Codex chat, 2026-12-06',
   'Katie Sanderson'),
  ('suffix', 'ment', 'The process of',
   'Owner requested separate -ment meaning options in the editor and workbook, Codex chat, 2026-12-06',
   'Katie Sanderson'),
  ('suffix', 'ment', 'The result of',
   'Owner requested separate -ment meaning options in the editor and workbook, Codex chat, 2026-12-06',
   'Katie Sanderson')
on conflict do nothing;

commit;
