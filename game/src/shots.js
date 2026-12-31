// shots.js — deterministic staged scenes for screenshots (?shot=1..4), posed
// with the game's own stones, sweepers, HUD, shot chart and stats so every
// capture is a real render: 1 cover (Harbor Night, sweepers running a stone
// home), 2 delivery (Aurora Fjord, called draw, house-cam inset), 3 sweeping
// (Glasshouse, brooms down, speed + sweep meters), 4 end scored (Granite Hall,
// counting stones, verdict, shot chart full of final positions).

import { HOUSE, SHEET, cmOf } from './config.js';
import { makeStone, scoreEnd } from './stones.js';
import { freshStats, pushCommentary, recordShotChart } from './features.js';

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

// Fill the v2 furniture: stats, shot chart (from the posed stones plus a few
// earlier finishes) and the commentary ticker.
function dressScene(state, stats, tickerLines, drillBest) {
  state.stats = { ...freshStats(), ...stats };
  // Practice history that matches a player mid-match: drills best fills in
  // as the staged evening goes on, never a bare 0/60 beside made calls.
  state.drillBest = drillBest;
  state.shotChart = [];
  const earlier = [
    [1, HOUSE.x - 150, HOUSE.y - 120], [0, HOUSE.x + 130, HOUSE.y - 96],
    [1, HOUSE.x - 40, HOUSE.y + 150], [0, SHEET.teeX - HOUSE.r12 - 190, HOUSE.y + 96],
  ];
  for (const [team, x, y] of earlier) {
    state.shotChart.push({ x, y, team, end: state.end - 1, removed: false });
  }
  for (const stone of state.stones) {
    if (stone.delivered && !stone.isActive) recordShotChart(state, stone);
  }
  state.ticker = '';
  for (const line of tickerLines) pushCommentary(state, line);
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
  state.readyStone = null;
  state.charge = 0;
  state.curl = 1;
  state.muted = false;
  state.mode = 'match';
  state.drillTarget = null;
  state.verdict = null;
  state.verdictTimer = 0;
  state.speedMs = 0;
  state.sweepIntensity = 0;
  state.endsTotal = 8;
  state.difficulty = 2; // Champion
  state.calledShot = 'draw';

  if (which === 1) {
    // Cover: Harbor Night, sweepers running a Coral stone into a crowded
    // house, skip calling it, shot chart and stats live.
    state.arenaIndex = 0;
    state.end = 5; state.hammer = 0; state.turn = 0;
    state.thrown = [6, 6];
    state.endScores = [[2, 0], [0, 1], [1, 0], [0, 2], [null, null],
      [null, null], [null, null], [null, null]];
    state.totals = [3, 3];
    state.phase = 'sliding';
    state.calledShot = 'takeout';
    state.message = 'Coral calls the take-out!';
    houseBattle(state);
    const sliding = place(state, 0, 796, SHEET.centerY - 6, 1.2);
    sliding.vx = 268; sliding.vy = 18; sliding.spin = 1; sliding.moving = true;
    sliding.isActive = true; sliding.sweepGlow = 1;
    state.activeStone = sliding;
    state.sweeping = true;
    state.speedMs = 2.4;
    state.sweepIntensity = 0.88;
    brushTrailIntoHouse(state, 0);
    // Snow chips flying off both broom heads in front of the stone.
    for (let i = 0; i < 30; i++) {
      const top = i < 15;
      state.particles.push({
        x: 782 + (i % 8) * 6, y: (top ? 300 : 406) + Math.floor((i % 15) / 8) * 13,
        vx: 46, vy: top ? -26 : 22, life: 0.75, size: 2.3,
      });
    }
    dressScene(state,
      { calledAttempts: 9, calledMade: 7, takeoutsMade: 3, bestDrawPx: 14,
        byKind: { draw: [3, 4], guard: [1, 1], takeout: [2, 3], freeze: [1, 1] } },
      ['Coral calls the take-out — sweepers are flying!',
        'End 5 of 8, hammer with Coral, honours even at the harbor',
        'House cam shows a crowded four-foot'],
      [8, 7, 6, 0, 5, 0]);
  } else if (which === 2) {
    // Delivery: Aurora Fjord, aim line + curl preview, called Draw chip lit,
    // weight charged, house-cam inset plotting the end so far.
    state.arenaIndex = 1;
    state.end = 3; state.hammer = 1; state.turn = 0;
    state.thrown = [3, 3];
    state.endScores = [[0, 2], [2, 0], [null, null], [null, null],
      [null, null], [null, null], [null, null], [null, null]];
    state.totals = [2, 2];
    state.phase = 'aim';
    state.aimAngle = -0.052;
    state.charge = 0.46;
    state.curl = 1;
    state.calledShot = 'draw';
    state.mouse = { x: HOUSE.x - 30, y: HOUSE.y - 58 };
    state.message = 'Called: Draw — finish in the house';
    place(state, 1, HOUSE.x + 20, HOUSE.y - 16, 2.2);
    place(state, 0, HOUSE.x - 84, HOUSE.y + 44, 0.9);
    place(state, 1, SHEET.teeX - HOUSE.r12 - 66, HOUSE.y - 40, 1.7);
    place(state, 0, HOUSE.x + 78, HOUSE.y + 66, 2.9);
    const ready = place(state, 0, SHEET.hackX, SHEET.centerY, 0.4);
    ready.delivered = false;
    state.readyStone = ready;
    brushTrailIntoHouse(state, 1);
    dressScene(state,
      { calledAttempts: 5, calledMade: 4, takeoutsMade: 1, bestDrawPx: 21,
        byKind: { draw: [2, 3], guard: [1, 1], takeout: [1, 1], freeze: [0, 0] } },
      ['Aurora over the fjord, ice like glass',
        'Coral calls the draw to the button',
        'Teal\'s Champion skip watches from the house'],
      [6, 5, 0, 0, 0, 0]);
  } else if (which === 3) {
    // Sweeping: Glasshouse, both Coral sweepers scrubbing in front of the
    // sliding stone, speed and sweep-intensity meters alive.
    state.arenaIndex = 2;
    state.end = 6; state.hammer = 0; state.turn = 0;
    state.thrown = [7, 6];
    state.endScores = [[2, 0], [0, 1], [1, 0], [0, 2], [2, 0],
      [null, null], [null, null], [null, null]];
    state.totals = [5, 3];
    state.phase = 'sliding';
    state.calledShot = 'guard';
    state.message = 'Sweep it home!';
    houseBattle(state);
    const sliding = place(state, 0, 688, SHEET.centerY - 58, 1.2);
    sliding.vx = 252; sliding.vy = 36; sliding.spin = 1; sliding.moving = true;
    sliding.isActive = true; sliding.sweepGlow = 1;
    state.activeStone = sliding;
    state.sweeping = true;
    state.speedMs = 2.3;
    state.sweepIntensity = 0.93;
    for (let i = 0; i < 30; i++) {
      const t = i / 29;
      state.trail.push({
        x: 318 + t * 380, y: SHEET.centerY - 104 + t * 44 + Math.sin(t * 5) * 5,
        angle: 0.12, alpha: 0.3 + t * 0.65, team: 0, wobble: i * 1.1,
      });
    }
    for (let i = 0; i < 26; i++) {
      state.particles.push({
        x: 704 + (i % 7) * 7, y: SHEET.centerY - 80 + Math.floor(i / 7) * 12,
        vx: 40, vy: -20, life: 0.7, size: 2.2,
      });
    }
    dressScene(state,
      { calledAttempts: 11, calledMade: 8, takeoutsMade: 4, bestDrawPx: 11,
        byKind: { draw: [4, 5], guard: [1, 2], takeout: [3, 3], freeze: [0, 1] } },
      ['Brooms down in the Glasshouse — hard, hard!',
        'Stone speed 2.3 m/s and holding its line',
        'The skip is screaming from the house'],
      [8, 7, 7, 6, 5, 4]);
  } else {
    // End scored: Granite Hall, counting stones ringed, measure line, banner,
    // called-shot verdict and a full shot chart.
    state.arenaIndex = 3;
    state.end = 6; state.hammer = 1; state.turn = 1;
    state.thrown = [8, 8];
    state.endScores = [[2, 0], [0, 1], [1, 0], [0, 2], [2, 0], [2, 0],
      [null, null], [null, null]];
    state.totals = [7, 3];
    state.phase = 'end-end';
    state.calledShot = 'draw';
    state.message = 'Click / Space for end 7';
    houseBattle(state);
    place(state, 0, HOUSE.x + 28, HOUSE.y + 36, 1.6); // second counter for Coral
    brushTrailIntoHouse(state, 0);
    const result = scoreEnd(state.stones);
    state.countingIds = new Set(result.counting.map((c) => c.stone.id));
    const decider = result.counting[result.counting.length - 1];
    state.measure = {
      x: decider.stone.x, y: decider.stone.y,
      label: `${cmOf(decider.d)} cm to button`,
    };
    state.banner = {
      title: 'Coral scores 2!',
      sub: 'End 6 of 8 · Coral 7 — 3 Teal · hammer to Teal',
    };
    state.bannerTimer = Infinity;
    state.verdict = { made: true, headline: '✓ Called Draw: 21 cm from the button' };
    state.verdictTimer = Infinity;
    dressScene(state,
      { calledAttempts: 14, calledMade: 11, takeoutsMade: 5, bestDrawPx: 9,
        byKind: { draw: [5, 6], guard: [2, 3], takeout: [3, 4], freeze: [1, 1] } },
      ['Coral scores two in the Granite Hall',
        'Called shots: 11 of 14 made tonight',
        'Shot chart tells the story — Coral owns the button'],
      [9, 8, 7, 7, 6, 5]);
  }
  return state;
}
