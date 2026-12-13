begin;

-- Older reviewed resolver rows use en_gb; the application requests en-GB.
-- Match the two British aliases at lookup time, retaining every row/evidence ID.
-- Keep the indexed stored columns unwrapped and return one canonical dialect.
do $migration$
declare
  body text;
  before_filter text := 'mapping.dialect_code = p_dialect_code';
  after_filter text := $new$mapping.dialect_code = any(case when lower(replace(p_dialect_code,'_','-'))='en-gb' then array['en-GB','en_gb'] else array[p_dialect_code] end)$new$;
  before_output text := '    mapping.dialect_code,';
  after_output text := $new$    case when mapping.dialect_code in ('en-GB','en_gb') then 'en-GB' else mapping.dialect_code end as dialect_code,$new$;
begin
  select pg_get_functiondef('public.find_resolver_visible_token_safe_canonical_mappings(text[],text,text)'::regprocedure) into body;
  if position(after_filter in body)=0 then
    if (length(body)-length(replace(body,before_filter,'')))/length(before_filter)<>1
      or (length(body)-length(replace(body,before_output,'')))/length(before_output)<>1 then
      raise exception 'BRITISH_RESOLVER_LOOKUP_FUNCTION_CHANGED';
    end if;
    execute replace(replace(body,before_filter,after_filter),before_output,after_output);
  elsif position(after_output in body)=0 then
    raise exception 'BRITISH_RESOLVER_LOOKUP_PARTIAL_CHANGE';
  end if;
end $migration$;

do $migration$
declare
  body text;
  previous text := 'word.dialect_code=mapping.dialect_code';
  replacement text := $new$word.dialect_code=any(case when mapping.dialect_code in ('en-GB','en_gb') then array['en-GB','en_gb'] else array[mapping.dialect_code] end)$new$;
begin
  select pg_get_functiondef('public.find_resolver_visible_token_safe_canonical_mappings_scoped(text[],text,text,text)'::regprocedure) into body;
  if position(replacement in body)=0 then
    if (length(body)-length(replace(body,previous,'')))/length(previous)<>1 then
      raise exception 'BRITISH_RESOLVER_WITHDRAWAL_FUNCTION_CHANGED';
    end if;
    execute replace(body,previous,replacement);
  end if;
end $migration$;

do $migration$
declare
  body text;
  previous text := 'word.dialect_code=p_dialect_code';
  replacement text := $new$word.dialect_code=any(case when lower(replace(p_dialect_code,'_','-'))='en-gb' then array['en-GB','en_gb'] else array[p_dialect_code] end)$new$;
begin
  select pg_get_functiondef('public.find_current_deassigned_micro_skill_keys_for_word(text,text,text)'::regprocedure) into body;
  if position(replacement in body)=0 then
    if (length(body)-length(replace(body,previous,'')))/length(previous)<>1 then
      raise exception 'BRITISH_RESOLVER_PAIR_SCOPE_FUNCTION_CHANGED';
    end if;
    execute replace(body,previous,replacement);
  end if;
end $migration$;

notify pgrst,'reload schema';
commit;
