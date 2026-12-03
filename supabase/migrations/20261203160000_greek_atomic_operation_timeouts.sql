begin;
-- The API otherwise inherits authenticator's eight-second limit. These
-- service-only transactions validate a whole governed release and retain all
-- source, ownership, approval, CAS and idempotency checks. No role-wide timeout
-- is changed; query and lock work remain bounded.
alter function public.adle_persist_canonical_intake(uuid,uuid,text,uuid,uuid,text,text,text,date,text,text,uuid,uuid,text,text) set statement_timeout to '30s';
alter function public.publish_adle_greek_bulk_review_v1(jsonb,text,text,uuid,uuid,uuid) set statement_timeout to '30s';
notify pgrst,'reload schema';
commit;
