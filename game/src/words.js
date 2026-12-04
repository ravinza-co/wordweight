// Letter weights and the dictionary. The full word list ships packed in
// worddata.js beside this module, so the game is self-contained and needs
// no fetch at start.

import { WORD_DATA } from './worddata.js';

/** How many kilograms each letter weighs on the pan. */
export const WEIGHTS = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1,
  M: 3, N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4, X: 8,
  Y: 4, Z: 10,
};

/** The total weight of a word, in kilograms. */
export function weightOf(word) {
  let total = 0;
  for (const ch of word.toUpperCase()) total += WEIGHTS[ch] ?? 0;
  return total;
}


/** The live dictionary: the full packed word list, ready at import. */
export const dictionary = new Set(WORD_DATA.split(' '));
let byLength = indexByLength(dictionary);

/** Words grouped by length, for dealing solvable racks. */
function indexByLength(words) {
  const groups = new Map();
  for (const w of words) {
    if (w.length < 3 || w.length > 8) continue;
    if (!groups.has(w.length)) groups.set(w.length, []);
    groups.get(w.length).push(w);
  }
  return groups;
}

/** The dictionary is packed in at import; kept for the caller's await. */
export async function loadDictionary() {
  return dictionary.size > 500;
}

/** Whether a word is in the dictionary (case-insensitive). */
export function isWord(word) {
  return dictionary.has(word.toLowerCase());
}

/** A random dictionary word whose length is in [minLen, maxLen]. */
export function randomWord(rng, minLen, maxLen) {
  const lengths = [];
  for (let n = minLen; n <= maxLen; n++) if (byLength.has(n)) lengths.push(n);
  if (lengths.length === 0) return 'scale';
  const group = byLength.get(lengths[Math.floor(rng() * lengths.length)]);
  return group[Math.floor(rng() * group.length)];
}

/** A random word weighing exactly `kg` (or null when none turns up quickly). */
export function wordWeighing(rng, kg, tries = 400) {
  for (let i = 0; i < tries; i++) {
    const w = randomWord(rng, 3, 8);
    if (weightOf(w) === kg) return w;
  }
  return null;
}
