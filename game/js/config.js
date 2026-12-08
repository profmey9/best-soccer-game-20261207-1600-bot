// config.js — one job: the shared constants, teams and helpers every other
// file reads. No rendering, no game logic, just the numbers and names.
'use strict';

const W = 1280, H = 720;

// Pitch geometry (top-down view). Goals sit on the left and right edges.
const PITCH = {
  left: 104, right: 1176, top: 132, bottom: 628,
  goalTop: 302, goalBottom: 418, goalDepth: 26,
  centerX: 640, centerY: 380,
};
PITCH.width = PITCH.right - PITCH.left;
PITCH.height = PITCH.bottom - PITCH.top;

const TEAMS = {
  A: {
    key: 'A', name: 'LANTERNS', short: 'LAN', kit: '#f7b731', trim: '#7a4d00',
    shorts: '#20242c', attack: +1, // attacks the right-hand goal
    players: [
      { name: 'Mara Voss', num: 1, role: 'GK' },
      { name: 'Ibo Kane', num: 2, role: 'DF' },
      { name: 'Tomas Rye', num: 3, role: 'DF' },
      { name: 'Sana Idris', num: 8, role: 'MF' },
      { name: 'Leo Marsh', num: 10, role: 'MF' },
      { name: 'Dario Flint', num: 9, role: 'FW' },
    ],
  },
  B: {
    key: 'B', name: 'DOCKERS', short: 'DOC', kit: '#17b8a4', trim: '#06483f',
    shorts: '#20242c', attack: -1, // attacks the left-hand goal
    players: [
      { name: 'Efe Balogun', num: 1, role: 'GK' },
      { name: 'Noor Haddad', num: 4, role: 'DF' },
      { name: 'Piotr Vale', num: 5, role: 'DF' },
      { name: 'June Okafor', num: 6, role: 'MF' },
      { name: 'Felix Brandt', num: 7, role: 'MF' },
      { name: 'Omar Diallo', num: 11, role: 'FW' },
    ],
  },
};

// Formation home spots, as fractions of the pitch (0..1 along each axis),
// from the team's own attacking direction. GK, DF, DF, MF, MF, FW.
const FORMATION = [
  { fx: 0.06, fy: 0.50 },
  { fx: 0.24, fy: 0.28 },
  { fx: 0.24, fy: 0.72 },
  { fx: 0.46, fy: 0.22 },
  { fx: 0.46, fy: 0.78 },
  { fx: 0.62, fy: 0.50 },
];

const MATCH = {
  startClock: 89 * 60 + 12, // the cover opens in the 89th minute: a cup final on a knife edge
  fullTime: 90 * 60 + 180,  // 90:00 plus three minutes of stoppage time
  kickoffScore: [2, 1],     // Lanterns lead the Dockers 2-1 when the cover loads
};

// Seeded random so a screenshot preset always renders the same crowd.
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
function lerp(a, b, t) { return a + (b - a) * t; }
function dist(ax, ay, bx, by) { const dx = bx - ax, dy = by - ay; return Math.sqrt(dx * dx + dy * dy); }
function fmtClock(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60), r = s % 60;
  return (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r;
}
