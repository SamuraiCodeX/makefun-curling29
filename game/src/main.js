// main.js — Button & Broom match flow: 4 ends, 8 stones a side, hammer passes
// to the team that did not score, free-guard-zone protection early in the end,
// AI turns for Teal, banners, and the render loop tying sheet + HUD together.

import { HOUSE, MATCH, SHEET, TEAMS, VIEW, WEIGHT, clamp, lerp } from './config.js';
import { makeStone, resetStoneIds, scoreEnd, snapshotStones, restoreStones, inFreeGuardZone } from './stones.js';
import { launchStone, stepPhysics, applyHogRule, anyMoving } from './physics.js';
import { chooseAiShot, aiWantsSweep, describeHouse } from './ai.js';
import { attachInput, playerSweeping } from './input.js';
import { drawSheet, drawStones, drawStone, drawAim, drawBrooms, drawParticles, drawMeasure } from './render-sheet.js';
import { drawHud } from './render-hud.js';
import { setupShot } from './shots.js';
import { setSlideSound, setSweepSound, playClick, playRelease, playScore } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const state = {
  stones: [], trail: [], particles: [],
  end: 1, hammer: 0, turn: 1, thrown: [0, 0],
  endScores: [], totals: [0, 0],
  phase: 'aim', // aim | sliding | ai-wait | end-end | match-end
  aimAngle: 0, curl: 1, charge: 0, charging: false,
  mouse: { x: HOUSE.x, y: SHEET.centerY }, mouseTime: 0, mouseSpeed: 0,
  spaceHeld: false, sweeping: false, activeStone: null, readyStone: null,
  aiShot: null, aiTimer: 0, banner: null, bannerTimer: 0,
  measure: null, countingIds: null, message: '', time: 0,
  muted: false, showHelp: false, snapshot: null, shotMode: 0,
};

function newMatch() {
  resetStoneIds();
  state.end = 1;
  state.hammer = Math.random() < 0.5 ? 0 : 1;
  state.totals = [0, 0];
  state.endScores = Array.from({ length: MATCH.ends }, () => [null, null]);
  startEnd();
}

function startEnd() {
  state.stones = [];
  state.trail = [];
  state.particles = [];
  state.thrown = [0, 0];
  state.measure = null;
  state.countingIds = null;
  state.banner = {
    title: `End ${state.end} of ${MATCH.ends}`,
    sub: `${TEAMS[state.hammer].name} has the hammer (last stone)`,
  };
  state.bannerTimer = 2.2;
  // The team without hammer throws first; hammer team throws stones 2,4,…,16.
  state.turn = 1 - state.hammer;
  beginTurn();
}

function beginTurn() {
  state.activeStone = null;
  state.sweeping = false;
  state.charge = 0;
  state.charging = false;
  if (state.thrown[0] >= MATCH.stonesPerTeam && state.thrown[1] >= MATCH.stonesPerTeam) {
    finishEnd();
    return;
  }
  state.snapshot = snapshotStones(state.stones);
  if (TEAMS[state.turn].human) {
    state.phase = 'aim';
    state.readyStone = makeStone(0, SHEET.hackX, SHEET.centerY);
    state.message = describeHouse(state);
  } else {
    state.phase = 'ai-wait';
    state.aiShot = chooseAiShot(state);
    state.aiTimer = 1.15;
    state.message = state.aiShot.label;
    state.readyStone = makeStone(1, SHEET.hackX, SHEET.centerY);
  }
}

function deliver(team, angle, speed, spin) {
  const stone = state.readyStone && state.readyStone.team === team
    ? state.readyStone : makeStone(team, SHEET.hackX, SHEET.centerY);
  stone.x = SHEET.hackX; stone.y = SHEET.centerY;
  stone.isActive = true;
  state.stones.push(stone);
  state.activeStone = stone;
  state.readyStone = null;
  state.thrown[team]++;
  launchStone(stone, angle, speed, spin);
  state.phase = 'sliding';
  playRelease();
}

function startCharge() {
  if (state.phase !== 'aim') return;
  state.charging = true;
  state.charge = 0;
}

function releaseCharge() {
  if (!state.charging) return;
  state.charging = false;
  const speed = lerp(WEIGHT.minSpeed, WEIGHT.maxSpeed, clamp(state.charge, 0, 1));
  const weightName = state.charge < 0.36 ? 'guard weight'
    : state.charge < 0.52 ? 'draw weight'
    : state.charge < 0.72 ? 'hit-and-roll weight' : 'take-out weight!';
  state.message = `Coral throws ${weightName}`;
  deliver(0, state.aimAngle, speed, state.curl);
  state.charge = 0;
}

function settleShot() {
  const delivered = state.activeStone;
  const hogged = applyHogRule(delivered);
  if (hogged) state.message = 'Hogged! Stone never crossed the far hog line — removed.';

  // Free-guard-zone: in the first stones of the end, an opponent guard between
  // hog line and house cannot be removed; restore it and pull the thrower.
  const thrownTotal = state.thrown[0] + state.thrown[1];
  if (thrownTotal <= MATCH.freeGuardStones + 1 && state.snapshot) {
    const violated = state.stones.some((s) => s.team !== delivered.team
      && s.removed && state.snapshot.some((p) => p.id === s.id && !p.removed
        && inFreeGuardZone({ ...s, x: p.x, y: p.y, removed: false })));
    if (violated) {
      restoreStones(state.stones, state.snapshot);
      delivered.removed = true;
      state.message = 'Free-guard zone! Guard restored, thrower removed.';
    }
  }
  if (delivered) delivered.isActive = false;
  setSlideSound(0);
  setSweepSound(false);
  state.turn = 1 - state.turn;
  beginTurn();
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  const scores = [0, 0];
  if (result.team >= 0) scores[result.team] = result.points;
  state.endScores[state.end - 1] = scores;
  state.totals[0] += scores[0];
  state.totals[1] += scores[1];
  state.countingIds = new Set(result.counting.map((c) => c.stone.id));
  if (result.counting.length) {
    const decider = result.counting[result.counting.length - 1];
    state.measure = {
      x: decider.stone.x, y: decider.stone.y,
      label: `${Math.round(decider.d)}px to button`,
    };
  }
  if (result.team >= 0) {
    // Scoring team gives up the hammer; a blank end keeps it where it is.
    state.hammer = 1 - result.team;
    playScore(result.team);
  }
  const lastEnd = state.end >= MATCH.ends;
  if (lastEnd) {
    state.phase = 'match-end';
    const winner = state.totals[0] === state.totals[1] ? -1 : (state.totals[0] > state.totals[1] ? 0 : 1);
    state.banner = {
      title: winner < 0 ? 'Honours even at the harbor!'
        : winner === 0 ? 'Coral takes the match!' : 'Teal takes the match!',
      sub: `Final: Coral ${state.totals[0]} — ${state.totals[1]} Teal · press R to play again`,
    };
    state.message = 'Press R for a rematch';
  } else {
    state.phase = 'end-end';
    state.banner = result.team < 0
      ? { title: 'Blank end — no score', sub: `${TEAMS[state.hammer].name} keeps the hammer · click / Space for end ${state.end + 1}` }
      : {
          title: `${TEAMS[result.team].name} scores ${result.points}!`,
          sub: `End ${state.end} of ${MATCH.ends} · Coral ${state.totals[0]} — ${state.totals[1]} Teal · hammer to ${TEAMS[state.hammer].name}`,
        };
    state.message = `Click / Space for end ${state.end + 1}`;
  }
  state.bannerTimer = Infinity;
}

function advance() {
  if (state.phase === 'end-end') {
    state.end++;
    startEnd();
  } else if (state.phase === 'match-end') {
    newMatch();
  }
}

function update(dt) {
  state.time += dt;
  if (state.banner && state.bannerTimer !== Infinity) {
    state.bannerTimer -= dt;
    if (state.bannerTimer <= 0) state.banner = null;
  }
  if (state.charging) {
    state.charge = clamp(state.charge + dt / WEIGHT.chargeSeconds, 0, 1);
  }
  if (state.phase === 'ai-wait') {
    state.aiTimer -= dt;
    state.aimAngle = state.aiShot.angle;
    state.curl = state.aiShot.spin;
    if (state.aiTimer <= 0) {
      deliver(1, state.aiShot.angle, state.aiShot.speed, state.aiShot.spin);
    }
  }
  if (state.phase === 'sliding') {
    state.sweeping = state.activeStone && state.activeStone.team === 0
      ? playerSweeping(state)
      : aiWantsSweep(state, state.activeStone);
    const subSteps = 3;
    for (let i = 0; i < subSteps; i++) {
      const events = stepPhysics(state.stones, dt / subSteps, state.sweeping, state.trail, state.particles);
      for (const e of events) playClick(e.strength);
    }
    const active = state.activeStone;
    setSlideSound(active ? Math.hypot(active.vx, active.vy) : 0);
    setSweepSound(state.sweeping && active && Math.hypot(active.vx, active.vy) > 20);
    if (!anyMoving(state.stones)) settleShot();
  } else {
    // Trails and snow keep settling between shots.
    stepPhysics(state.stones, dt, false, state.trail, state.particles);
  }
}

function drawHelp() {
  ctx.fillStyle = 'rgba(7,26,39,0.94)';
  ctx.fillRect(290, 120, 700, 470);
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3;
  ctx.strokeRect(290, 120, 700, 470);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f4f9fb';
  ctx.font = '800 30px Georgia, serif';
  ctx.fillText('How to curl at the harbor', 330, 172);
  ctx.font = '600 18px system-ui, sans-serif';
  const lines = [
    'You are Coral. Four ends, eight stones each, alternate throws.',
    'The hammer team throws last — a real advantage, guard it well.',
    '',
    'Aim with the mouse (the skip\'s broom + dotted curl preview).',
    'A / D picks in-turn or out-turn: the stone bends that way,',
    'more and more as it slows. Hold mouse / Enter to charge weight,',
    'release to deliver. Draw weight stops in the house; take-out',
    'weight blasts a stone out — both are worth playing.',
    '',
    'While your stone slides, hold SPACE or waggle the mouse fast',
    'in front of it to sweep: sweeping carries it farther and',
    'holds it straighter. Watch the brush trail shine.',
    '',
    'Only the closest team scores, one per stone inside the',
    'opponent\'s best. Stones short of the far hog line are hogged',
    'and removed; early guards sit safe in the free-guard zone.',
    '',
    'R restart · M mute · H close this help',
  ];
  lines.forEach((text, i) => ctx.fillText(text, 330, 212 + i * 25));
}

function render() {
  drawSheet(ctx, state);
  if (state.phase === 'aim' || state.phase === 'ai-wait') drawAim(ctx, state);
  drawStones(ctx, state);
  if (state.readyStone && (state.phase === 'aim' || state.phase === 'ai-wait')) {
    drawStone(ctx, state.readyStone, state);
  }
  drawMeasure(ctx, state);
  drawBrooms(ctx, state);
  drawParticles(ctx, state.particles);
  drawHud(ctx, state);
  if (state.showHelp) drawHelp();
}

// Screenshot staging: ?shot=1..4 freezes a posed scene (no physics advance).
const shotParam = new URLSearchParams(window.location.search).get('shot');
if (shotParam) {
  state.shotMode = Number(shotParam);
  setupShot(state, state.shotMode);
  state.time = 1.25;
  render();
} else {
  attachInput(canvas, state, { startCharge, releaseCharge, advance, restart: newMatch });
  newMatch();
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    update(dt);
    render();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

export { state, VIEW };
