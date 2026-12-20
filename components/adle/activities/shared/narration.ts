"use client";

import { deviceSpeechText, type DevicePronunciation } from "@/lib/adle/device-pronunciation";

export type NarrationKind = "guide" | "word" | "dictation";

/**
 * Use the learner's device-selected system voice. This keeps voice choice with
 * the family and never sends child-specific text to a TTS vendor.
 */
export function speakAuthoredNarration(text: string, kind: NarrationKind = "word", pronunciation?: DevicePronunciation): void {
  speakWithBrowserVoice(deviceSpeechText(text, pronunciation), kind);
}

function speakWithBrowserVoice(text: string, kind: NarrationKind): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window) ||
    !("SpeechSynthesisUtterance" in window) || text.trim() === "") return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-GB";
  const british = window.speechSynthesis.getVoices().find((voice) => /^en[-_]GB$/i.test(voice.lang));
  if (british) { utterance.voice = british; utterance.lang = "en-GB"; }
  utterance.rate = kind === "dictation" ? 0.7 : kind === "guide" ? 0.85 : 0.8;
  window.speechSynthesis.speak(utterance);
}
