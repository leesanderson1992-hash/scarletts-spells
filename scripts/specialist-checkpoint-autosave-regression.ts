import assert from "node:assert/strict";
import { createSpecialistCheckpointAutosave } from "../lib/adle/specialist-checkpoint-autosave";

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
    await Promise.resolve();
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
  retry.writer.schedule(async () => { throw new Error("network failure"); });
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
  console.log("PASS: Finish cancels pending autosaves, drains in-flight saves, blocks late renders and preserves failed-Finish recovery.");
}
void main();
