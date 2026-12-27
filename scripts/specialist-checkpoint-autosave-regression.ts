import assert from "node:assert/strict";
import { createSpecialistCheckpointAutosave } from "../lib/adle/specialist-checkpoint-autosave";

import { createSpecialistDraftSession, recoverSpecialistDraft } from "../lib/adle/specialist-draft-journal";

function harness() {
  let next = 0;
  const timers = new Map<number, () => void>();
  const errors: unknown[] = [];
  const writer = createSpecialistCheckpointAutosave({
    setTimer(callback) { timers.set(++next, callback); return next; },
    clearTimer(timer) { timers.delete(timer as number); },
    onError(error) { errors.push(error); },
  });
  const tick = async () => {
    const batch = [...timers.values()]; timers.clear();
    batch.forEach(callback => callback());
    await new Promise<void>(resolve => setImmediate(resolve));
  };
  return { writer, errors, tick };
}

async function main() {
  // A reflection edit followed immediately by Finish must not send a late save.
  const queued = harness();
  let writes = 0;
  queued.writer.schedule(async () => { writes++; });
  await queued.writer.stopAndDrain();
  queued.writer.schedule(async () => { writes++; }); // final React render
  await queued.tick();
  assert.equal(writes, 0);

  // An already dispatched save must settle before authoritative Finish runs;
  // a second save waiting behind it must be discarded, not sent afterwards.
  const flight = harness();
  const order: string[] = [];
  let release!: () => void;
  const blocked = new Promise<void>(resolve => { release = resolve; });
  flight.writer.schedule(async () => { order.push("save started"); await blocked; order.push("save settled"); });
  await flight.tick();
  flight.writer.schedule(async () => { order.push("stale queued save"); });
  await flight.tick();
  const finishing = flight.writer.stopAndDrain().then(() => { order.push("Finish"); });
  await Promise.resolve();
  assert.deepEqual(order, ["save started"]);
  release(); await finishing;
  assert.deepEqual(order, ["save started", "save settled", "Finish"]);

  // A failed draft save cannot block final saving. A failed Finish can resume
  // autosaving the latest state, preserving retry/resume behavior.
  const retry = harness();
  let retryAttempts = 0;
  retry.writer.schedule(async () => { if (++retryAttempts === 1) throw new Error("network failure"); });
  await retry.tick(); await retry.writer.stopAndDrain();
  assert.equal(retry.errors.length, 1);
  retry.writer.schedule(async () => { writes++; });
  retry.writer.resume(); await retry.tick(); await retry.writer.stopAndDrain();
  assert.equal(writes, 1);
  retry.writer.resume(); // React Strict Mode cleanup/setup remains usable
  await retry.tick(); await retry.writer.stopAndDrain();
  assert.equal(writes, 1);

  const navigation = harness();
  let saved = 0;
  navigation.writer.schedule(async () => { saved++; });
  await navigation.writer.flushAndStop();
  assert.equal(saved, 1, "navigation flushes the latest debounce before it fires");
  navigation.writer.resume(); await navigation.tick();
  await navigation.writer.flushAndStop();
  assert.equal(saved, 1, "remount does not replay a successful draft");

  const failed = harness();
  let attempts = 0;
  failed.writer.schedule(async () => { if (++attempts === 1) throw Error("offline"); });
  await failed.writer.flushAndStop();
  assert.equal(failed.errors.length, 1);
  failed.writer.resume(); await failed.tick(); await failed.writer.flushAndStop();
  assert.equal(attempts, 2, "failed drafts survive navigation and can retry");
  const lostAck = harness();
  const calls: string[] = [];
  let serverVersion = 0;
  let clientVersion = 0;
  let lost = true;
  lostAck.writer.schedule(async () => {
    calls.push("first");
    if (serverVersion === 0) serverVersion = 1;
    if (lost) { lost = false; throw Error("acknowledgement lost"); }
    clientVersion = serverVersion;
  });
  await lostAck.tick();
  lostAck.writer.schedule(async () => { calls.push("newest"); assert.equal(clientVersion, 1); serverVersion++; clientVersion = serverVersion; });
  await lostAck.writer.flushAndStop();
  assert.deepEqual(calls, ["first", "first", "newest"], "retry the failed write before saving newer edits");
  assert.equal(serverVersion, 2);
  // Exercise the transport and durable journal together: a committed write
  // whose acknowledgement is lost must be retried before newer first answers.
  const durable = harness();
  const device = createSpecialistDraftSession({key:"proof",version:0,state:{answers:[]}});
  let server = {version:0,state:{answers:[] as string[]}};
  let online = false;
  const transportCalls: number[] = [];
  const schedule = (answers: string[]) => {
    const state = {answers};
    device.edit("plural_s_v1","plural_s_progress_v1",state);
    durable.writer.schedule(async () => {
      device.beginWrite(state);
      const expected = device.version();
      transportCalls.push(expected);
      if(expected === server.version)server={version:server.version+1,state};
      else assert.deepEqual(server.state,state,"only exact lost-ACK replay is idempotent");
      if(!online)throw Error("response lost after commit");
      device.acknowledge(state,server.version);
    });
  };
  schedule(["wrong first answer"]);
  await assert.rejects(durable.writer.flush(),/retry saving/);
  schedule(["wrong first answer","correction"]);
  const recovered = recoverSpecialistDraft(JSON.stringify(device.draft()),{
    stateVersion:server.version,state:server.state,adapterKey:"plural_s_v1",
    checkpointSchemaVersion:"plural_s_progress_v1",
  });
  assert.deepEqual(recovered?.state,{answers:["wrong first answer","correction"]});
  assert.equal(recovered?.baseVersion,1,"reload rebases the unsaved newer edit on the committed write");
  online=true;
  await durable.writer.flush();
  assert.deepEqual(transportCalls,[0,0,1]);
  assert.deepEqual(server,{version:2,state:{answers:["wrong first answer","correction"]}});
  assert.equal(device.draft(),undefined);
  assert.equal(device.version(),2);
  console.log("PASS: Finish cancels pending autosaves, drains in-flight saves, blocks late renders and preserves failed-Finish recovery.");
}
void main();
