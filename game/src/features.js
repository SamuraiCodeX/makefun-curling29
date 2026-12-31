// features.js — the v2 depth layer: called-shot judging, match statistics, the
// shot chart record, the commentary ticker feed, and the six practice drills
// (target zones, setups and scoring). Pure logic: main.js owns the flow.

import { HOUSE, SHEET, STONE_R, clamp, cmOf, dist } from './config.js';
import { distToButton, inFreeGuardZone, inHouse, liveStones } from './stones.js';

// ---- statistics -------------------------------------------------------------
export function freshStats() {
  return {
    calledAttempts: 0, calledMade: 0,
    byKind: { draw: [0, 0], guard: [0, 0], takeout: [0, 0], freeze: [0, 0] },
    takeoutsMade: 0, bestDrawPx: null,
  };
}

// ---- commentary ticker --------------------------------------------------------
// A rolling feed of one-liners; render-hud scrolls it along the bottom strip.
export function pushCommentary(state, text) {
  state.ticker = `${state.ticker ? `${state.ticker}   •   ` : ''}${text}`;
  if (state.ticker.length > 900) state.ticker = state.ticker.slice(-900);
}

const MADE_LINES = {
  draw: 'Called it, made it — the draw sits pretty.',
  guard: 'Guard up, port closed. Textbook.',
  takeout: 'Granite thunder! The called take-out lands.',
  freeze: 'Frozen solid — barely a whisper between them.',
};
const MISSED_LINES = {
  draw: 'The called draw sails on — the skip shakes her head.',
  guard: 'That guard wandered off its post.',
  takeout: 'The take-out whiffs — Teal breathes again.',
  freeze: 'No freeze there; too much daylight between the stones.',
};

// ---- called shots -------------------------------------------------------------
// Snapshot of every opponent stone before delivery, so take-outs/freezes can be
// judged against where things stood when the shot was called.
export function snapshotOpponents(state, team) {
  return liveStones(state.stones)
    .filter((s) => s.team !== team)
    .map((s) => ({ id: s.id, x: s.x, y: s.y, inHouse: inHouse(s) }));
}

// Judge the player's declared shot once everything has settled. Returns
// { made, headline } and updates the running statistics.
export function judgeCalledShot(state, delivered, before) {
  const kind = state.calledShot;
  const stats = state.stats;
  stats.calledAttempts++;
  stats.byKind[kind][1]++;

  let made = false;
  let detail = '';
  if (kind === 'draw') {
    made = !delivered.removed && inHouse(delivered);
    detail = made ? `${cmOf(distToButton(delivered))} cm from the button` : 'never reached the house';
    if (made && (stats.bestDrawPx === null || distToButton(delivered) < stats.bestDrawPx)) {
      stats.bestDrawPx = Math.round(distToButton(delivered));
    }
  } else if (kind === 'guard') {
    made = !delivered.removed && inFreeGuardZone(delivered)
      && Math.abs(delivered.y - SHEET.centerY) < 190;
    detail = made ? 'sitting in the free-guard zone' : 'not guarding anything';
  } else if (kind === 'takeout') {
    const cleared = before.filter((p) => {
      const now = state.stones.find((s) => s.id === p.id);
      return now && (now.removed || (p.inHouse && !inHouse(now))
        || dist(now.x, now.y, p.x, p.y) > 64);
    });
    made = cleared.length > 0;
    if (made) stats.takeoutsMade += cleared.length;
    detail = made ? `${cleared.length} Teal stone${cleared.length > 1 ? 's' : ''} cleared` : 'Teal still sitting there';
  } else if (kind === 'freeze') {
    const nearest = liveStones(state.stones)
      .filter((s) => s.team !== delivered.team)
      .reduce((best, s) => Math.min(best, dist(delivered.x, delivered.y, s.x, s.y)), Infinity);
    made = !delivered.removed && nearest <= STONE_R * 2 + 24;
    detail = made ? 'parked right against Teal' : 'stopped short of the freeze';
  }

  if (made) { stats.calledMade++; stats.byKind[kind][0]++; }
  const name = kind === 'takeout' ? 'Take-out' : kind[0].toUpperCase() + kind.slice(1);
  return {
    made,
    headline: `${made ? '✓' : '✗'} Called ${name}: ${detail}`,
    commentary: made ? MADE_LINES[kind] : MISSED_LINES[kind],
  };
}

// Record where a delivered stone finally stopped, for the shot-chart inset.
export function recordShotChart(state, stone) {
  if (!stone) return;
  state.shotChart.push({
    x: stone.x, y: stone.y, team: stone.team,
    end: state.end, removed: stone.removed,
  });
  if (state.shotChart.length > 64) state.shotChart.shift();
}

// ---- practice drills ------------------------------------------------------------
// Six drills, each with a posed setup, a glowing target zone and 0-10 scoring.
// `setup` lists [team, x, y] stones; `target` is drawn by render-sheet.
export const DRILLS = [
  {
    id: 'draw-button', name: 'Draw to the Button',
    brief: 'Empty house. Draw weight, dead centre.',
    setup: [],
    target: { x: HOUSE.x, y: HOUSE.y, r: HOUSE.r4, label: 'BUTTON' },
    score(state, stone) {
      if (stone.removed || !inHouse(stone)) return 0;
      return clamp(Math.round(10 - distToButton(stone) / 16), 1, 10);
    },
  },
  {
    id: 'guard-port', name: 'Guard the Port',
    brief: 'You sit shot. Close the port with a centre guard.',
    setup: [[0, HOUSE.x - 10, HOUSE.y + 6]],
    target: { x: SHEET.teeX - HOUSE.r12 - 72, y: HOUSE.y, r: 52, label: 'GUARD ZONE' },
    score(state, stone, drill) {
      if (stone.removed) return 0;
      const d = dist(stone.x, stone.y, drill.target.x, drill.target.y);
      return d <= drill.target.r ? clamp(Math.round(10 - d / 7), 4, 10)
        : (inFreeGuardZone(stone) ? 2 : 0);
    },
  },
  {
    id: 'takeout', name: 'Clean Take-out',
    brief: 'Teal sits on the button. Remove it, stay in play if you can.',
    setup: [[1, HOUSE.x - 6, HOUSE.y - 4]],
    target: { x: HOUSE.x - 6, y: HOUSE.y - 4, r: 40, label: 'HIT IT' },
    score(state, stone, drill, before) {
      const cleared = countCleared(state, before);
      if (!cleared) return 0;
      return !stone.removed && inHouse(stone) ? 10 : 7;
    },
  },
  {
    id: 'freeze', name: 'Freeze to Shot',
    brief: 'Teal is shot. Freeze right onto it without moving it.',
    setup: [[1, HOUSE.x + 18, HOUSE.y + 22]],
    target: { x: HOUSE.x + 18, y: HOUSE.y + 22, r: 46, label: 'FREEZE' },
    score(state, stone, drill, before) {
      const teal = liveStones(state.stones).find((s) => s.team === 1);
      if (!teal || stone.removed) return 0;
      const gap = dist(stone.x, stone.y, teal.x, teal.y) - STONE_R * 2;
      const moved = before.length
        ? dist(teal.x, teal.y, before[0].x, before[0].y) : 0;
      if (gap > 70) return 0;
      return clamp(Math.round(10 - gap / 8 - moved / 14), 1, 10);
    },
  },
  {
    id: 'hit-roll', name: 'Hit and Roll',
    brief: 'Strike Teal, then roll your shooter into the four-foot.',
    setup: [[1, HOUSE.x - 64, HOUSE.y - 58]],
    target: { x: HOUSE.x, y: HOUSE.y, r: HOUSE.r4, label: 'ROLL HERE' },
    score(state, stone, drill, before) {
      const cleared = countCleared(state, before);
      if (!cleared) return 0;
      if (stone.removed) return 4;
      return clamp(Math.round(10 - distToButton(stone) / 20), 5, 10);
    },
  },
  {
    id: 'double', name: 'Double Take-out',
    brief: 'Two Teal stones, one brave delivery. Clear them both.',
    setup: [[1, HOUSE.x - 34, HOUSE.y - 26], [1, HOUSE.x + 26, HOUSE.y + 30]],
    target: { x: HOUSE.x - 4, y: HOUSE.y + 2, r: 78, label: 'BOTH OF THEM' },
    score(state, stone, drill, before) {
      const cleared = countCleared(state, before);
      if (cleared >= 2) return 10;
      if (cleared === 1) return 5;
      return 0;
    },
  },
];

function countCleared(state, before) {
  return before.filter((p) => {
    const now = state.stones.find((s) => s.id === p.id);
    return now && (now.removed || (p.inHouse && !inHouse(now))
      || dist(now.x, now.y, p.x, p.y) > 56);
  }).length;
}

export function drillVerdict(score) {
  if (score >= 10) return 'Perfect — the rink applauds.';
  if (score >= 7) return 'Strong shot, skip would take it.';
  if (score >= 4) return 'Serviceable. Again, with feeling.';
  if (score >= 1) return 'It counts, barely. Reset and breathe.';
  return 'A miss. The ice is patient; go again.';
}
