// ai.js — Teal's skip brain: reads the house, picks draw / take-out / guard,
// solves weight from ice friction, compensates the aim line for curl, and
// misses like a club curler (sometimes), not a robot.

import { HOUSE, ICE, SHEET, clamp } from './config.js';
import { distToButton, inHouse, liveStones, scoreEnd } from './stones.js';

function gauss() {
  return (Math.random() + Math.random() + Math.random() - 1.5) / 1.5; // ~N(0, 0.4)
}

// Speed that stops a stone after travelling `distance` on this ice.
export function drawSpeed(distance) {
  return Math.sqrt(2 * ICE.friction * Math.max(distance, 1));
}

// Estimated sideways drift from curl over a full draw, for aim compensation.
function curlDrift(distance) {
  return clamp(distance * 0.058, 16, 58);
}

// Decide Teal's shot. Returns { angle, speed, spin, kind, label, targetX, targetY }.
export function chooseAiShot(state) {
  const me = 1;
  const stones = liveStones(state.stones);
  const { ranked } = scoreEnd(state.stones);
  const shot = ranked[0];
  const thrown = state.thrown[0] + state.thrown[1];
  const hack = { x: SHEET.hackX, y: SHEET.centerY };

  let kind = 'draw';
  let target = { x: HOUSE.x - 6, y: HOUSE.y + gauss() * 26 };
  let speedBoost = 1.0;
  let label = 'Teal draws to the button';

  if (shot && shot.stone.team !== me && thrown >= 4) {
    // Opponent sits shot: take it out if the stone is reachable, else draw around.
    const s = shot.stone;
    const blocked = stones.some((o) => o !== s && o.x < s.x - 30
      && Math.abs(o.y - s.y) < 34 && o.x > SHEET.farHogX);
    if (!blocked && Math.random() < 0.82) {
      kind = 'takeout';
      target = { x: s.x, y: s.y };
      speedBoost = 1.5;
      label = 'Teal calls the take-out!';
    } else {
      target = { x: HOUSE.x + 14, y: HOUSE.y + (s.y < HOUSE.y ? 58 : -58) };
      label = 'Teal draws around the guard';
    }
  } else if (shot && shot.stone.team === me && state.thrown[me] < 7 && Math.random() < 0.7) {
    // Sitting shot: throw a guard in front of the house to protect it.
    kind = 'guard';
    target = { x: SHEET.teeX - HOUSE.r12 - 66, y: HOUSE.y + gauss() * 44 };
    label = 'Teal guards the house';
  } else if (ranked.length === 0 && thrown < 4) {
    kind = Math.random() < 0.45 ? 'guard' : 'draw';
    if (kind === 'guard') {
      target = { x: SHEET.teeX - HOUSE.r12 - 58, y: HOUSE.y + gauss() * 60 };
      label = 'Teal opens with a guard';
    }
  }

  const distance = Math.hypot(target.x - hack.x, target.y - hack.y);
  // Curl toward the centre line so the stone bends into the house.
  const spin = target.y >= SHEET.centerY ? -1 : 1;
  const drift = curlDrift(distance) * (kind === 'takeout' ? 0.45 : 1);
  const aimY = target.y - spin * drift;
  const angle = Math.atan2(aimY - hack.y, target.x - hack.x) + gauss() * 0.011;
  const speed = drawSpeed(distance) * speedBoost * (1 + gauss() * 0.045);
  return { angle, speed, spin, kind, label, targetX: target.x, targetY: target.y };
}

// Should Teal's sweepers jump on it? Sweep a draw that is dying short, never a
// take-out (it only straightens it off line), ease off when it is heavy.
export function aiWantsSweep(state, stone) {
  if (!stone || !state.aiShot) return false;
  if (state.aiShot.kind === 'takeout') return false;
  const remaining = Math.hypot(state.aiShot.targetX - stone.x, state.aiShot.targetY - stone.y);
  const stoppingDistance = (stone.vx * stone.vx + stone.vy * stone.vy) / (2 * ICE.friction);
  return stoppingDistance < remaining - 26 && stone.x > SHEET.nearHogX;
}

export function describeHouse(state) {
  const inPlay = liveStones(state.stones).filter(inHouse)
    .sort((a, b) => distToButton(a) - distToButton(b));
  if (!inPlay.length) return 'House is empty';
  const top = inPlay[0];
  return `${top.team === 0 ? 'Coral' : 'Teal'} sits shot, ${Math.round(distToButton(top))}px from the button`;
}
