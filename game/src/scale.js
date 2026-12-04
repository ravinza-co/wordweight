// The brass scale and the balance gauge: spring physics for the beam and the
// needle, letter tiles piled on the left pan, counterweight discs on the
// right, and the green zone drawn on the gauge arc.

import { WEIGHTS } from './words.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const PIVOT = { x: 280, y: 128 };
const HOOK_L = { x: 92, y: 128 };
const HOOK_R = { x: 468, y: 128 };
const GAUGE = { cx: 280, cy: 108, r: 78, maxDeg: 58, maxDiff: 12 };

const el = (id) => document.getElementById(id);
const beam = el('beam');
const panL = el('panL');
const panR = el('panR');
const panTiles = el('panTiles');
const panWeights = el('panWeights');
const needle = el('needle');
const gaugeZone = el('gaugeZone');
const gaugeTrack = el('gaugeTrack');
const gaugeTicks = el('gaugeTicks');
const sparkles = el('sparkles');

/** Spring state: the beam and needle chase their targets with a wobble. */
export const physics = {
  angle: 0, angleVel: 0, angleTarget: 0,
  needle: 0, needleVel: 0, needleTarget: 0,
  frozen: false,
};

/** Point the beam and needle at a weight difference (word kg − target kg). */
export function aimAt(diff) {
  physics.angleTarget = Math.max(-15, Math.min(15, -diff * 2.4));
  physics.needleTarget = Math.max(-GAUGE.maxDeg, Math.min(GAUGE.maxDeg, diff * (GAUGE.maxDeg / GAUGE.maxDiff)));
}

/** Slam the beam to one side for a miss. */
export function slam(diff) {
  physics.angleTarget = diff > 0 ? -16 : 16;
  physics.angleVel += diff > 0 ? -2.2 : 2.2;
}

/** Set beam and needle instantly (screenshot scenes). */
export function snapTo(diff) {
  aimAt(diff);
  physics.angle = physics.angleTarget;
  physics.needle = physics.needleTarget;
  physics.angleVel = 0;
  physics.needleVel = 0;
  render();
}

/** Advance the springs one frame and repaint. */
export function step() {
  if (!physics.frozen) {
    physics.angleVel += (physics.angleTarget - physics.angle) * 0.045;
    physics.angleVel *= 0.86;
    physics.angle += physics.angleVel;
    physics.needleVel += (physics.needleTarget - physics.needle) * 0.09;
    physics.needleVel *= 0.8;
    physics.needle += physics.needleVel;
  }
  render();
}

function render() {
  const a = physics.angle;
  beam.setAttribute('transform', `rotate(${a.toFixed(2)} ${PIVOT.x} ${PIVOT.y})`);
  panL.setAttribute('transform', `rotate(${(-a).toFixed(2)} ${HOOK_L.x} ${HOOK_L.y})`);
  panR.setAttribute('transform', `rotate(${(-a).toFixed(2)} ${HOOK_R.x} ${HOOK_R.y})`);
  needle.setAttribute('transform', `rotate(${physics.needle.toFixed(2)} ${GAUGE.cx} ${GAUGE.cy})`);
}

/** A point on the gauge arc at an angle in degrees (0 = straight up). */
function gaugePoint(deg) {
  const rad = (deg * Math.PI) / 180;
  return { x: GAUGE.cx + GAUGE.r * Math.sin(rad), y: GAUGE.cy - GAUGE.r * Math.cos(rad) };
}

function arcPath(fromDeg, toDeg) {
  const p1 = gaugePoint(fromDeg);
  const p2 = gaugePoint(toDeg);
  return `M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} A ${GAUGE.r} ${GAUGE.r} 0 0 1 ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
}

/** Draw the gauge track, its tick labels, and the green zone for a half-width. */
export function drawGauge(halfWidth) {
  gaugeTrack.setAttribute('d', arcPath(-GAUGE.maxDeg, GAUGE.maxDeg));
  const zoneDeg = (halfWidth / GAUGE.maxDiff) * GAUGE.maxDeg;
  gaugeZone.setAttribute('d', arcPath(-zoneDeg, zoneDeg));
  gaugeTicks.replaceChildren();
  for (const diff of [-12, -8, -4, 0, 4, 8, 12]) {
    const deg = (diff / GAUGE.maxDiff) * GAUGE.maxDeg;
    const p = gaugePoint(deg);
    const label = document.createElementNS(SVG_NS, 'text');
    label.setAttribute('x', p.x.toFixed(1));
    label.setAttribute('y', (p.y + (diff === 0 ? -14 : 16)).toFixed(1));
    label.setAttribute('class', 'gauge-tick');
    label.setAttribute('text-anchor', 'middle');
    label.textContent = diff === 0 ? '0' : `${diff > 0 ? '+' : ''}${diff}`;
    gaugeTicks.appendChild(label);
  }
}

function svgEl(tag, attrs) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
}

/** Pile the current word's mini tiles on the left pan, two rows of four. */
export function drawPanTiles(letters) {
  panTiles.replaceChildren();
  letters.forEach((letter, i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const x = 92 + (col - 1.5) * 27;
    const y = 212 - row * 31;
    const tilt = ((i * 37) % 9) - 4;
    const g = svgEl('g', { transform: `translate(${x} ${y}) rotate(${tilt})` });
    g.appendChild(svgEl('rect', { x: -12, y: -29, width: 24, height: 29, rx: 4, fill: '#fffdf6', stroke: '#cbbd93', 'stroke-width': 1.6 }));
    const t = svgEl('text', { x: 0, y: -8, 'text-anchor': 'middle', 'font-size': 16, 'font-family': 'Georgia, serif', 'font-weight': 700, fill: '#22303c' });
    t.textContent = letter;
    g.appendChild(t);
    const w = svgEl('text', { x: 7, y: -2, 'text-anchor': 'middle', 'font-size': 8.5, 'font-weight': 800, fill: WEIGHTS[letter] >= 8 ? '#c0452f' : '#b98a2f' });
    w.textContent = WEIGHTS[letter];
    g.appendChild(w);
    panTiles.appendChild(g);
  });
}

/** Stack counterweight discs on the right pan, labelled with the target. */
export function drawCounterweight(kg) {
  panWeights.replaceChildren();
  const discs = Math.min(4, 1 + Math.floor(kg / 9));
  for (let i = 0; i < discs; i++) {
    const w = 58 - i * 5;
    const y = 212 - i * 13;
    panWeights.appendChild(svgEl('rect', {
      x: 468 - w / 2, y: y - 12, width: w, height: 12, rx: 5,
      fill: i % 2 ? '#3c4a57' : '#22303c', stroke: '#10181f', 'stroke-width': 1,
    }));
  }
  const label = svgEl('text', { x: 468, y: 209, 'text-anchor': 'middle', 'font-size': 11.5, 'font-weight': 800, fill: '#fdf8ec', 'font-family': 'Georgia, serif' });
  label.textContent = `${kg} kg`;
  panWeights.appendChild(label);
}

/** A burst of brass sparkles over the scale (frozen mid-burst for screenshots). */
export function burst(frozen = false) {
  sparkles.replaceChildren();
  for (let i = 0; i < 16; i++) {
    const s = document.createElement('span');
    s.className = 'sparkle';
    const dx = (Math.sin(i * 2.4) * (60 + (i % 5) * 22)).toFixed(0);
    const dy = (-40 - (i % 4) * 26 + Math.cos(i * 1.7) * 18).toFixed(0);
    s.style.left = `${46 + (i % 5) * 2.4}%`;
    s.style.top = `${38 + (i % 3) * 4}%`;
    if (frozen) {
      s.style.opacity = '0.95';
      s.style.transform = `translate(${dx}px, ${dy}px) rotate(${i * 23}deg)`;
    } else {
      s.style.setProperty('--dx', `${dx}px`);
      s.style.setProperty('--dy', `${dy}px`);
      requestAnimationFrame(() => s.classList.add('go'));
    }
    sparkles.appendChild(s);
  }
}

export function clearSparkles() {
  sparkles.replaceChildren();
}
