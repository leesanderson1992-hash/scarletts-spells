import assert from 'node:assert/strict';
import { legacyActivityState } from '../lib/adle/session-activity-completion';
import { partitionParentSessions, sessionProgressLabel } from '../lib/adle/parent-session-presentation';
import type { ParentAdleSession } from '../lib/adle/parent-session-service';
const base: ParentAdleSession = { assignmentId:'yesterday',assignmentDate:'2026-12-21',sessionNumber:1,state:'ready',stage:'specialist_lesson',reviewComplete:true,href:'/saved',requestId:null };
const older = { ...base, assignmentId:'older',assignmentDate:'2026-12-15',reviewComplete:false,reviewStage:'challenge_selection' };
const july = { ...base, assignmentId:'july',assignmentDate:'2026-07-09',state:'completed' as const,stage:'session_complete' };
const input = [older,july,base];const before=JSON.stringify(input);const partition=partitionParentSessions(input);
assert.equal(partition.current?.assignmentId,'yesterday');assert.deepEqual(partition.history.map(s=>s.assignmentId),['older','july']);assert.equal(JSON.stringify(input),before);
assert.equal(sessionProgressLabel(base),'Review complete — continue Word Lab');assert.equal(sessionProgressLabel(older),'Review not started');assert.equal(sessionProgressLabel(july),'Complete');
assert.equal(legacyActivityState([]),'empty');assert.equal(legacyActivityState([{sectionKey:'review_writing_challenge',status:'completed'}]),'empty');
assert.equal(legacyActivityState(Array.from({length:17},()=>({sectionKey:'lesson_dictation',status:'completed'}))),'completed');
assert.equal(legacyActivityState([{sectionKey:'lesson_dictation',status:'pending'}]),'ready');assert.equal(legacyActivityState([{sectionKey:'lesson_dictation',status:'ready'}]),'ready');
console.log('Parent session clarity: completed legacy work, incomplete work, current/history partition and labels passed.');

const archived = { ...older, state: 'archived' as const };
assert.equal(partitionParentSessions([archived, july]).current, null);
assert.equal(sessionProgressLabel(archived), 'Archived — outstanding words returned to scheduling');
assert.equal(partitionParentSessions([archived, base]).current?.assignmentId, base.assignmentId);
