// Sound, all generated with WebAudio: tile clicks, the beam's creak, chimes
// for a balance, a thud for a miss. No audio files, nothing to download.

let ctx = null;
let master = null;
let muted = false;

/** Create the audio graph on first use (browsers require a user gesture). */
function ensure() {
  if (ctx) return true;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    return true;
  } catch {
    return false;
  }
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
}

export function isMuted() {
  return muted;
}

/** One enveloped oscillator note. */
function tone(freq, { type = 'sine', dur = 0.15, gain = 0.3, slideTo = null, delay = 0 } = {}) {
  if (muted || !ensure()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

/** A short filtered noise burst, for thuds and clicks. */
function noise({ dur = 0.08, gain = 0.2, freq = 800, delay = 0 } = {}) {
  if (muted || !ensure()) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g).connect(master);
  src.start(t0);
}

/** A tile lands on the pan: a wooden thock. */
export function place() {
  tone(480, { type: 'triangle', dur: 0.07, gain: 0.22, slideTo: 340 });
  noise({ dur: 0.03, gain: 0.1, freq: 2400 });
}

/** A tile comes back off the pan. */
export function lift() {
  tone(320, { type: 'triangle', dur: 0.06, gain: 0.14, slideTo: 430 });
}

/** The beam strains as the balance shifts. */
export function creak() {
  tone(105, { type: 'sawtooth', dur: 0.22, gain: 0.05, slideTo: 72 });
  tone(210, { type: 'sine', dur: 0.18, gain: 0.04, slideTo: 150 });
}

/** In the green zone: a warm two-note chime. */
export function balanced() {
  tone(659, { type: 'triangle', dur: 0.22, gain: 0.26 });
  tone(880, { type: 'triangle', dur: 0.3, gain: 0.26, delay: 0.09 });
}

/** Exact balance: a little sparkle arpeggio. */
export function perfect() {
  [659, 880, 1109, 1319].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.32, gain: 0.24, delay: i * 0.07 }));
  tone(2637, { type: 'sine', dur: 0.4, gain: 0.07, delay: 0.3 });
}

/** Out of the zone: the pan crashes down. */
export function thud() {
  tone(130, { type: 'sine', dur: 0.32, gain: 0.4, slideTo: 48 });
  noise({ dur: 0.16, gain: 0.22, freq: 500 });
  tone(392, { type: 'sine', dur: 0.3, gain: 0.12, slideTo: 196, delay: 0.05 });
}

/** Not a word: a flat buzz, no penalty. */
export function invalid() {
  tone(165, { type: 'square', dur: 0.09, gain: 0.08 });
  tone(165, { type: 'square', dur: 0.09, gain: 0.08, delay: 0.12 });
}

/** The last seconds of a round tick. */
export function tick() {
  tone(1050, { type: 'sine', dur: 0.03, gain: 0.08 });
}

/** Buttons and shuffles. */
export function click() {
  tone(700, { type: 'triangle', dur: 0.04, gain: 0.1 });
}
