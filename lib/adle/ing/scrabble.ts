import { shuffledIndices } from "../homophone/random-order";
import type { IngLessonWordV1 } from "./contracts";

export interface IngTile { id: string; letter: string; origin: "base" | "bank" | "distractor" }
export interface IngScrabbleBoard { tiles: IngTile[]; slots: (string | null)[]; bank: string[] }

function hash(value: string): number { return [...value].reduce((sum, letter) => ((sum * 31) + letter.charCodeAt(0)) >>> 0, 7); }

/** Spread answer tiles through the letter box and vary their order by word. */
function jumbleBank(required: IngTile[], distractors: IngTile[], key: string): string[] {
  let seed = hash(key);
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  const answers = shuffledIndices(required.length, random).map(index => required[index]);
  const extras = shuffledIndices(distractors.length, random).map(index => distractors[index]);
  if (answers.length > 1 && answers.every((tile, index) => tile.letter === required[index].letter)) {
    answers.reverse();
  }
  const extrasFirst = random() < .5;
  const bank = Array.from({ length: Math.max(answers.length, extras.length) }, (_, index) =>
    extrasFirst ? [extras[index], answers[index]] : [answers[index], extras[index]])
    .flat().filter((tile): tile is IngTile => tile !== undefined);
  // A distractor can match an answer letter and accidentally reveal -ing.
  for (let index = 0; index < bank.length - 2; index++) {
    if (bank[index].letter === "I" && bank[index + 1].letter === "N" && bank[index + 2].letter === "G") {
      [bank[index + 1], bank[index + 2]] = [bank[index + 2], bank[index + 1]];
    }
  }
  return bank.map(tile => tile.id);
}

/** Keep the unchanged prefix in place, exposing each spelling change as a movable tile. */
export function initialIngScrabbleBoard(word: Pick<IngLessonWordV1, "base" | "word" | "canonicalWordId">, wholeWord = false): IngScrabbleBoard {
  let retained = 0;
  while (retained < Math.min(word.base.length, word.word.length) && word.base[retained] === word.word[retained]) retained++;
  const base = [...word.base].map((letter, index) => ({ id: `base:${index}`, letter: letter.toUpperCase(), origin: "base" as const }));
  const required = [...word.word.slice(retained)].map((letter, index) => ({ id: `required:${index}`, letter: letter.toUpperCase(), origin: "bank" as const }));
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const offset = hash(word.canonicalWordId) % alphabet.length;
  const distractors = Array.from({ length: 3 }, (_, index) => ({ id: `distractor:${index}`, letter: alphabet[(offset + index * 7) % alphabet.length], origin: "distractor" as const }));
  const tiles = [...base, ...required, ...distractors];
  const slots = Array.from({ length: wholeWord ? word.word.length : Math.max(word.base.length, word.word.length) }, (_, index) => base[index]?.id ?? null);
  return { tiles, slots, bank: [...(wholeWord?base.slice(word.word.length).map(tile=>tile.id):[]),...jumbleBank(required, distractors, `${word.canonicalWordId}:${word.word}`)] };
}

export function moveIngTile(board: IngScrabbleBoard, tileId: string, destination: { kind: "slot"; index: number } | { kind: "bank"; index?: number }): IngScrabbleBoard {
  if (!board.tiles.some(tile => tile.id === tileId)) return board;
  const slots = [...board.slots];
  const bank = board.bank.filter(id => id !== tileId);
  const oldSlot = slots.indexOf(tileId);
  if (oldSlot >= 0) slots[oldSlot] = null;
  if (destination.kind === "bank") {
    bank.splice(Math.min(Math.max(destination.index ?? bank.length, 0), bank.length), 0, tileId);
  } else {
    if (!Number.isInteger(destination.index) || destination.index < 0 || destination.index >= slots.length) return board;
    const displaced = slots[destination.index];
    slots[destination.index] = tileId;
    if (displaced && displaced !== tileId) bank.push(displaced);
  }
  return { ...board, slots, bank };
}

export function ingScrabbleSpelling(board: IngScrabbleBoard): string {
  const byId = new Map(board.tiles.map(tile => [tile.id, tile.letter]));
  return board.slots.map(id => id ? byId.get(id) ?? "" : "").join("").toLocaleLowerCase("en-GB");
}

/** Removing letters can leave spare slots after a complete irregular form. */
export function ingScrabbleReadyToCheck(board: IngScrabbleBoard, allowTrailingEmpty = false): boolean {
  if (!allowTrailingEmpty) return board.slots.every(id => id !== null);
  const last = board.slots.findLastIndex(id => id !== null);
  return last >= 0 && board.slots.slice(0, last + 1).every(id => id !== null);
}

export function validIngScrabbleBoard(board: unknown, word: Pick<IngLessonWordV1, "base" | "word" | "canonicalWordId">, wholeWord = false): board is IngScrabbleBoard {
  if (!board || typeof board !== "object") return false;
  const value = board as IngScrabbleBoard;
  const expected = initialIngScrabbleBoard(word,wholeWord);
  if (!Array.isArray(value.tiles) || JSON.stringify(value.tiles) !== JSON.stringify(expected.tiles)
    || !Array.isArray(value.slots) || value.slots.length !== expected.slots.length || !Array.isArray(value.bank)) return false;
  const ids = [...value.slots.filter((id): id is string => typeof id === "string"), ...value.bank];
  return ids.length === expected.tiles.length && new Set(ids).size === ids.length && ids.every(id => expected.tiles.some(tile => tile.id === id));
}

/** A modelled answer uses the same immutable tile set as the learner board. */
export function modelIngScrabbleBoard(word: Pick<IngLessonWordV1, "base" | "word" | "canonicalWordId">): IngScrabbleBoard {
 let board=initialIngScrabbleBoard(word);
 for(const id of [...board.slots])if(id)board=moveIngTile(board,id,{kind:"bank"});
 for(let index=0;index<word.word.length;index++){
  const tile=board.tiles.find(t=>board.bank.includes(t.id)&&t.letter===word.word[index].toUpperCase());
  if(!tile)throw Error("scrabble_model_tile_missing");
  board=moveIngTile(board,tile.id,{kind:"slot",index});
 }
 return board;
}
