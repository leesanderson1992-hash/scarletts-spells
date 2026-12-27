/** Serialize draft saves, retaining a failed write before accepting newer ones.
 * Replaying the exact failed write can recover a lost server acknowledgement. */
export function createSpecialistCheckpointAutosave(options: {
  setTimer: (callback: () => void) => unknown;
  clearTimer: (timer: unknown) => void;
  onError: (error: unknown) => void;
}) {
  let timer: unknown = null;
  let stopped = false;
  let finishing = false;
  let latest: (() => Promise<void>) | undefined;
  let failed: (() => Promise<void>) | undefined;
  let chain = Promise.resolve();
  const cancelTimer = () => {
    if (timer !== null) options.clearTimer(timer);
    timer = null;
  };
  const drain = async (flush = false) => {
    while ((!stopped || flush) && !finishing) {
      const save = failed ?? latest;
      if (!save) return;
      try {
        await save();
        if (failed === save) failed = undefined;
        if (latest === save) latest = undefined;
      } catch (error) {
        failed = save;
        options.onError(error);
        return;
      }
    }
  };
  const queue = () => { chain = chain.then(() => drain()); };
  const arm = () => {
    cancelTimer();
    timer = options.setTimer(() => { timer = null; queue(); });
  };
  return {
    schedule(save: () => Promise<void>) {
      latest = save;
      if (!stopped) arm();
    },
    async flush() {
      cancelTimer();
      chain = chain.then(() => drain());
      await chain;
      if (failed || latest)
        throw new Error("Your latest answers are kept. Please retry saving before continuing.");
    },
    stopAndDrain() {
      finishing = true;
      stopped = true;
      cancelTimer();
      // Finish carries the final answers itself. Wait for a dispatched write,
      // then discard queued drafts so none can arrive after completion.
      return chain;
    },
    flushAndStop() {
      stopped = true;
      cancelTimer();
      if (!finishing) chain = chain.then(() => drain(true));
      return chain;
    },
    resume() {
      finishing = false;
      stopped = false;
      if (failed || latest) arm();
    },
  };
}
