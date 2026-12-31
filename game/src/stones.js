// stones.js — the stones themselves: creation, house membership, end scoring
// (only the closest team's stones count) and the free-guard-zone test.

import { HOUSE, SHEET, STONE_R, dist } from './config.js';

let nextStoneId = 1;
const teamCounts = [0, 0];

export function makeStone(team, x, y) {
  teamCounts[team]++;
  return {
    id: nextStoneId++, team, x, y,
    // Stone number within the team's set of eight, painted on the handle.
    num: ((teamCounts[team] - 1) % 8) + 1,
    vx: 0, vy: 0, spin: 0, angle: Math.random() * Math.PI * 2,
    moving: false, removed: false, touched: false, delivered: false,
    sweepGlow: 0,
  };
}

export function resetStoneIds() { nextStoneId = 1; teamCounts[0] = 0; teamCounts[1] = 0; }

export function speedOf(stone) { return Math.hypot(stone.vx, stone.vy); }

export function distToButton(stone) { return dist(stone.x, stone.y, HOUSE.x, HOUSE.y); }

// A stone counts if any part of it touches the 12-foot ring.
export function inHouse(stone) {
  return !stone.removed && distToButton(stone) - STONE_R <= HOUSE.r12;
}

// Free-guard zone: between the far hog line and the house, not in the house.
export function inFreeGuardZone(stone) {
  return !stone.removed && stone.x > SHEET.farHogX && !inHouse(stone)
    && Math.abs(stone.y - SHEET.centerY) < (SHEET.bottom - SHEET.top) / 2;
}

export function liveStones(stones) { return stones.filter((s) => !s.removed); }

// Score an end: rank house stones by distance to the button; the team owning the
// closest stone scores one per stone closer than the opponent's best.
export function scoreEnd(stones) {
  const ranked = liveStones(stones)
    .filter(inHouse)
    .map((s) => ({ stone: s, d: distToButton(s) }))
    .sort((a, b) => a.d - b.d);
  if (ranked.length === 0) return { team: -1, points: 0, ranked, counting: [] };
  const team = ranked[0].stone.team;
  const counting = [];
  for (const entry of ranked) {
    if (entry.stone.team !== team) break;
    counting.push(entry);
  }
  return { team, points: counting.length, ranked, counting };
}

// Who is sitting shot stone right now (for HUD/AI), or -1 for an empty house.
export function shotStoneTeam(stones) {
  const { ranked } = scoreEnd(stones);
  return ranked.length ? ranked[0].stone.team : -1;
}

export function snapshotStones(stones) {
  return stones.map((s) => ({ id: s.id, x: s.x, y: s.y, removed: s.removed }));
}

export function restoreStones(stones, snap) {
  for (const s of stones) {
    const saved = snap.find((p) => p.id === s.id);
    if (saved) { s.x = saved.x; s.y = saved.y; s.removed = saved.removed; }
    s.vx = 0; s.vy = 0; s.moving = false;
  }
}
