export const TEACHING_SOUND_CREDITS = "/audio/teaching-sounds/credits.txt";

/** Owner-approved human phoneme clips: never ask device speech to guess a letter's sound. */
export const TEACHING_SOUNDS = {
  shun: { label: "Play the shun sound", ipa: "ʃən", src: "/audio/teaching-sounds/shun-5065e4bbf5bbad39.wav" },
  ous: { label: "Play the -ous sound", ipa: "əs", src: "/audio/teaching-sounds/ous-2bee835244604e4d.wav" },
  soft_g: { label: "Play the soft g sound", ipa: "dʒ", src: "/audio/teaching-sounds/soft-g-d9e7365e43b45b9e.wav" },
} as const;

export type TeachingSoundKey = keyof typeof TEACHING_SOUNDS;
