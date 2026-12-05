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

/**
 * Pile the current word's tiles on the left pan. Tiles are sized to the word:
 * short words get big readable tiles in one row, longer words two rows.
 * Each tile carries the same weight chip as the rack tiles.
 */
export function drawPanTiles(letters) {
  panTiles.replaceChildren();
  const n = letters.length;
  if (!n) return;
  const big = n <= 4;
  const tw = big ? 32 : 27;          // tile width
  const th = big ? 38 : 33;          // tile height
  const gapX = big ? 36 : 30.5;      // column spacing
  const rowY = big ? 216 : 216;      // bottom row baseline
  const rowStep = big ? 0 : 36;
  const perRow = big ? n : 4;
  // soft shadow under the pile
  panTiles.appendChild(svgEl('ellipse', {
    cx: 92, cy: 222, rx: Math.min(58, 14 + perRow * gapX * 0.52), ry: 6,
    fill: 'rgba(90,68,20,0.20)',
  }));
  letters.forEach((letter, i) => {
    const col = big ? i : i % 4;
    const row = big ? 0 : Math.floor(i / 4);
    const inRow = big ? n : (row === 0 ? Math.min(4, n) : n - 4);
    const x = 92 + (col - (inRow - 1) / 2) * gapX;
    const y = rowY - row * rowStep;
    const tilt = ((i * 37) % 9) - 4;
    const heavy = WEIGHTS[letter] >= 8;
    const g = svgEl('g', { transform: `translate(${x.toFixed(1)} ${y}) rotate(${tilt})` });
    g.appendChild(svgEl('rect', {
      x: -tw / 2, y: -th, width: tw, height: th, rx: 5,
      fill: heavy ? '#fdf1e7' : '#fffdf6', stroke: heavy ? '#dfa58f' : '#c3ae76', 'stroke-width': 1.8,
    }));
    g.appendChild(svgEl('rect', {
      x: -tw / 2, y: -4.5, width: tw, height: 4.5, rx: 2,
      fill: heavy ? '#e8bda9' : '#d9cba6',
    }));
    const t = svgEl('text', {
      x: 0, y: -th / 2 + 7, 'text-anchor': 'middle',
      'font-size': big ? 22 : 19, 'font-family': 'Georgia, serif', 'font-weight': 700, fill: '#1f2c38',
    });
    t.textContent = letter;
    g.appendChild(t);
    // weight chip: filled circle, white number — matches the rack tiles
    const chipR = big ? 8 : 7;
    g.appendChild(svgEl('circle', {
      cx: tw / 2 - chipR + 1.5, cy: -chipR + 1.5, r: chipR,
      fill: heavy ? '#c0452f' : '#c08f2e', stroke: '#fffaf0', 'stroke-width': 1.2,
    }));
    const w = svgEl('text', {
      x: tw / 2 - chipR + 1.5, y: -chipR + 5.2, 'text-anchor': 'middle',
      'font-size': big ? 10.5 : 9.5, 'font-weight': 800, fill: '#ffffff', 'font-family': 'system-ui, sans-serif',
    });
    w.textContent = WEIGHTS[letter];
    g.appendChild(w);
    panTiles.appendChild(g);
  });
}

/** Stack counterweight discs on the right pan, labelled with the target. */
export function drawCounterweight(kg) {
  panWeights.replaceChildren();
  panWeights.appendChild(svgEl('ellipse', {
    cx: 468, cy: 222, rx: 40, ry: 6, fill: 'rgba(90,68,20,0.20)',
  }));
  const discs = Math.min(4, 1 + Math.floor(kg / 9));
  for (let i = 0; i < discs; i++) {
    const w = 66 - i * 6;
    const y = 216 - i * 14.5;
    panWeights.appendChild(svgEl('rect', {
      x: 468 - w / 2, y: y - 13.5, width: w, height: 13.5, rx: 6,
      fill: i % 2 ? '#43545f' : '#22303c', stroke: '#10181f', 'stroke-width': 1.1,
    }));
    panWeights.appendChild(svgEl('rect', {
      x: 468 - w / 2 + 4, y: y - 12.5, width: w - 8, height: 3, rx: 1.5,
      fill: 'rgba(255,250,240,0.22)',
    }));
  }
  const label = svgEl('text', { x: 468, y: 212.5, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 800, fill: '#fdf8ec', 'font-family': 'Georgia, serif' });
  label.textContent = `${kg} kg`;
  panWeights.appendChild(label);
}

/** A burst of confetti sparkles over the scale (frozen mid-burst for screenshots). */
export function burst(frozen = false) {
  sparkles.replaceChildren();
  const palette = ['#efcf74', '#c08f2e', '#3f9d63', '#1d8479', '#e8bda9', '#fdf3d7'];
  for (let i = 0; i < 28; i++) {
    const s = document.createElement('span');
    s.className = 'sparkle';
    const size = 7 + (i % 4) * 2.5;
    s.style.width = `${size}px`;
    s.style.height = `${size * (i % 3 === 0 ? 0.55 : 1)}px`;
    s.style.background = palette[i % palette.length];
    if (i % 4 === 1) s.style.borderRadius = '50%';
    const dx = (Math.sin(i * 2.4) * (70 + (i % 6) * 26)).toFixed(0);
    const dy = (-50 - (i % 5) * 30 + Math.cos(i * 1.7) * 22).toFixed(0);
    s.style.left = `${44 + (i % 7) * 2.1}%`;
    s.style.top = `${40 + (i % 4) * 3.6}%`;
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
