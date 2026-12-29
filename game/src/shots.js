// shots.js — deterministic staged scenes for screenshots (?shot=1..4), posed
// with the game's own stones, trails and HUD so every capture is a real render:
// 1 cover house battle, 2 delivery aim, 3 sweeping, 4 end scored.

import { HOUSE, SHEET } from './config.js';
import { makeStone, scoreEnd } from './stones.js';

function place(state, team, x, y, angle) {
  const stone = makeStone(team, x, y);
  stone.angle = angle;
  stone.delivered = true;
  state.stones.push(stone);
  return stone;
}

// A polished brush trail curving into the house, as the sweepers left it.
function brushTrailIntoHouse(state, team) {
  for (let i = 0; i < 34; i++) {
    const t = i / 33;
    const x = 560 + t * 430;
    const y = SHEET.centerY - 96 + Math.sin(t * Math.PI * 0.72) * 92 + t * 30;
    state.trail.push({
      x, y, angle: Math.atan2(60, 430) + Math.cos(t * 3) * 0.08,
      alpha: 0.35 + t * 0.6, team, wobble: i * 0.9,
    });
  }
}

function houseBattle(state) {
  // Coral sits shot on the button, Teal counting second, guards out front.
  place(state, 0, HOUSE.x - 14, HOUSE.y + 10, 0.7);
  place(state, 1, HOUSE.x + 44, HOUSE.y - 38, 2.1);
  place(state, 0, HOUSE.x - 72, HOUSE.y - 52, 1.4);
  place(state, 1, HOUSE.x + 8, HOUSE.y + 82, 2.8);
  place(state, 0, HOUSE.x + 96, HOUSE.y + 30, 0.2);
  place(state, 1, HOUSE.x - 118, HOUSE.y + 66, 1.9);
  place(state, 0, SHEET.teeX - HOUSE.r12 - 74, HOUSE.y - 26, 1.1); // Coral guard
  place(state, 1, SHEET.teeX - HOUSE.r12 - 128, HOUSE.y + 58, 2.5); // Teal guard
  place(state, 1, HOUSE.x - 30, HOUSE.y - 104, 0.5);
}

export function setupShot(state, which) {
  state.stones = [];
  state.trail = [];
  state.particles = [];
  state.banner = null;
  state.measure = null;
  state.countingIds = null;
  state.sweeping = false;
  state.activeStone = null;
  state.charge = 0;
  state.curl = 1;
  state.muted = false;

  if (which === 1) {
    // Cover: mid-end battle, brush trail into the house, scoreboard live.
    state.end = 3; state.hammer = 0; state.turn = 0;
    state.thrown = [6, 6];
    state.endScores = [[2, 0], [0, 1], [null, null], [null, null]];
    state.totals = [2, 1];
    state.phase = 'aim';
    state.aimAngle = -0.045;
    state.mouse = { x: HOUSE.x - 14, y: HOUSE.y + 10 };
    state.message = 'Coral sits shot — draw for two?';
    houseBattle(state);
    brushTrailIntoHouse(state, 0);
  } else if (which === 2) {
    // Delivery: aim line, curl preview, ghost stone, weight charged to draw.
    state.end = 2; state.hammer = 1; state.turn = 0;
    state.thrown = [3, 3];
    state.endScores = [[0, 2], [null, null], [null, null], [null, null]];
    state.totals = [0, 2];
    state.phase = 'aim';
    state.aimAngle = -0.052;
    state.charge = 0.46;
    state.curl = 1;
    state.mouse = { x: HOUSE.x - 30, y: HOUSE.y - 58 };
    state.message = 'Draw weight… release to deliver';
    place(state, 1, HOUSE.x + 20, HOUSE.y - 16, 2.2);
    place(state, 0, HOUSE.x - 84, HOUSE.y + 44, 0.9);
    place(state, 1, SHEET.teeX - HOUSE.r12 - 66, HOUSE.y - 40, 1.7);
    place(state, 0, HOUSE.x + 78, HOUSE.y + 66, 2.9);
    const ready = place(state, 0, SHEET.hackX, SHEET.centerY, 0.4);
    ready.delivered = false;
    state.readyStone = ready;
    brushTrailIntoHouse(state, 1);
  } else if (which === 3) {
    // Sweeping: Coral stone on its way, brooms down, trail shining behind it.
    state.end = 3; state.hammer = 0; state.turn = 0;
    state.thrown = [7, 6];
    state.endScores = [[2, 0], [0, 1], [null, null], [null, null]];
    state.totals = [2, 1];
    state.phase = 'sliding';
    state.message = 'Sweep it home!';
    houseBattle(state);
    const sliding = place(state, 0, 700, SHEET.centerY - 64, 1.2);
    sliding.vx = 250; sliding.vy = 34; sliding.spin = 1; sliding.moving = true;
    sliding.isActive = true; sliding.sweepGlow = 1;
    state.activeStone = sliding;
    state.sweeping = true;
    for (let i = 0; i < 30; i++) {
      const t = i / 29;
      state.trail.push({
        x: 330 + t * 380, y: SHEET.centerY - 108 + t * 46 + Math.sin(t * 5) * 5,
        angle: 0.12, alpha: 0.3 + t * 0.65, team: 0, wobble: i * 1.1,
      });
    }
    for (let i = 0; i < 26; i++) {
      state.particles.push({
        x: 716 + (i % 7) * 7, y: SHEET.centerY - 84 + Math.floor(i / 7) * 12,
        vx: 40, vy: -20, life: 0.7, size: 2.2,
      });
    }
  } else {
    // End scored: counting stones ringed, measure line, banner up.
    state.end = 3; state.hammer = 1; state.turn = 1;
    state.thrown = [8, 8];
    state.endScores = [[2, 0], [0, 1], [2, 0], [null, null]];
    state.totals = [4, 1];
    state.phase = 'end-end';
    state.message = 'Click / Space for end 4';
    houseBattle(state);
    place(state, 0, HOUSE.x + 28, HOUSE.y + 36, 1.6); // second counter for Coral
    brushTrailIntoHouse(state, 0);
    const result = scoreEnd(state.stones);
    state.countingIds = new Set(result.counting.map((c) => c.stone.id));
    const decider = result.counting[result.counting.length - 1];
    state.measure = {
      x: decider.stone.x, y: decider.stone.y,
      label: `${Math.round(decider.d)}px to button`,
    };
    state.banner = {
      title: 'Coral scores 2!',
      sub: 'End 3 of 4 · Coral 4 — 1 Teal · hammer to Teal',
    };
  }
  return state;
}
