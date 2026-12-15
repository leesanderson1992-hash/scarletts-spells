/** Serialize draft saves, and put a barrier before authoritative Finish. */
export function createSpecialistCheckpointAutosave(options: {
  setTimer: (callback: () => void) => unknown;
  clearTimer: (timer: unknown) => void;
  onError: (error: unknown) => void;
}) {
  let timer: unknown = null;
  let stopped = false;
  let finishing = false;
  let latest: (() => Promise<void>) | undefined;
  let chain = Promise.resolve();
  const cancelTimer = () => {
    if (timer !== null) options.clearTimer(timer);
    timer = null;
  };
  const schedule = (save: () => Promise<void>) => {
    latest = save;
    if (stopped) return;
    cancelTimer();
    timer = options.setTimer(() => {
      timer = null;
      chain = chain.then(() => {
        // A timer may have fired while an earlier save was still in flight.
        if (!stopped) return save().then(() => { if (latest === save) latest = undefined; });
      }).catch(options.onError);
    });
  };
  return {
    schedule,
    stopAndDrain() {
      finishing = true;
      stopped = true;
      cancelTimer();
      // Finish carries the final answers and reflection itself. Discard queued
      // drafts, but do not let an already dispatched save arrive after Finish.
      return chain;
    },
    flushAndStop() {
      stopped = true;
      cancelTimer();
      const save = latest;
      if (!finishing && save) chain = chain.then(async () => {
        if (latest === save) { await save(); if (latest === save) latest = undefined; }
      }).catch(options.onError);
      return chain;
    },
    resume() {
      finishing = false;
      stopped = false;
      if (latest) schedule(latest);
    },
  };
}
