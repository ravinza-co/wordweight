// Wordweight's front door: loads the dictionary, wires buttons and keys,
// runs the spring-and-timer loop, and stages screenshot scenes when asked.

import { dailySeed } from './rng.js';
import { loadDictionary } from './words.js';
import * as game from './game.js';
import * as scale from './scale.js';
import * as sfx from './audio.js';
import { stageShot } from './shots.js';

const el = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seedParam = Number(params.get('seed')) || 7;

function startRun(daily) {
  el('startOverlay').classList.add('hidden');
  el('endOverlay').classList.add('hidden');
  scale.physics.frozen = false;
  game.newRun(daily ? dailySeed() : (Date.now() % 2147483647), daily);
  if (daily) game.setMessage(`<b>Daily Scale</b> — everyone gets these same ten counterweights today. Round 1: balance <b>${game.state.target} kg</b>.`);
}

function wire() {
  el('playBtn').addEventListener('click', () => { sfx.click(); startRun(false); });
  el('dailyBtn').addEventListener('click', () => { sfx.click(); startRun(true); });
  el('againBtn').addEventListener('click', () => { sfx.click(); startRun(false); });
  el('dailyBtn2').addEventListener('click', () => { sfx.click(); startRun(true); });
  el('weighBtn').addEventListener('click', () => game.weigh());
  el('clearBtn').addEventListener('click', () => game.clearWord());
  el('shuffleBtn').addEventListener('click', () => game.shuffleRack());
  el('swapBtn').addEventListener('click', () => game.swapRack());
  el('soundBtn').addEventListener('click', (e) => {
    sfx.setMuted(!sfx.isMuted());
    e.currentTarget.classList.toggle('off', sfx.isMuted());
  });

  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (game.state.screen !== 'play') {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); startRun(false); }
      return;
    }
    if (/^[a-zA-Z]$/.test(e.key)) game.typeLetter(e.key);
    else if (e.key === 'Backspace') { e.preventDefault(); game.removeTile(); }
    else if (e.key === 'Enter') { e.preventDefault(); game.weigh(); }
    else if (e.key === 'Escape') game.clearWord();
  });
}

let lastFrame = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  if (!scale.physics.frozen) game.tickTimer(dt);
  scale.step();
  requestAnimationFrame(loop);
}

async function boot() {
  wire();
  document.body.dataset.ready = '1';
  // A live board behind the start card, so the scale is never an empty stage.
  game.newRun(seedParam, false);
  game.state.screen = 'start';
  game.state.locked = true;
  scale.snapTo(-6);
  game.renderAll();
  el('startBest').textContent = game.state.best > 0 ? `Your best: ${game.state.best}` : 'Ten rounds. Three hearts. One very picky scale.';
  requestAnimationFrame(loop);
  await loadDictionary();
  if (shot) {
    stageShot(shot, seedParam);
    scale.step();
  }
}

boot();
