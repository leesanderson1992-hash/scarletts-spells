/** Local review fixtures only; these do not assign or activate a lesson. */
export const DIA_PREVIEW_GROUPS = {
  introduction: ["diameter", "diagonal", "dialogue", "dialysis"],
  maths: ["diameter", "diagonal", "diagonally", "diagram"],
  speaking: ["dialogue", "dialect", "diagnose", "diagnosis"],
  health: ["diabetes", "diabetic", "dialysis", "diarrhoea"],
} as const;

export const DIA_PREVIEW_HELD_WORDS: readonly string[] = ["diagnose"];
