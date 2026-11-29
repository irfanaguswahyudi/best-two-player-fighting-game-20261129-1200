// Rivet Reverb — every tuning number and colour in one place.
// The arena is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720, groundY: 592, leftWall: 80, rightWall: 1200 };

/** Fixed simulation step, in seconds: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

export const ROUND_TIME = 99;
export const ROUNDS_TO_WIN = 2;
export const MAX_HP = 100;
export const MAX_METER = 100;
export const SPECIAL_COST = 50;
export const BODY_W = 48;

/** Frames are 1/60 s. Range = reach in px beyond the front edge of the pushbox. */
export const FIGHTERS = {
  veya: {
    id: 'veya', name: 'VEYA', full: 'Veya Rill', title: 'Spark Boxer',
    walk: 300, jumpV: 780, height: 208,
    skin: '#e8b48a', gi: '#185263', giDark: '#0f3a49', trim: '#55e6dd', hair: '#1a2a33',
    accent: '#55e6dd', accent2: '#ff725e', glow: '#55e6dd',
    moves: {
      jab:     { name: 'Pin Spark',  range: 64,  startup: 4,  active: 3, recovery: 9,  damage: 6,  knock: 28,  hitstop: 4,  hitstun: 12, blockstun: 8,  meter: 8,  height: 'high' },
      cross:   { name: 'Slipcross', range: 92,  startup: 7,  active: 3, recovery: 14, damage: 10, knock: 52,  hitstop: 6,  hitstun: 17, blockstun: 11, meter: 11, step: 28, height: 'high' },
      kick:    { name: 'Heelfan',   range: 124, startup: 11, active: 4, recovery: 19, damage: 12, knock: 76,  hitstop: 7,  hitstun: 21, blockstun: 14, meter: 14, height: 'mid' },
      sweep:   { name: 'Low Rivet', range: 112, startup: 12, active: 4, recovery: 15, damage: 9,  knock: 60,  hitstop: 5,  hitstun: 18, blockstun: 10, meter: 10, height: 'low', lowProfile: true, chip: 3, contactY: 26 },
      throw:   { name: 'Rivet Clinch', range: 34, startup: 6, active: 3, recovery: 30, damage: 13, knock: 190, hitstop: 8, hitstun: 26, blockstun: 0, meter: 12, height: 'mid', throw: true, step: 16 },
      special: { name: 'Rivet Bloom', range: 252, startup: 18, active: 7, recovery: 29, damage: 22, knock: 124, hitstop: 11, hitstun: 32, blockstun: 21, meter: 0, launch: 480, height: 'mid' },
    },
  },
  orro: {
    id: 'orro', name: 'ORRO', full: 'Orro Kest', title: 'Resonance Staff',
    walk: 228, jumpV: 720, height: 232,
    skin: '#d9b48f', gi: '#4b3063', giDark: '#342049', trim: '#ffc861', hair: '#101820',
    accent: '#ffc861', accent2: '#8a6ca8', glow: '#ffc861',
    moves: {
      jab:     { name: 'Ferrule Tap', range: 86,  startup: 7,  active: 3, recovery: 14, damage: 7,  knock: 40,  hitstop: 5,  hitstun: 14, blockstun: 9,  meter: 9,  height: 'high' },
      cross:   { name: 'Long Toll',   range: 174, startup: 15, active: 4, recovery: 23, damage: 12, knock: 82,  hitstop: 7,  hitstun: 21, blockstun: 14, meter: 12, height: 'high' },
      kick:    { name: 'Gate Heel',   range: 194, startup: 19, active: 5, recovery: 27, damage: 14, knock: 102, hitstop: 8,  hitstun: 25, blockstun: 17, meter: 15, height: 'mid' },
      sweep:   { name: 'Low Toll',    range: 158, startup: 14, active: 4, recovery: 18, damage: 11, knock: 72,  hitstop: 6,  hitstun: 20, blockstun: 12, meter: 11, height: 'low', lowProfile: true, chip: 3, contactY: 26 },
      throw:   { name: 'Bell Ringer', range: 38, startup: 7, active: 3, recovery: 32, damage: 15, knock: 210, hitstop: 8, hitstun: 28, blockstun: 0, meter: 12, height: 'mid', throw: true, step: 18 },
      special: { name: 'Bellfall',    range: 286, startup: 28, active: 8, recovery: 38, damage: 26, knock: 148, hitstop: 13, hitstun: 38, blockstun: 24, meter: 0, launch: 600, height: 'mid' },
    },
  },
};

/** Block: hold S / Down (crouch-guard). Normal chip 0; special chip 4 (can KO). */
export const BLOCK = { specialChip: 4, defenderMeter: 3, attackerMeter: 2, hitstop: 3 };
export const HIT_METER_TAKEN = 4;

export const PALETTE = {
  skyTop: '#160f2e', skyMid: '#3b1d4e', skyLow: '#7a2d4a',
  sun: '#ffb347', sunGlow: '#ff6b35',
  water: '#241a4d', waterLine: '#55e6dd',
  far: '#2a1840', mid: '#3d2340', near: '#1c1024',
  ground: '#2e1c2a', groundTop: '#4a2c3c', groundLine: '#ffc861',
  panel: '#14101f', panelEdge: '#4a3560',
  text: '#fff0c8', muted: '#b9a8c9', gold: '#ffd166',
  p1: '#55e6dd', p2: '#ffc861',
  hpFull: '#ffd166', hpLow: '#ff4757', hpBack: '#2a1a2e',
  meter: '#7fe7ff', spark: '#ffe66d',
};

/**
 * The Chimeyard at two hours. Same rooftop, same geometry — only the
 * light changes, so a rematch under the night palette plays identically
 * and looks like a different evening. Press V on the title screen.
 */
export const ARENAS = [
  { id: 'dusk', name: 'Chimeyard at Dusk', palette: PALETTE },
  {
    id: 'night', name: 'Chimeyard at Night',
    palette: {
      ...PALETTE,
      skyTop: '#070d24', skyMid: '#122544', skyLow: '#1d4258',
      sun: '#e9f2ff', sunGlow: '#7fb2e5',
      water: '#0d1830', waterLine: '#7fe7ff',
      far: '#0e1830', mid: '#16263f', near: '#080f1e',
      ground: '#131a29', groundTop: '#1f2c42', groundLine: '#bfe0ff',
      panel: '#0a0f1e', panelEdge: '#33507a',
      text: '#eaf4ff', muted: '#93a9c9',
    },
  },
];

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** HUD boxes at 1280x720 (drawn by render.js). */
export const HUD = {
  barY: 58, barH: 30, barW: 470,
  p1BarX: 56, p2BarX: 1280 - 56 - 470,
  nameY: 24, nameH: 28,
  timerCx: 640, timerCy: 74, timerR: 46,
  pipY: 102,
  meterY: 642, meterH: 14, meterW: 360,
  hintY: 676,
};

export const BEST_KEY = 'rivet-reverb.best';
