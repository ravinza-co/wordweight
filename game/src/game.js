// Wordweight's rules: ten rounds against the counterweight. Every rack is
// dealt around a real solution word, so a PERFECT balance is always possible;
// the hunt is finding weight, not length.

import { mulberry32, randInt, shuffled } from './rng.js';
import { WEIGHTS, isWord, randomWord, weightOf, wordWeighing } from './words.js';
import * as scale from './scale.js';
import * as sfx from './audio.js';

export const ROUNDS = 10;
export const ROUND_SECONDS = 60;
const RACK_SIZE = 8;
const BEST_KEY = 'wordweight-best';
const FILLER_BAG = 'EEEEEEEEAAAAIIIIOOOOUUUUNNNNRRRRTTTTLLLLSSSSDDDGGGBBCCMMPPFFHHVVWWYYKJXQZ';

const el = (id) => document.getElementById(id);
const ui = {
  score: el('hudScore'), best: el('hudBest'), round: el('hudRound'),
  hearts: el('hudHearts'), streak: el('hudStreak'), streakChip: document.querySelector('.streak-chip'),
  targetKg: el('targetKg'), targetZone: el('targetZone'),
  timerFill: el('timerFill'), timerNum: el('timerNum'), timerBox: document.querySelector('.timer'),
  tray: el('wordTray'), wordKg: el('wordKg'), wordWeight: document.querySelector('.word-weight'),
  message: el('message'), rack: el('rack'), dots: el('roundDots'),
  banner: el('banner'), floatScore: el('floatScore'), scaleWrap: el('scaleWrap'),
  weighBtn: el('weighBtn'), swapBtn: el('swapBtn'), swapLeft: el('swapLeft'),
  status: el('status'),
};

export const state = {
  screen: 'start', // start | play | end
  rng: mulberry32(1),
  daily: false,
  round: 0,
  score: 0,
  hearts: 3,
  streak: 0,
  bestStreak: 0,
  perfects: 0,
  balanced: 0,
  results: [], // 'balanced' | 'missed' per finished round
  target: 0,
  half: 4,
  rack: [], // { letter, used }
  word: [], // rack indexes, in order
  timeLeft: ROUND_SECONDS,
  swapsLeft: 1,
  locked: false,
  best: Number(localStorage.getItem(BEST_KEY) ?? 0) || 0,
  lastWholeSecond: ROUND_SECONDS,
};

/** Zone half-width, solution length, and target band per round: the scale gets pickier. */
function roundParams(round) {
  if (round <= 3) return { half: 4, minLen: 4, maxLen: 6, minKg: 9, maxKg: 20 };
  if (round <= 6) return { half: 3, minLen: 4, maxLen: 7, minKg: 12, maxKg: 26 };
  if (round <= 8) return { half: 2, minLen: 5, maxLen: 7, minKg: 14, maxKg: 30 };
  return { half: 1, minLen: 5, maxLen: 8, minKg: 16, maxKg: 34 };
}

/** A solution word whose weight lands in the round's target band. */
function pickSolution(params) {
  let best = null;
  let bestDistance = Infinity;
  for (let i = 0; i < 60; i++) {
    const word = randomWord(state.rng, params.minLen, params.maxLen);
    const kg = weightOf(word);
    if (kg >= params.minKg && kg <= params.maxKg) return word;
    const distance = kg < params.minKg ? params.minKg - kg : kg - params.maxKg;
    if (distance < bestDistance) { bestDistance = distance; best = word; }
  }
  return best;
}

/** Deal a rack around a solution word whose weight becomes the target. */
function dealRack(solution) {
  const letters = [...solution.toUpperCase()];
  while (letters.length < RACK_SIZE) {
    letters.push(FILLER_BAG[Math.floor(state.rng() * FILLER_BAG.length)]);
  }
  const vowels = letters.filter((c) => 'AEIOU'.includes(c)).length;
  // Guarantee a second vowel without ever evicting a solution letter.
  if (vowels < 2 && letters.length > solution.length) letters[letters.length - 1] = 'E';
  state.rack = shuffled(state.rng, letters).map((letter) => ({ letter, used: false }));
  state.word = [];
}

/** Start a fresh run of ten rounds. */
export function newRun(seed, daily = false) {
  state.rng = mulberry32(seed);
  state.daily = daily;
  state.screen = 'play';
  state.round = 0;
  state.score = 0;
  state.hearts = 3;
  state.streak = 0;
  state.bestStreak = 0;
  state.perfects = 0;
  state.balanced = 0;
  state.results = [];
  nextRound();
}

/** Deal the next round, or end the run. */
export function nextRound() {
  if (state.hearts <= 0 || state.round >= ROUNDS) return endRun();
  state.round++;
  const params = roundParams(state.round);
  state.half = params.half;
  const solution = pickSolution(params);
  state.target = weightOf(solution);
  dealRack(solution);
  state.timeLeft = ROUND_SECONDS;
  state.lastWholeSecond = ROUND_SECONDS;
  state.swapsLeft = 1;
  state.locked = false;
  scale.clearSparkles();
  hideBanner();
  renderAll();
  setMessage(`Round ${state.round}: balance <b>${state.target} kg</b> — land within <b>${state.target - state.half}–${state.target + state.half} kg</b>.`);
  scale.aimAt(-state.target);
}

/** The word built so far, as a string. */
export function currentWord() {
  return state.word.map((i) => state.rack[i].letter).join('');
}

/** The current word's weight in kilograms. */
export function currentWeight() {
  return state.word.reduce((sum, i) => sum + WEIGHTS[state.rack[i].letter], 0);
}

/** Move a rack tile into the word. */
export function placeTile(index) {
  if (state.screen !== 'play' || state.locked) return;
  const tile = state.rack[index];
  if (!tile || tile.used || state.word.length >= RACK_SIZE) return;
  tile.used = true;
  state.word.push(index);
  sfx.place();
  afterWordChange();
}

/** Take the word's last tile (or a chosen one) back to the rack. */
export function removeTile(wordPos = state.word.length - 1) {
  if (state.screen !== 'play' || state.locked || wordPos < 0) return;
  const [index] = state.word.splice(wordPos, 1);
  state.rack[index].used = false;
  sfx.lift();
  afterWordChange();
}

export function clearWord() {
  if (state.screen !== 'play' || state.locked) return;
  for (const i of state.word) state.rack[i].used = false;
  state.word = [];
  sfx.click();
  afterWordChange();
}

export function shuffleRack() {
  if (state.screen !== 'play' || state.locked) return;
  const usedLetters = state.word.map((i) => state.rack[i].letter);
  state.rack = shuffled(state.rng, state.rack);
  const chosen = new Set();
  state.word = usedLetters.map((letter) => {
    const idx = state.rack.findIndex((t, i) => t.letter === letter && !chosen.has(i));
    chosen.add(idx);
    return idx;
  });
  state.rack.forEach((t, i) => { t.used = chosen.has(i); });
  sfx.click();
  renderRack();
  renderWord();
}

/** Once per round: a fresh rack around a different word of the same weight. */
export function swapRack() {
  if (state.screen !== 'play' || state.locked || state.swapsLeft <= 0) return;
  state.swapsLeft--;
  const solution = wordWeighing(state.rng, state.target) ?? randomWord(state.rng, 4, 7);
  dealRack(solution);
  sfx.click();
  renderAll();
  setMessage(`Fresh tiles. Still hunting <b>${state.target} kg</b>.`);
  scale.aimAt(-state.target);
}

function afterWordChange() {
  const diff = currentWeight() - state.target;
  scale.aimAt(diff);
  scale.physics.angleVel += state.word.length ? 0.35 : -0.2;
  renderRack();
  renderWord();
  guideMessage(diff);
}

/** Coach the player from the current difference. */
function guideMessage(diff) {
  const word = currentWord();
  if (word.length === 0) {
    setMessage(`Build a word from your tiles. The beam shows how close you are.`);
    return;
  }
  const validity = word.length >= 3
    ? (isWord(word) ? ' <span class="good">✓ real word</span>' : ' <span class="bad">✗ not in my word list</span>')
    : '';
  if (diff === 0) setMessage(`<b>Exact balance!</b> Weigh it for the PERFECT bonus.${validity}`);
  else if (Math.abs(diff) <= state.half) setMessage(`<span class="good">In the green zone!</span> Weigh it — or hunt the exact ${state.target} kg.${validity}`);
  else if (diff < 0) setMessage(`Too light by <b>${-diff}</b> — add weight: <b>J 8 · Q 10 · X 8 · Z 10 · K 5</b>.${validity}`);
  else setMessage(`Too heavy by <b>${diff}</b> — trade a heavy letter for a light one: <b>A E I O U R S T = 1</b>.${validity}`);
}

/** Weigh the current word: score it, or lose a heart. */
export function weigh() {
  if (state.screen !== 'play' || state.locked) return;
  const word = currentWord();
  if (word.length < 3) {
    sfx.invalid();
    shakeTray();
    setMessage('Words need at least <b>3 letters</b> to weigh anything.');
    return;
  }
  if (!isWord(word)) {
    sfx.invalid();
    shakeTray();
    setMessage(`<b>${word}</b> is not in my word list — no penalty, try another.`);
    return;
  }
  state.locked = true;
  const diff = currentWeight() - state.target;
  scale.aimAt(diff);
  if (Math.abs(diff) <= state.half) scoreRound(word, diff);
  else missRound(word, diff, false);
}

function scoreRound(word, diff) {
  state.streak++;
  state.bestStreak = Math.max(state.bestStreak, state.streak);
  state.balanced++;
  state.results.push('balanced');
  const perfect = diff === 0;
  if (perfect) state.perfects++;
  const closeness = perfect ? 150 : Math.max(0, 40 - 10 * Math.abs(diff));
  const timeBonus = Math.min(30, Math.floor(state.timeLeft));
  const mult = Math.min(2, 1 + 0.25 * (state.streak - 1));
  const gained = Math.round((100 + closeness) * mult) + timeBonus;
  state.score += gained;
  if (perfect) { sfx.perfect(); scale.burst(); showBanner('PERFECT BALANCE!', 'perfect'); }
  else { sfx.balanced(); showBanner('BALANCED!', 'good'); }
  showFloatScore(`+${gained}`);
  setMessage(`<b>${word}</b> weighs <b>${currentWeight()} kg</b> — ${perfect ? 'dead on the counterweight!' : 'inside the zone!'} <b>+${gained}</b>${state.streak > 1 ? ` · streak ×${mult.toFixed(2).replace(/\.?0+$/, '')}` : ''}`);
  announce(`${word} balanced. Plus ${gained} points.`);
  renderAll();
  setTimeout(nextRound, 1900);
}

function missRound(word, diff, timedOut) {
  state.streak = 0;
  state.hearts--;
  state.results.push('missed');
  scale.slam(diff);
  sfx.thud();
  const how = timedOut
    ? `Time's up! The scale needed <b>${state.target} kg</b>.`
    : `<b>${word}</b> weighs <b>${currentWeight()} kg</b> — ${diff > 0 ? 'too heavy' : 'too light'} by <b>${Math.abs(diff)}</b>.`;
  showBanner(timedOut ? "TIME'S UP" : diff > 0 ? 'TOO HEAVY' : 'TOO LIGHT', 'bad');
  setMessage(`${how} ${state.hearts > 0 ? `${state.hearts} heart${state.hearts > 1 ? 's' : ''} left.` : 'The scale tips over…'}`);
  announce(timedOut ? 'Time up. Heart lost.' : `${word} missed by ${Math.abs(diff)}. Heart lost.`);
  renderAll();
  setTimeout(nextRound, 2000);
}

/** Count the round timer down; called from the main loop. */
export function tickTimer(dt) {
  if (state.screen !== 'play' || state.locked) return;
  state.timeLeft -= dt;
  const whole = Math.ceil(state.timeLeft);
  if (whole !== state.lastWholeSecond) {
    state.lastWholeSecond = whole;
    if (whole <= 5 && whole > 0) sfx.tick();
  }
  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    state.locked = true;
    missRound(currentWord() || '—', currentWeight() - state.target, true);
    return;
  }
  renderTimer();
}

/** Deterministic confetti framing the end card — top strip, side gutters, bottom
 *  strip — so it never covers the title, stats, or buttons. */
export function sprinkleConfetti() {
  const layer = el('endConfetti');
  if (!layer) return;
  layer.replaceChildren();
  const palette = ['#efcf74', '#c08f2e', '#3f9d63', '#1d8479', '#c0452f', '#e8bda9'];
  for (let i = 0; i < 46; i++) {
    const p = document.createElement('span');
    p.className = 'confetti-piece';
    const w = 5 + (i % 3) * 2;
    p.style.width = `${w}px`;
    p.style.height = `${w * (i % 4 === 0 ? 0.5 : 1.4)}px`;
    p.style.background = palette[i % palette.length];
    if (i % 5 === 2) p.style.borderRadius = '50%';
    const fx = Math.abs(Math.sin(i * 12.9898));   // 0..1 scatter
    const fy = Math.abs(Math.cos(i * 7.233));
    const zone = i % 4;
    if (zone === 0) {          // top strip
      p.style.left = `${(2 + fx * 94).toFixed(1)}%`;
      p.style.top = `${(1 + fy * 9).toFixed(1)}%`;
    } else if (zone === 1) {   // left gutter
      p.style.left = `${(0.5 + fx * 4.5).toFixed(1)}%`;
      p.style.top = `${(12 + fy * 76).toFixed(1)}%`;
    } else if (zone === 2) {   // right gutter
      p.style.left = `${(95 + fx * 4).toFixed(1)}%`;
      p.style.top = `${(12 + fy * 76).toFixed(1)}%`;
    } else {                   // bottom strip
      p.style.left = `${(2 + fx * 94).toFixed(1)}%`;
      p.style.top = `${(92 + fy * 6).toFixed(1)}%`;
    }
    p.style.transform = `rotate(${(i * 47) % 180}deg)`;
    layer.appendChild(p);
  }
}

function endRun() {
  state.screen = 'end';
  if (state.score > state.best) {
    state.best = state.score;
    localStorage.setItem(BEST_KEY, String(state.best));
  }
  renderAll();
  const won = state.hearts > 0;
  const grade = !won ? '—' : state.score >= 2200 ? 'S' : state.score >= 1700 ? 'A' : state.score >= 1200 ? 'B' : 'C';
  el('endTitle').textContent = won ? 'Master of Balance' : 'The Scale Tips Over';
  el('endGrade').textContent = grade;
  el('endPitch').textContent = won
    ? `You balanced ${state.balanced} of ${ROUNDS} scales${state.daily ? ' on today\'s daily set' : ''}.`
    : `Out of hearts in round ${state.results.length}. The counterweight wins this time.`;
  el('endStats').innerHTML = [
    [state.score, 'Score'], [`${state.balanced}/${ROUNDS}`, 'Balanced'],
    [state.perfects, 'Perfect'], [`×${state.bestStreak}`, 'Best streak'],
  ].map(([v, l]) => `<div class="stat"><b>${v}</b><span>${l}</span></div>`).join('');
  if (won) sprinkleConfetti();
  el('endOverlay').classList.remove('hidden');
  announce(won ? `Run complete. Score ${state.score}, grade ${grade}.` : `Game over. Score ${state.score}.`);
}

/* ---------- rendering ---------- */

export function renderAll() {
  renderHud();
  renderTarget();
  renderRack();
  renderWord();
  renderDots();
  renderTimer();
  ui.swapLeft.textContent = `${state.swapsLeft} left`;
  ui.swapBtn.disabled = state.swapsLeft <= 0;
}

export function renderHud() {
  ui.score.textContent = state.score;
  ui.best.textContent = state.best;
  ui.round.textContent = `${Math.min(state.round, ROUNDS)}/${ROUNDS}`;
  ui.hearts.innerHTML = [0, 1, 2].map((i) => i < state.hearts ? '♥' : '<span class="lost">♥</span>').join('');
  const mult = Math.min(2, 1 + 0.25 * Math.max(0, state.streak - 1));
  ui.streak.textContent = state.streak > 1 ? `×${mult.toFixed(2).replace(/\.?0+$/, '')}` : '×1';
  ui.streakChip.classList.toggle('hot', state.streak >= 2);
}

export function renderTarget() {
  ui.targetKg.textContent = state.target;
  ui.targetZone.textContent = `green zone ${state.target - state.half}–${state.target + state.half} kg`;
  scale.drawCounterweight(state.target);
  scale.drawGauge(state.half);
}

export function renderRack() {
  ui.rack.replaceChildren();
  state.rack.forEach((tile, i) => {
    const node = document.createElement('button');
    node.className = `tile${WEIGHTS[tile.letter] >= 8 ? ' heavy' : ''}${tile.used ? ' used' : ''}`;
    node.innerHTML = `<span class="letter">${tile.letter}</span><span class="weight">${WEIGHTS[tile.letter]}</span>`;
    node.setAttribute('aria-label', `Tile ${tile.letter}, weighs ${WEIGHTS[tile.letter]}`);
    node.addEventListener('click', () => placeTile(i));
    ui.rack.appendChild(node);
  });
}

export function renderWord() {
  const word = currentWord();
  const kg = currentWeight();
  const diff = kg - state.target;
  ui.tray.replaceChildren();
  ui.tray.classList.toggle('empty', word.length === 0);
  state.word.forEach((rackIndex, pos) => {
    const letter = state.rack[rackIndex].letter;
    const node = document.createElement('button');
    node.className = `tile in-word${WEIGHTS[letter] >= 8 ? ' heavy' : ''}`;
    node.innerHTML = `<span class="letter">${letter}</span><span class="weight">${WEIGHTS[letter]}</span>`;
    node.setAttribute('aria-label', `Remove ${letter} from the word`);
    node.addEventListener('click', () => removeTile(pos));
    ui.tray.appendChild(node);
  });
  ui.wordKg.textContent = kg;
  ui.wordWeight.classList.toggle('perfect', word.length > 0 && diff === 0);
  ui.wordWeight.classList.toggle('in-zone', word.length > 0 && diff !== 0 && Math.abs(diff) <= state.half);
  // The stage glows gold on an exact balance, soft green inside the zone.
  ui.scaleWrap.classList.toggle('glow-perfect', word.length > 0 && diff === 0);
  ui.scaleWrap.classList.toggle('glow-zone', word.length > 0 && diff !== 0 && Math.abs(diff) <= state.half);
  scale.drawPanTiles([...word]);
}

export function renderDots() {
  ui.dots.replaceChildren();
  for (let r = 1; r <= ROUNDS; r++) {
    const dot = document.createElement('span');
    dot.className = 'dot';
    if (r <= state.results.length) dot.classList.add(state.results[r - 1] === 'balanced' ? 'done' : 'missed');
    else if (r === state.round && state.screen === 'play') dot.classList.add('now');
    ui.dots.appendChild(dot);
  }
}

export function renderTimer() {
  const pct = Math.max(0, (state.timeLeft / ROUND_SECONDS) * 100);
  ui.timerFill.style.width = `${pct}%`;
  ui.timerNum.textContent = `${Math.ceil(state.timeLeft)}s`;
  ui.timerBox.classList.toggle('low', state.timeLeft <= 10 && state.screen === 'play');
}

export function setMessage(html) {
  ui.message.innerHTML = html;
}

function announce(text) {
  ui.status.textContent = text;
}

export function showBanner(text, kind) {
  ui.banner.textContent = text;
  ui.banner.className = `banner show ${kind}`;
}

export function hideBanner() {
  ui.banner.className = 'banner';
}

export function showFloatScore(text, frozen = false) {
  ui.floatScore.textContent = text;
  ui.floatScore.classList.remove('show');
  void ui.floatScore.offsetWidth;
  ui.floatScore.classList.add('show');
  if (frozen) {
    ui.floatScore.style.animation = 'none';
    ui.floatScore.style.opacity = '1';
  }
}

function shakeTray() {
  ui.tray.classList.remove('shake');
  void ui.tray.offsetWidth;
  ui.tray.classList.add('shake');
}

/** Type a letter: place the first unused rack tile carrying it. */
export function typeLetter(letter) {
  const idx = state.rack.findIndex((t) => !t.used && t.letter === letter.toUpperCase());
  if (idx >= 0) placeTile(idx);
}
