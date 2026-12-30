-- Owner-authorised 30 December 2026: internal views remain backend-only.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
revoke all on
 public.teaching_dictionary_pair_latest_decisions,
 public.writing_context_observability,
 public.writing_current_occurrence_interpretations,
 public.writing_enrichment_event_resolution_metrics,
 public.writing_enrichment_metrics,
 public.writing_enrichment_rejection_metrics,
 public.writing_enrichment_replay_status,
 public.writing_shadow_health
from public,anon,authenticated;
grant select on
 public.teaching_dictionary_pair_latest_decisions,
 public.writing_context_observability,
 public.writing_current_occurrence_interpretations,
 public.writing_enrichment_event_resolution_metrics,
 public.writing_enrichment_metrics,
 public.writing_enrichment_rejection_metrics,
 public.writing_enrichment_replay_status,
 public.writing_shadow_health
to service_role;
notify pgrst,'reload schema';
commit;
