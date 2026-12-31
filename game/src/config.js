// config.js — sheet geometry, teams, arenas, difficulty levels, called shots,
// match rules and physics constants for Button & Broom. Everything is in canvas
// pixels (1280x720), the sheet seen from above: hack on the left, house right.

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
  ends: 4,             // default; the menu can switch to a full 8-end match
  stonesPerTeam: 8,
  freeGuardStones: 4,  // first 4 stones of an end: guards in the free-guard zone are protected
};

export const STONE_R = 17;

// Broadcast scale: the 12-foot ring's radius (148px) is 6 feet = 182.9cm, so
// distances are reported in centimetres like a real curling broadcast measure,
// never in screen pixels.
export const CM_PER_PX = 182.9 / HOUSE.r12;
export function cmOf(px) { return Math.max(1, Math.round(px * CM_PER_PX)); }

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

// Four venues (key T). Each re-skins the backdrop, ice tint, house rings, boards
// and the emblem frozen under the ice, so the sheet reads as a different place.
export const ARENAS = [
  {
    id: 'harbor', name: 'Harbor Night', tag: 'lamplit docks, salt in the air',
    bgTop: '#0d2233', bgBottom: '#081826',
    ice: ['#dceef5', '#cfe6f0', '#e6f3f8'], slab: '#274b5e', board: '#17384c',
    lamp: 'rgba(255,214,140,', rings: ['#2e6fb7', '#f4f9fb', '#d84a3a', '#f7f3e8'],
    line: 'rgba(46,111,183,', emblem: 'compass',
    boards: ['HARBOR LANTERNS', 'SALT & SAIL TEA', 'BUTTON & BROOM', 'PIER NINE FISHING'],
  },
  {
    id: 'aurora', name: 'Aurora Fjord', tag: 'green fire over black water',
    bgTop: '#071a24', bgBottom: '#04101a',
    ice: ['#d8f2ec', '#c2e8e4', '#e2f6ef'], slab: '#173d3a', board: '#0e2c2e',
    lamp: 'rgba(140,255,205,', rings: ['#1d7a6e', '#f2fbf6', '#7b4fa6', '#fdf6e3'],
    line: 'rgba(29,122,110,', emblem: 'aurora',
    boards: ['FJORD LIGHT TOURS', 'NORTH PINE LODGE', 'BUTTON & BROOM', 'AURORA POST'],
  },
  {
    id: 'glasshouse', name: 'Glasshouse', tag: 'curling among the orchids',
    bgTop: '#1d2b1a', bgBottom: '#101c10',
    ice: ['#eef3e2', '#e2ecd2', '#f4f7e8'], slab: '#3d5a34', board: '#2a4225',
    lamp: 'rgba(255,236,170,', rings: ['#4a7c3a', '#fbfaf0', '#d98a2b', '#fff8e6'],
    line: 'rgba(74,124,58,', emblem: 'leaves',
    boards: ['ORCHID HOUSE CAFE', 'FERN & GLASS CO.', 'BUTTON & BROOM', 'SEEDLING SUPPLY'],
  },
  {
    id: 'granite', name: 'Granite Hall', tag: 'old stone, older grudges',
    bgTop: '#232028', bgBottom: '#141218',
    ice: ['#e8e6ee', '#d9d6e4', '#efedf4'], slab: '#45404f', board: '#2e2a36',
    lamp: 'rgba(255,205,130,', rings: ['#5a4a7a', '#f6f4fa', '#a63a4a', '#f7f0dc'],
    line: 'rgba(90,74,122,', emblem: 'crest',
    boards: ['GRANITE HALL INN', 'OLD STONE BAKERY', 'BUTTON & BROOM', 'HALL OF ENDS'],
  },
];

// AI skip levels (key D). Error scales feed straight into ai.js: Club misses like
// a club curler, Champion is metronomic and almost always calls the take-out.
export const DIFFICULTIES = [
  { id: 'club', name: 'Club', angleErr: 0.016, speedErr: 0.068, takeoutChance: 0.6, guardErr: 62 },
  { id: 'pro', name: 'Pro', angleErr: 0.01, speedErr: 0.042, takeoutChance: 0.82, guardErr: 44 },
  { id: 'champion', name: 'Champion', angleErr: 0.005, speedErr: 0.022, takeoutChance: 0.95, guardErr: 26 },
];

// Called shots (keys 1-4): declare the shot before delivery, get judged on it
// after the stone settles. Evaluation lives in features.js.
export const CALLED_SHOTS = [
  { id: 'draw', key: '1', name: 'Draw', hint: 'finish in the house' },
  { id: 'guard', key: '2', name: 'Guard', hint: 'stop in the free-guard zone' },
  { id: 'takeout', key: '3', name: 'Take-out', hint: 'remove a Teal stone' },
  { id: 'freeze', key: '4', name: 'Freeze', hint: 'stop touching a Teal stone' },
];

// Clickable HUD regions shared by render-hud.js (drawing) and input.js (clicks).
export const CALLED_CHIP_ROW = { x: 392, y: 600, w: 128, h: 30, gap: 8 };
export const MENU_ROWS = [
  { id: 'arena', y: 300 }, { id: 'ends', y: 348 }, { id: 'difficulty', y: 396 },
  { id: 'drills', y: 444 }, { id: 'start', y: 516 },
];
export const MENU_PANEL = { x: 64, y: 128, w: 584, h: 472 };

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function dist(ax, ay, bx, by) { return Math.hypot(bx - ax, by - ay); }
export function lerp(a, b, t) { return a + (b - a) * t; }
