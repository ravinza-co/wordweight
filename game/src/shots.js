// Screenshot scenes behind ?shot=cover|play|perfect|win. Each one sets a real
// mid-game state through the game's own state and renderers, then freezes the
// springs and timer so the same seed always gives the same frame.

import { state, renderAll, setMessage, showBanner, showFloatScore, sprinkleConfetti } from './game.js';
import { WEIGHTS } from './words.js';
import * as scale from './scale.js';

/** Put a hand-picked rack and word on the board. */
function setBoard(rackLetters, wordLetters) {
  state.rack = [...rackLetters].map((letter) => ({ letter, used: false }));
  state.word = [...wordLetters].map((letter) => {
    const idx = state.rack.findIndex((t) => t.letter === letter && !t.used);
    state.rack[idx].used = true;
    return idx;
  });
}

function base(seed) {
  state.screen = 'play';
  state.locked = true; // freeze input and timer for the still frame
  state.best = Math.max(state.best, 1860);
  scale.physics.frozen = true;
  document.getElementById('startOverlay').classList.add('hidden');
  document.getElementById('endOverlay').classList.add('hidden');
  void seed;
}

/** Cover: round 6, JAZZ on the pan, needle in the green, streak running. */
function cover(seed) {
  base(seed);
  state.round = 6;
  state.results = ['balanced', 'balanced', 'missed', 'balanced', 'balanced'];
  state.score = 1240;
  state.hearts = 3;
  state.streak = 3;
  state.bestStreak = 3;
  state.balanced = 4;
  state.perfects = 1;
  state.target = 28;
  state.half = 3;
  state.timeLeft = 38;
  state.swapsLeft = 1;
  setBoard('JAZZEBLN', 'JAZZ'); // JAZZ = 29 kg, one over the counterweight
  renderAll();
  setMessage('<span class="good">In the green zone!</span> Weigh it — or hunt the exact 28 kg. <span class="good">✓ real word</span>');
  scale.snapTo(29 - 28);
}

/** Early game: a too-light word, the beam tipped, coaching on screen. */
function play(seed) {
  base(seed);
  state.round = 2;
  state.results = ['balanced'];
  state.score = 210;
  state.hearts = 3;
  state.streak = 1;
  state.bestStreak = 1;
  state.balanced = 1;
  state.perfects = 0;
  state.target = 16;
  state.half = 4;
  state.timeLeft = 47;
  state.swapsLeft = 1;
  setBoard('CATSERPL', 'CAT'); // CAT = 5 kg against a 16 kg counterweight
  renderAll();
  setMessage('Too light by <b>11</b> — add weight: <b>J 8 · Q 10 · X 8 · Z 10 · K 5</b>. <span class="good">✓ real word</span>');
  scale.snapTo(5 - 16);
}

/** The moment of an exact balance: beam level, banner up, sparkles flying. */
function perfect(seed) {
  base(seed);
  state.round = 4;
  state.results = ['balanced', 'balanced', 'balanced'];
  state.score = 860;
  state.hearts = 3;
  state.streak = 4;
  state.bestStreak = 4;
  state.balanced = 4;
  state.perfects = 2;
  state.target = 22;
  state.half = 3;
  state.timeLeft = 41;
  state.swapsLeft = 0;
  setBoard('QUIZETAN', 'QUIZ'); // QUIZ = 22 kg, dead on
  renderAll();
  setMessage('<b>QUIZ</b> weighs <b>22 kg</b> — dead on the counterweight! <b>+250</b> · streak ×1.75');
  scale.snapTo(0);
  scale.burst(true);
  showBanner('PERFECT BALANCE!', 'perfect');
  showFloatScore('+250', true);
}

/** The end of a winning run: grade card over the final balanced scale. */
function win(seed) {
  base(seed);
  state.screen = 'end';
  state.round = 10;
  state.results = ['balanced', 'balanced', 'missed', 'balanced', 'balanced', 'balanced', 'balanced', 'missed', 'balanced', 'balanced'];
  state.score = 2340;
  state.hearts = 2;
  state.streak = 2;
  state.bestStreak = 5;
  state.balanced = 8;
  state.perfects = 4;
  state.target = 24;
  state.half = 1;
  state.timeLeft = 22;
  state.swapsLeft = 1;
  setBoard('QUARTZES', 'QUARTZ'); // QUARTZ = 24 kg, the final exact balance
  renderAll();
  setMessage('<b>QUARTZ</b> weighs <b>24 kg</b> — dead on the counterweight! <b>+250</b>');
  scale.snapTo(0);
  document.getElementById('endTitle').textContent = 'Master of Balance';
  document.getElementById('endGrade').textContent = 'S';
  document.getElementById('endPitch').textContent = 'You balanced 8 of 10 scales.';
  document.getElementById('endStats').innerHTML = [
    ['2340', 'Score'], ['8/10', 'Balanced'], ['4', 'Perfect'], ['×5', 'Best streak'],
  ].map(([v, l]) => `<div class="stat"><b>${v}</b><span>${l}</span></div>`).join('');
  sprinkleConfetti();
  document.getElementById('endOverlay').classList.remove('hidden');
}

/** Stage the named screenshot scene. Unknown names fall back to the cover. */
export function stageShot(name, seed) {
  void WEIGHTS;
  if (name === 'play') return play(seed);
  if (name === 'perfect') return perfect(seed);
  if (name === 'win') return win(seed);
  return cover(seed);
}
