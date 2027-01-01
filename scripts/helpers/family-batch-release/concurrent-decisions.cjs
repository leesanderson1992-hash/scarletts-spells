const { fs, a, D, q, plain } = require('./common.cjs');

// A concurrent lesson review may acknowledge the new self link without changing
// teaching facts. Check the original immutable history before accepting it.
async function verifyConcurrentApprovals(comparable, after) {
  const table = 'teaching_dictionary_current_candidate_decisions';
  if (comparable.protectedData[table].hash === after.protectedData[table].hash) return [];
  const cutoff = fs.statSync(D + 'production-apply-before.private.json').mtime.toISOString();
  const columns = 'id,environment_key,canonical_word_id,micro_skill_key,sense_id,action,pronunciation_id,rule_revision,fact_snapshot,fact_fingerprint,request_id,reviewed_by,source_kind,recorded_at,event_sequence';
  const historical = `select distinct on(environment_key,canonical_word_id,micro_skill_key,sense_id) ${columns} from teaching_dictionary_candidate_decision_events where recorded_at <= $1 order by environment_key,canonical_word_id,micro_skill_key,sense_id,event_sequence desc`;
  const originalHash = (await q(`with t as (${historical}) select count(*)::int count,md5(coalesce(string_agg(row_to_json(t)::text,'' order by row_to_json(t)::text),'')) hash from t`, [cutoff]))[0];
  a.deepEqual(originalHash, comparable.protectedData[table], 'Original candidate history changed');
  const old = plain(await q(historical, [cutoff]));
  const current = plain(await q('select * from teaching_dictionary_current_candidate_decisions'));
  a.equal(current.length, old.length, 'Concurrent review changed the candidate scope');
  const key = r => [r.environment_key,r.canonical_word_id,r.micro_skill_key,r.sense_id].join(':');
  const plan = JSON.parse(fs.readFileSync(D + 'reviewed-production-plan.private.json'));
  const changes = [];
  for (const prior of old) {
    const next = current.find(r => key(r) === key(prior));
    a(next, 'Original candidate disappeared');
    if (next.id === prior.id) { a.deepEqual(next, prior); continue; }
    for (const field of ['environment_key','canonical_word_id','micro_skill_key','sense_id','action','pronunciation_id','rule_revision','reviewed_by','source_kind']) a.deepEqual(next[field],prior[field],field);
    a.equal(next.action,'approve');
    a.deepEqual({...next.fact_snapshot,familyLinkIds:[]},{...prior.fact_snapshot,familyLinkIds:[]},'Concurrent review changed teaching facts');
    const earlier = prior.fact_snapshot.familyLinkIds ?? [], later = next.fact_snapshot.familyLinkIds ?? [];
    for (const id of earlier) a(later.includes(id),'Original approved family link disappeared');
    const additions = later.filter(id => !earlier.includes(id));
    a(additions.length > 0);
    const entries = plan.entries.filter(e => e.wordId === next.canonical_word_id);
    a(entries.length > 0);
    for (const id of additions) {
      const link = (await q('select * from teaching_dictionary_sense_family_membership_events where id=$1',[id]))[0];
      a(link && link.action === 'approve' && link.canonical_word_id === next.canonical_word_id && link.sense_id === next.sense_id);
      a(entries.some(e => e.linkRequestId === link.request_id && e.familyKey === link.family_key),'Concurrent review added a link outside the released plan');
      a((await q('select id from teaching_dictionary_current_sense_family_memberships where id=$1',[id])).length === 1);
    }
    changes.push({word:entries[0].word,skill:next.micro_skill_key,previousApproval:prior.id,currentApproval:next.id,teachingFactsUnchanged:true,originalLinksRetained:true,newLinksFromReleasedPlan:additions});
  }
  a(changes.length > 0);
  comparable.protectedData[table] = after.protectedData[table];
  return changes;
}
module.exports = { verifyConcurrentApprovals };
