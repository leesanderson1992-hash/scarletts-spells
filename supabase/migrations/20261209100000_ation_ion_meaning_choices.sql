begin;

-- Owner-approved shared choices: ATION lesson approval, 8 December 2026.
-- Add catalogue options only; do not rewrite any word fact or approval.
insert into public.canonical_teaching_dictionary_affix_meanings
  (part_kind,source_text,gloss,source_reference,reviewed_by)
values
  ('suffix','ation','The action of','Owner-approved ATION shared meaning choices, 2026-12-08','Katie Sanderson'),
  ('suffix','ation','The process of','Owner-approved ATION shared meaning choices, 2026-12-08','Katie Sanderson'),
  ('suffix','ation','The result of','Owner-approved ATION shared meaning choices, 2026-12-08','Katie Sanderson'),
  ('suffix','ion','The action of','Owner-approved ATION shared meaning choices, 2026-12-08','Katie Sanderson'),
  ('suffix','ion','The process of','Owner-approved ATION shared meaning choices, 2026-12-08','Katie Sanderson'),
  ('suffix','ion','The result of','Owner-approved ATION shared meaning choices, 2026-12-08','Katie Sanderson')
on conflict do nothing;

commit;
