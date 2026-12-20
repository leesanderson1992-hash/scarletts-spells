"use client";

import { useEffect, useRef, useState } from "react";
import { speakAuthoredNarration, type NarrationKind } from "./narration";
import { deviceSpeechText, type DevicePronunciation } from "@/lib/adle/device-pronunciation";

export function speakWord(word: string, rate = 0.8): void {
  speakAuthoredNarration(word, rate <= 0.7 ? "dictation" : "word");
}

export function usePreferredBritishAudio(word: string, kind: NarrationKind = "word", deviceOnly = false,
  recordingKind?: "word" | "sentence", selection?: { senseId: string; ipa: string }, fallbackPronunciation?: DevicePronunciation) {
  const [lookup, setLookup] = useState<{ key: string; src: string | null } | null>(null);
  const needsLookup = !deviceOnly && kind !== "guide" && Boolean(word.trim()) && word.length <= 500;
  const preferredKind = recordingKind ?? (kind === "dictation" ? "sentence" : "word");
  const senseId = selection?.senseId;
  const ipa = selection?.ipa;
  const lookupKey = `${preferredKind}:${word}:${senseId ?? ""}:${ipa ?? ""}`;
  const lookingUp = needsLookup && lookup?.key !== lookupKey;
  const recordingSrc = !deviceOnly && lookup?.key === lookupKey ? lookup.src : null;
  const audio = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    if (!needsLookup) return;
    const controller = new AbortController();
    let active = true;
    const timeout = window.setTimeout(() => {
      controller.abort();
      if (active) setLookup({ key: lookupKey, src: null });
    }, 2000);
    void fetch("/api/teaching-dictionary/british-recording", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: word, kind: preferredKind, senseId, ipa }),
      signal: controller.signal,
    }).then(async response => response.ok ? await response.json() as { src: string | null } : { src: null })
      .then(result => { if (active && !controller.signal.aborted) setLookup({ key: lookupKey, src: result.src }); })
      .catch(() => { if (active) setLookup({ key: lookupKey, src: null }); })
      .finally(() => { window.clearTimeout(timeout); });
    return () => { active = false; window.clearTimeout(timeout); controller.abort(); };
  }, [preferredKind, word, needsLookup, lookupKey, senseId, ipa]);
  async function play() {
    if (lookingUp) return;
    if (recordingSrc) {
      try {
        window.speechSynthesis?.cancel();
        audio.current?.pause();
        const clip = new Audio(recordingSrc);
        audio.current = clip;
        await clip.play();
        return;
      } catch { /* A missing or unsupported clip falls back to device speech. */ }
    }
    speakAuthoredNarration(word, kind, fallbackPronunciation ?? (selection ? { word, ipa: selection.ipa } : undefined));
  }
  return { play, lookingUp, deviceText: !lookingUp && !recordingSrc ? deviceSpeechText(word, fallbackPronunciation ?? (selection ? { word, ipa: selection.ipa } : undefined)) : undefined };
}

export function HearWordButton(props: {
  word: string;
  label?: string;
  muted?: boolean;
  kind?: NarrationKind;
  recordingKind?: "word" | "sentence";
  deviceOnly?: boolean;
  selection?: { senseId: string; ipa: string };
  fallbackPronunciation?: DevicePronunciation;
  iconOnly?: boolean;
}) {
  const { play, lookingUp, deviceText } = usePreferredBritishAudio(props.word, props.kind ?? "word", props.deviceOnly, props.recordingKind, props.selection, props.fallbackPronunciation);
  return (
    <button
      type="button"
      onClick={() => { if (!props.muted) void play(); }}
      aria-label={props.iconOnly ? props.label ?? `Hear ${props.word}` : undefined}
      title={props.iconOnly ? props.label ?? `Hear ${props.word}` : undefined}
      aria-disabled={props.muted || lookingUp}
      disabled={lookingUp}
      data-device-speech-text={deviceText}
      className={`hear-word-button inline-flex items-center justify-center rounded-full border border-[var(--border)] bg-white text-sm font-semibold text-[color:var(--ink)] transition hover:border-[color:var(--scarlett)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[rgba(194,24,91,0.22)] ${props.iconOnly ? "h-8 w-8 shrink-0" : "min-h-11 gap-2 px-4"}`}
    >
      <span aria-hidden="true">🔊</span>{props.iconOnly ? null : props.label ?? "Hear the word"}
    </button>
  );
}
