"use client";

export type InteractionSound = "select" | "lift" | "attraction" | "snap" | "cleave" | "resist" | "sparkle" | "fusion" | "shutter" | "reveal" | "complete" | "spell_cast" | "rocket_launch";
const FREQUENCY: Record<Exclude<InteractionSound, "cleave" | "sparkle" | "spell_cast" | "rocket_launch">, number> = { select: 360, lift: 280, attraction: 340, snap: 440, resist: 120, fusion: 520, shutter: 190, reveal: 390, complete: 620 };
let sharedContext: AudioContext | null = null;

export function playInteractionSound(kind: InteractionSound, muted = false): void {
  if (muted || typeof window === "undefined") return;
  try {
    const AudioContextClass = window.AudioContext ?? (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const context = sharedContext ?? new AudioContextClass();
    sharedContext = context;
    if (context.state === "suspended") void context.resume().catch(() => undefined);
    const now = context.currentTime;
    if(kind === "rocket_launch") {
      const buffer=context.createBuffer(1,context.sampleRate*2,context.sampleRate),data=buffer.getChannelData(0);
      for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
      const source=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain();source.buffer=buffer;filter.type="lowpass";filter.frequency.setValueAtTime(180,now);filter.frequency.exponentialRampToValueAtTime(900,now+1.3);
      gain.gain.setValueAtTime(.001,now);gain.gain.exponentialRampToValueAtTime(.12,now+.2);gain.gain.exponentialRampToValueAtTime(.001,now+2);
      source.connect(filter).connect(gain).connect(context.destination);source.start(now);source.stop(now+2);return;
    }
    const tones = kind === "spell_cast" ? [392, 523, 659, 784, 1047, 1319] : kind === "sparkle" ? [660, 880, 1100] : [kind === "cleave" ? 360 : FREQUENCY[kind]];
    tones.forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const start = now + (kind === "spell_cast" ? index * 0.07 : kind === "sparkle" ? index * 0.045 : 0);
      const duration = kind === "cleave" || kind === "resist" ? 0.16 : kind === "spell_cast" ? 0.5 : kind === "sparkle" ? 0.22 : 0.1;
      oscillator.type = kind === "cleave" ? "sawtooth" : kind === "resist" ? "triangle" : "sine";
      oscillator.frequency.setValueAtTime(frequency, start);
      if (kind === "cleave") oscillator.frequency.exponentialRampToValueAtTime(105, start + duration);
      gain.gain.setValueAtTime(kind === "cleave" ? 0.09 : kind === "resist" ? 0.065 : 0.06, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + duration);
    });
    // Keep a single context alive: iOS and Chromium both make repeated contexts quieter or block them.
  } catch {
    // Sound is enhancement-only; blocked or unavailable audio must not stop an interaction.
  }
}
