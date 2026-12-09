"use client";

import { useEffect, useRef, useState } from "react";
import { TEACHING_SOUND_CREDITS, TEACHING_SOUNDS, type TeachingSoundKey } from "@/lib/adle/teaching-sounds";

let activeTeachingAudio: HTMLAudioElement | null = null;

/** Explicit listening works independently of automatic guide narration. */
export function TeachingSoundButton({ sound }: { sound: TeachingSoundKey }) {
  const clip = TEACHING_SOUNDS[sound];
  const audio = useRef<HTMLAudioElement>(null);
  const [status, setStatus] = useState<"idle" | "playing" | "ended" | "error">("idle");
  useEffect(() => {
    const element = audio.current;
    return () => {
      element?.pause();
      if (activeTeachingAudio === element) activeTeachingAudio = null;
    };
  }, []);

  async function play() {
    const element = audio.current;
    if (!element) return;
    window.speechSynthesis?.cancel();
    activeTeachingAudio?.pause();
    activeTeachingAudio = element;
    element.currentTime = 0;
    try { await element.play(); }
    catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) setStatus("error");
    }
  }

  return <span className="teaching-sound-control">
    <button type="button" className="teaching-sound-button" aria-label={clip.label}
      title={`${clip.label}: /${clip.ipa}/`} aria-busy={status === "playing"}
      data-teaching-sound={sound} data-playback-state={status} onClick={() => { void play(); }}>
      <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><path d="M4 2.5 13 8l-9 5.5Z" fill="currentColor" /></svg>
    </button>
    <a className="teaching-sound-credits" href={TEACHING_SOUND_CREDITS} target="_blank" rel="noopener noreferrer"
      aria-label="Sound recording credits (opens in a new tab)" title="Recording by Vealhurl · CC BY-SA 4.0">ⓘ</a>
    <audio ref={audio} src={clip.src} preload="none" aria-hidden="true"
      onPlaying={() => setStatus("playing")} onEnded={() => setStatus("ended")} onError={() => setStatus("error")} />
    {status === "error" ? <span className="teaching-sound-error" role="alert">Sound couldn’t play. Try again.</span>
      : <span className="sr-only" role="status">{status === "playing" ? "Playing sound." : status === "ended" ? "Sound played." : ""}</span>}
  </span>;
}
