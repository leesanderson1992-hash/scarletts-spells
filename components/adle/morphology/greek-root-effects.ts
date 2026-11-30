"use client";

export type ForgeSound = "single" | "five-hit";
export type ForgePlaybackResult = "ended" | "muted" | "cancelled" | "unavailable";
const ASSETS: Record<ForgeSound, string> = {
  single: "/adle/greek-roots/forge-selected-single.mp3",
  "five-hit": "/adle/greek-roots/forge-selected-five-hit-echo.mp3",
};

/** Own one controller per mounted Forge. No synthetic/substitute sound fallback. */
export function createForgeSoundPlayer() {
  let context: AudioContext | null = null;
  let active: { cancel: () => void } | null = null;
  let disposed = false;
  const buffers = new Map<ForgeSound, AudioBuffer>();

  function stop() { active?.cancel(); }

  function play(kind: ForgeSound, muted: boolean): Promise<ForgePlaybackResult> {
    stop(); // Rapid pointer/keyboard activation replaces, never layers, playback.
    if (muted) return Promise.resolve("muted");
    if (disposed || typeof window === "undefined" || !window.AudioContext) {
      return Promise.resolve("unavailable");
    }
    try { context ??= new window.AudioContext(); }
    catch { return Promise.resolve("unavailable"); }
    const audioContext = context;
    return new Promise(resolve => {
      const abort = new AbortController();
      let source: AudioBufferSourceNode | null = null;
      let finished = false;
      let watchdog: ReturnType<typeof setTimeout> | undefined;
      const job = { cancel: () => finish("cancelled") };
      function finish(result: ForgePlaybackResult) {
        if (finished) return;
        finished = true;
        clearTimeout(watchdog);
        abort.abort();
        if (source) {
          source.onended = null;
          if (result !== "ended") { try { source.stop(); } catch { /* Already stopped. */ } }
          source.disconnect();
        }
        if (active === job) active = null;
        resolve(result);
      }
      active = job;
      // Never leave lesson completion waiting forever for denied/failed audio.
      watchdog = setTimeout(() => finish("unavailable"), 10_000);
      // Resume is initiated synchronously in the user's click/Enter gesture.
      let resumed: Promise<void>;
      try { resumed = audioContext.resume(); }
      catch { finish("unavailable"); return; }
      void (async () => {
        try {
          let buffer = buffers.get(kind);
          if (!buffer) {
            const response = await fetch(ASSETS[kind], { signal: abort.signal });
            if (!response.ok) throw new Error("Forge recording unavailable");
            buffer = await audioContext.decodeAudioData(await response.arrayBuffer());
            if (finished) return;
            buffers.set(kind, buffer);
          }
          await resumed;
          if (finished) return; // A stale fetch/decode cannot start after stop/mute.
          if (audioContext.state !== "running") { finish("unavailable"); return; }
          source = audioContext.createBufferSource();
          source.buffer = buffer;
          source.connect(audioContext.destination);
          source.onended = () => finish("ended");
          source.start();
          clearTimeout(watchdog);
          // Stop before settling if suspended/lost output prevents onended.
          watchdog = setTimeout(() => finish("unavailable"), Math.ceil(buffer.duration * 1000) + 1000);
        } catch { finish("unavailable"); }
      })();
      // Avoid an unhandled resume rejection while fetch/decode is pending.
      void resumed.catch(() => finish("unavailable"));
    });
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    stop();
    buffers.clear();
    if (context) void context.close().catch(() => undefined);
    context = null;
  }
  return { play, stop, dispose };
}
