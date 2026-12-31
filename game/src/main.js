// main.js — Button & Broom match flow: start menu (arena, 4/8 ends, AI level,
// practice drills), called shots judged after every Coral delivery, shot chart
// and statistics, hammer passing, free-guard-zone protection, AI turns for
// Teal, commentary ticker, banners, and the render loop.

import {
  ARENAS, CALLED_SHOTS, DIFFICULTIES, HOUSE, MATCH, SHEET, TEAMS, VIEW, WEIGHT,
  clamp, cmOf, lerp,
} from './config.js';
import { makeStone, resetStoneIds, scoreEnd, snapshotStones, restoreStones, inFreeGuardZone } from './stones.js';
import { launchStone, stepPhysics, applyHogRule, anyMoving } from './physics.js';
import { chooseAiShot, aiWantsSweep, describeHouse } from './ai.js';
import { attachInput, playerSweeping } from './input.js';
import { drawSheet, drawStones, drawStone, drawAim, drawParticles, drawMeasure } from './render-sheet.js';
import { drawPeople } from './render-people.js';
import { drawHud } from './render-hud.js';
import {
  DRILLS, drillVerdict, freshStats, judgeCalledShot, pushCommentary,
  recordShotChart, snapshotOpponents,
} from './features.js';
import { setupShot } from './shots.js';
import { setSlideSound, setSweepSound, playClick, playRelease, playScore } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const state = {
  stones: [], trail: [], particles: [],
  end: 1, endsTotal: MATCH.ends, hammer: 0, turn: 0, thrown: [0, 0],
  endScores: [], totals: [0, 0],
  phase: 'menu', // menu | aim | sliding | ai-wait | end-end | match-end | drill-result
  mode: 'match', // match | drills
  arenaIndex: 0, difficulty: 1, // Pro by default
  calledShot: 'draw', calledBefore: null,
  stats: freshStats(), shotChart: [],
  drillIndex: 0, drillBest: DRILLS.map(() => 0), drillTarget: null,
  drillBefore: null, savedMatch: null,
  aimAngle: 0, curl: 1, charge: 0, charging: false,
  mouse: { x: HOUSE.x, y: SHEET.centerY }, mouseTime: 0, mouseSpeed: 0,
  spaceHeld: false, sweeping: false, sweepIntensity: 0, speedMs: 0,
  activeStone: null, readyStone: null,
  aiShot: null, aiTimer: 0, banner: null, bannerTimer: 0,
  verdict: null, verdictTimer: 0,
  measure: null, countingIds: null, message: '', time: 0,
  ticker: '', muted: false, showHelp: false, snapshot: null, shotMode: 0,
};

function say(text) { pushCommentary(state, text); }

// ---- menu / match setup -------------------------------------------------------
function showMenu() {
  state.phase = 'menu';
  state.mode = 'match';
  state.banner = null;
  state.verdict = null;
  state.sweeping = false;
  state.activeStone = null;
  state.readyStone = null;
  state.drillTarget = null;
  // A posed house behind the menu card, so the venue is on show immediately.
  state.stones = [];
  state.trail = [];
  const pose = [
    [0, HOUSE.x - 14, HOUSE.y + 10], [1, HOUSE.x + 44, HOUSE.y - 38],
    [0, HOUSE.x - 72, HOUSE.y - 52], [1, HOUSE.x + 8, HOUSE.y + 82],
    [0, SHEET.teeX - HOUSE.r12 - 74, HOUSE.y - 26],
  ];
  for (const [team, x, y] of pose) {
    const s = makeStone(team, x, y);
    s.delivered = true;
    state.stones.push(s);
  }
  state.message = '';
}

function newMatch() {
  resetStoneIds();
  state.mode = 'match';
  state.drillTarget = null;
  state.end = 1;
  state.hammer = Math.random() < 0.5 ? 0 : 1;
  state.totals = [0, 0];
  state.endScores = Array.from({ length: state.endsTotal }, () => [null, null]);
  state.stats = freshStats();
  state.shotChart = [];
  state.verdict = null;
  say(`Match on at ${ARENAS[state.arenaIndex].name}: ${state.endsTotal} ends, `
    + `Teal's ${DIFFICULTIES[state.difficulty].name} skip, ${TEAMS[state.hammer].name} holds the hammer.`);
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
    title: `End ${state.end} of ${state.endsTotal}`,
    sub: `${TEAMS[state.hammer].name} has the hammer (last stone)`,
  };
  state.bannerTimer = 2.2;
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

// ---- drills -------------------------------------------------------------------
function enterDrills() {
  if (state.mode !== 'drills') {
    state.savedMatch = {
      stones: state.stones, thrown: state.thrown, end: state.end,
      hammer: state.hammer, turn: state.turn, totals: state.totals,
      endScores: state.endScores, phase: state.phase,
    };
  }
  state.mode = 'drills';
  state.banner = null;
  state.verdict = null;
  say('Practice ice: six drills, ten points each. N for the next drill, P to leave.');
  setupDrill(state.drillIndex);
}

function exitDrills() {
  state.mode = 'match';
  state.drillTarget = null;
  const saved = state.savedMatch;
  state.savedMatch = null;
  if (saved && saved.phase !== 'menu') {
    Object.assign(state, saved);
    state.activeStone = null;
    state.sweeping = false;
    if (state.phase === 'sliding' || state.phase === 'ai-wait') state.phase = 'aim';
    if (state.phase === 'aim') {
      state.turn = 0;
      state.readyStone = makeStone(0, SHEET.hackX, SHEET.centerY);
    }
    say('Back to the match.');
  } else {
    showMenu();
  }
}

function setupDrill(index) {
  const drill = DRILLS[index];
  state.drillIndex = index;
  state.drillTarget = drill.target;
  state.stones = [];
  state.trail = [];
  state.particles = [];
  state.thrown = [0, 0];
  state.turn = 0;
  state.countingIds = null;
  state.measure = null;
  state.verdict = null;
  for (const [team, x, y] of drill.setup) {
    const s = makeStone(team, x, y);
    s.delivered = true;
    state.stones.push(s);
  }
  state.snapshot = snapshotStones(state.stones);
  state.readyStone = makeStone(0, SHEET.hackX, SHEET.centerY);
  state.phase = 'aim';
  state.message = `${drill.name} — best ${state.drillBest[index]}/10`;
}

function settleDrill(delivered) {
  const drill = DRILLS[state.drillIndex];
  const score = drill.score(state, delivered, drill, state.drillBefore || []);
  const isBest = score > state.drillBest[state.drillIndex];
  if (isBest) state.drillBest[state.drillIndex] = score;
  state.verdict = {
    made: score >= 4,
    headline: `Drill ${state.drillIndex + 1} ${drill.name}: ${score}/10`
      + `${isBest ? ' — new best!' : ''} · N next · P exit`,
  };
  state.verdictTimer = Infinity;
  say(`${drill.name}: ${score}/10. ${drillVerdict(score)}`);
  state.phase = 'drill-result';
  state.message = 'N / click for the next drill';
}

// ---- delivery -------------------------------------------------------------------
function deliver(team, angle, speed, spin) {
  const stone = state.readyStone && state.readyStone.team === team
    ? state.readyStone : makeStone(team, SHEET.hackX, SHEET.centerY);
  stone.x = SHEET.hackX; stone.y = SHEET.centerY;
  stone.isActive = true;
  state.stones.push(stone);
  state.activeStone = stone;
  state.readyStone = null;
  state.thrown[team]++;
  if (team === 0 && state.mode === 'match') {
    state.calledBefore = snapshotOpponents(state, 0);
  }
  if (state.mode === 'drills') state.drillBefore = snapshotOpponents(state, 0);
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
  const called = CALLED_SHOTS.find((s) => s.id === state.calledShot);
  state.message = state.mode === 'drills'
    ? `Coral throws ${weightName}`
    : `Coral calls ${called.name}, throws ${weightName}`;
  if (state.mode !== 'drills') say(`Coral calls the ${called.name.toLowerCase()}…`);
  deliver(0, state.aimAngle, speed, state.curl);
  state.charge = 0;
}

function settleShot() {
  const delivered = state.activeStone;
  const hogged = applyHogRule(delivered);
  if (hogged) {
    state.message = 'Hogged! Stone never crossed the far hog line — removed.';
    say('Hogged! That one never crossed the far hog line.');
  }

  if (state.mode === 'match') {
    // Free-guard-zone protection early in the end.
    const thrownTotal = state.thrown[0] + state.thrown[1];
    if (thrownTotal <= MATCH.freeGuardStones + 1 && state.snapshot && delivered) {
      const violated = state.stones.some((s) => s.team !== delivered.team
        && s.removed && state.snapshot.some((p) => p.id === s.id && !p.removed
          && inFreeGuardZone({ ...s, x: p.x, y: p.y, removed: false })));
      if (violated) {
        restoreStones(state.stones, state.snapshot);
        delivered.removed = true;
        state.message = 'Free-guard zone! Guard restored, thrower removed.';
        say('Free-guard zone violation — guard restored, thrower pulled.');
      }
    }
  }
  if (delivered) delivered.isActive = false;
  setSlideSound(0);
  setSweepSound(false);
  recordShotChart(state, delivered);

  if (state.mode === 'drills') {
    settleDrill(delivered);
    return;
  }
  if (delivered && delivered.team === 0) {
    const verdict = judgeCalledShot(state, delivered, state.calledBefore || []);
    state.verdict = verdict;
    state.verdictTimer = 4.2;
    say(verdict.commentary);
  } else if (delivered && state.aiShot) {
    say(`${state.aiShot.label} — ${describeHouse(state).toLowerCase()}.`);
  }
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
      label: `${cmOf(decider.d)} cm to button`,
    };
  }
  if (result.team >= 0) {
    state.hammer = 1 - result.team;
    playScore(result.team);
    say(`${TEAMS[result.team].name} scores ${result.points} in end ${state.end}. `
      + `Coral ${state.totals[0]} — ${state.totals[1]} Teal.`);
  } else {
    say(`Blank end ${state.end}; ${TEAMS[state.hammer].name} keeps the hammer.`);
  }
  if (state.end >= state.endsTotal) {
    state.phase = 'match-end';
    const winner = state.totals[0] === state.totals[1] ? -1
      : (state.totals[0] > state.totals[1] ? 0 : 1);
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
          sub: `End ${state.end} of ${state.endsTotal} · Coral ${state.totals[0]} — ${state.totals[1]} Teal · hammer to ${TEAMS[state.hammer].name}`,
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
  } else if (state.phase === 'drill-result') {
    setupDrill((state.drillIndex + 1) % DRILLS.length);
  }
}

// ---- menu / option actions ------------------------------------------------------
function action(name) {
  if (name === 'arena') {
    state.arenaIndex = (state.arenaIndex + 1) % ARENAS.length;
    say(`Venue change: ${ARENAS[state.arenaIndex].name} — ${ARENAS[state.arenaIndex].tag}.`);
    if (state.phase !== 'menu') state.message = `Arena: ${ARENAS[state.arenaIndex].name}`;
  } else if (name === 'ends') {
    if (state.phase === 'menu' || state.phase === 'match-end') {
      state.endsTotal = state.endsTotal === 4 ? 8 : 4;
      say(`Match length set to ${state.endsTotal} ends.`);
    } else {
      state.message = 'Match length (E) is set on the menu (Esc)';
    }
  } else if (name === 'difficulty') {
    state.difficulty = (state.difficulty + 1) % DIFFICULTIES.length;
    say(`Teal's skip is now ${DIFFICULTIES[state.difficulty].name} level.`);
    if (state.phase !== 'menu') {
      state.message = `AI level: ${DIFFICULTIES[state.difficulty].name}`;
    }
  } else if (name === 'drills') {
    if (state.mode === 'drills') exitDrills();
    else enterDrills();
  } else if (name === 'next-drill') {
    if (state.mode === 'drills') setupDrill((state.drillIndex + 1) % DRILLS.length);
  } else if (name === 'menu') {
    if (state.mode === 'drills') exitDrills();
    else showMenu();
  } else if (name === 'start') {
    if (state.phase === 'menu') newMatch();
  } else if (name.startsWith('call-')) {
    const id = name.slice(5);
    if (state.mode === 'match' && (state.phase === 'aim' || state.phase === 'menu')) {
      state.calledShot = id;
      const shot = CALLED_SHOTS.find((s) => s.id === id);
      state.message = `Called: ${shot.name} — ${shot.hint}`;
    }
  }
}

function restart() {
  if (state.mode === 'drills') setupDrill(state.drillIndex);
  else if (state.phase !== 'menu') newMatch();
}

// ---- update / render --------------------------------------------------------------
function update(dt) {
  state.time += dt;
  if (state.banner && state.bannerTimer !== Infinity) {
    state.bannerTimer -= dt;
    if (state.bannerTimer <= 0) state.banner = null;
  }
  if (state.verdict && state.verdictTimer !== Infinity) {
    state.verdictTimer -= dt;
    if (state.verdictTimer <= 0) state.verdict = null;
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
    const speedPx = active ? Math.hypot(active.vx, active.vy) : 0;
    state.speedMs = speedPx / 110; // broadcast scale: draw weight ≈ 3 m/s
    const targetIntensity = state.sweeping && speedPx > 20
      ? clamp(0.72 + Math.sin(state.time * 17) * 0.18
        + (state.mouseSpeed > 620 ? 0.12 : 0), 0, 1)
      : 0;
    state.sweepIntensity += (targetIntensity - state.sweepIntensity) * Math.min(1, dt * 10);
    setSlideSound(speedPx);
    setSweepSound(state.sweeping && speedPx > 20);
    if (!anyMoving(state.stones)) settleShot();
  } else {
    state.speedMs = 0;
    state.sweepIntensity = Math.max(0, state.sweepIntensity - dt * 3);
    stepPhysics(state.stones, dt, false, state.trail, state.particles);
  }
}

function drawHelp() {
  ctx.fillStyle = 'rgba(7,26,39,0.96)';
  ctx.fillRect(250, 104, 780, 512);
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3;
  ctx.strokeRect(250, 104, 780, 512);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f4f9fb';
  ctx.font = '800 30px Georgia, serif';
  ctx.fillText('How to curl at the harbor', 292, 152);
  ctx.font = '600 17.5px system-ui, sans-serif';
  const lines = [
    'You are Coral. 4 or 8 ends (E on the menu), eight stones each,',
    'alternate throws. The hammer team throws last — guard it well.',
    '',
    'Call your shot first: 1 Draw · 2 Guard · 3 Take-out · 4 Freeze.',
    'Aim with the mouse (skip\'s broom + dotted curl preview).',
    'A / D picks in-turn or out-turn: the stone bends that way,',
    'more as it slows. Hold mouse / Enter to charge weight, release',
    'to deliver. Your two sweepers run with the stone — hold SPACE',
    'or waggle the mouse to sweep: farther, straighter, shining trail.',
    '',
    'Only the closest team scores. Stones short of the far hog line',
    'are hogged; early guards sit safe in the free-guard zone.',
    '',
    'T arena (Harbor / Aurora / Glasshouse / Granite) · Shift+D AI',
    'level (Club / Pro / Champion) · P practice drills (6 of them)',
    'N next drill · Esc menu · R restart · M mute · H close help',
  ];
  lines.forEach((text, i) => ctx.fillText(text, 292, 192 + i * 26));
}

function render() {
  drawSheet(ctx, state);
  if (state.phase === 'aim' || state.phase === 'ai-wait') drawAim(ctx, state);
  drawStones(ctx, state);
  if (state.readyStone && (state.phase === 'aim' || state.phase === 'ai-wait')) {
    drawStone(ctx, state.readyStone, state);
  }
  drawMeasure(ctx, state);
  drawPeople(ctx, state);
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
  attachInput(canvas, state, { startCharge, releaseCharge, advance, restart, action });
  say('Welcome to Button & Broom — call your shot, sweep it home. '
    + 'T changes arena, P opens practice drills, Shift+D sets the AI level.');
  showMenu();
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
