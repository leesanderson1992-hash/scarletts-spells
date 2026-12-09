/** This lesson teaches the visible -al ending only. A Dictionary analysis
 * using an i/u connector or a reviewed stem change must not admit -ial/-ual. */
export function isAlLessonSpelling(word: string): boolean {
  const spelling = word.toLocaleLowerCase("en-GB");
  return spelling.endsWith("al") && !/[iu]al$/u.test(spelling);
}
