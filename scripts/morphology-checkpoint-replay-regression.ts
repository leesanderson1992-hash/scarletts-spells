import assert from "node:assert/strict";
import { morphologyCheckpointReplayVersion } from "../lib/adle/morphology/checkpoint-replay";
const saved = { state: { stage: "build", buildIndex: 1, guidedBindings: ["discover", "split"] } };
assert.equal(morphologyCheckpointReplayVersion(saved, { state: { guidedBindings: ["discover", "split"], buildIndex: 1, stage: "build" } }, 20, 19), 20);
assert.equal(morphologyCheckpointReplayVersion(saved, saved, 20, 0), 20);
for (const changed of [{ state: { ...saved.state, buildIndex: 2 } }, { state: { ...saved.state, stage: "cover" } }, { state: { ...saved.state, guidedBindings: ["discover"] } }]) {
  assert.equal(morphologyCheckpointReplayVersion(saved, changed, 20, 19), null);
}
assert.equal(morphologyCheckpointReplayVersion(saved, saved, 20, 20), null);
assert.equal(morphologyCheckpointReplayVersion(saved, saved, 20, 21), null);
assert.equal(morphologyCheckpointReplayVersion(saved, saved, 20, -1), null);
assert.equal(morphologyCheckpointReplayVersion(saved, saved, 20, 1.5), null);
console.log("PASS: identical stale checkpoint acknowledged; changed/newer/invalid requests remain conflicts.");
