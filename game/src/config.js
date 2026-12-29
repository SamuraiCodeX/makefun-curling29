// config.js — sheet geometry, teams, match rules and physics constants for
// Button & Broom — Harbor Ice Curling. Everything is in canvas pixels (1280x720),
// the sheet seen from above: hack on the left, house on the right.

export const VIEW = { width: 1280, height: 720 };

// The sheet of ice and its painted lines (top-down, delivery left to right).
export const SHEET = {
  left: 34, right: 1246, top: 104, bottom: 636,
  centerY: 370,
  hackX: 118,          // delivery hack
  nearHogX: 318,       // stone must be released before here (flavour)
  farHogX: 792,        // a stone that stops short of here, untouched, is removed
  teeX: 1036,          // tee line through the button
  backX: 1206,         // back line: fully past it is out
};
export const HOUSE = { x: SHEET.teeX, y: SHEET.centerY, r12: 148, r8: 99, r4: 50, button: 17 };

export const TEAMS = [
  { id: 0, name: 'Coral', short: 'COR', color: '#ff6b57', dark: '#c73e2c', light: '#ffb3a3', human: true },
  { id: 1, name: 'Teal', short: 'TEA', color: '#17b3a6', dark: '#0b7a71', light: '#8fe3da', human: false },
];

export const MATCH = {
  ends: 4,
  stonesPerTeam: 8,
  freeGuardStones: 4, // first 4 stones of an end: guards in the free-guard zone are protected
};

export const STONE_R = 17;

// Delivery weight: charge 0..1 maps to launch speed. Draw weight to the button is
// roughly 0.45; take-out weight 0.75 and up.
export const WEIGHT = { minSpeed: 180, maxSpeed: 560, chargeSeconds: 1.7 };

// Ice physics: friction decel (px/s^2), curl grows as the stone slows (real curling
// behaviour), sweeping cuts friction and straightens the line.
export const ICE = {
  friction: 58,
  sweptFriction: 49,
  curlAccel: 12,        // lateral accel at full curl, scaled by spin and slowness
  sweptCurlFactor: 0.35,
  stopSpeed: 7,
  restitution: 0.92,    // stone-on-stone elasticity
  boardBounce: 0.35,    // side boards are soft; stones mostly die against them
};

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function dist(ax, ay, bx, by) { return Math.hypot(bx - ax, by - ay); }
export function lerp(a, b, t) { return a + (b - a) * t; }
