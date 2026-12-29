// physics.js — sliding stones on pebbled ice: friction, curl that bites harder as
// the stone slows, elastic stone-on-stone collisions (take-outs and draws both
// live here), side boards, hog-line and out-of-play removal, brush trails.

import { ICE, SHEET, STONE_R, clamp } from './config.js';
import { liveStones, speedOf } from './stones.js';

// Launch a delivered stone from the hack. spin: +1 curls right (in-turn for a
// right-hander sliding right), -1 curls left.
export function launchStone(stone, angle, speed, spin) {
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = spin;
  stone.moving = true;
  stone.delivered = true;
  stone.touched = false;
}

// One physics step. `sweeping` is true while the delivered stone's team sweeps.
// Returns collision events [{x, y, strength}] for sound/particles.
export function stepPhysics(stones, dt, sweeping, trail, particles) {
  const events = [];
  const live = liveStones(stones);

  for (const s of live) {
    const speed = speedOf(s);
    if (speed <= 0) { s.moving = false; continue; }
    s.moving = true;
    const ux = s.vx / speed, uy = s.vy / speed;

    // Curl: lateral acceleration, weak at speed, biting as the stone slows.
    const slowness = clamp(1 - speed / 620, 0.12, 1);
    let curl = s.spin * ICE.curlAccel * slowness;
    if (sweeping && s.delivered && s.isActive) curl *= ICE.sweptCurlFactor;
    s.vx += -uy * curl * dt;
    s.vy += ux * curl * dt;

    // Friction along the direction of travel; sweeping polishes the path.
    const friction = (sweeping && s.delivered && s.isActive) ? ICE.sweptFriction : ICE.friction;
    const newSpeed = Math.max(0, speedOf(s) - friction * dt);
    if (newSpeed < ICE.stopSpeed && speed < 26) {
      s.vx = 0; s.vy = 0; s.moving = false;
    } else {
      const k = newSpeed / speedOf(s);
      s.vx *= k; s.vy *= k;
    }

    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.angle += s.spin * dt * clamp(speed / 300, 0.2, 1.4);
    s.sweepGlow = Math.max(0, s.sweepGlow - dt * 2.2);

    // Side boards: soft bounce, stone usually dies there and is out of play.
    if (s.y < SHEET.top + STONE_R) { s.y = SHEET.top + STONE_R; s.vy = Math.abs(s.vy) * ICE.boardBounce; s.vx *= 0.55; }
    if (s.y > SHEET.bottom - STONE_R) { s.y = SHEET.bottom - STONE_R; s.vy = -Math.abs(s.vy) * ICE.boardBounce; s.vx *= 0.55; }
    // Fully past the back line, or knocked back off the delivery end: out.
    if (s.x - STONE_R > SHEET.backX || s.x + STONE_R < SHEET.left + 6) removeStone(s, particles);
  }

  // Stone-on-stone: equal masses, elastic exchange along the line of centres.
  for (let i = 0; i < live.length; i++) {
    for (let j = i + 1; j < live.length; j++) {
      const a = live[i], b = live[j];
      if (a.removed || b.removed) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d === 0 || d >= STONE_R * 2) continue;
      const nx = dx / d, ny = dy / d;
      const overlap = STONE_R * 2 - d;
      a.x -= nx * overlap / 2; a.y -= ny * overlap / 2;
      b.x += nx * overlap / 2; b.y += ny * overlap / 2;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel <= 0) continue;
      const impulse = rel * ICE.restitution;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      a.touched = true; b.touched = true;
      // A struck stone picks up a whisper of the striker's turn.
      b.spin = clamp(b.spin + a.spin * 0.25, -1, 1);
      events.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, strength: clamp(rel / 320, 0.15, 1) });
      spawnChips(particles, (a.x + b.x) / 2, (a.y + b.y) / 2, 7);
    }
  }

  // Brush trail: while sweeping, stamp polished streaks just ahead of the stone.
  const active = live.find((s) => s.isActive && s.moving);
  if (active && sweeping) {
    active.sweepGlow = 1;
    const speed = speedOf(active) || 1;
    const ux = active.vx / speed, uy = active.vy / speed;
    trail.push({
      x: active.x + ux * (STONE_R + 16), y: active.y + uy * (STONE_R + 16),
      angle: Math.atan2(uy, ux), alpha: 0.95, team: active.team, wobble: Math.random() * Math.PI * 2,
    });
    if (trail.length > 260) trail.splice(0, trail.length - 260);
    spawnChips(particles, active.x + ux * 26, active.y + uy * 26, 2);
  }
  for (const mark of trail) mark.alpha -= dt * 0.16;
  while (trail.length && trail[0].alpha <= 0) trail.shift();

  stepParticles(particles, dt);
  return events;
}

export function removeStone(stone, particles) {
  if (stone.removed) return;
  stone.removed = true;
  stone.vx = 0; stone.vy = 0; stone.moving = false;
  spawnChips(particles, stone.x, stone.y, 10);
}

// Hog-line rule, applied once everything stops: the delivered stone is removed if
// it never crossed the far hog line and touched nothing on the way.
export function applyHogRule(delivered) {
  if (!delivered || delivered.removed) return false;
  if (!delivered.touched && delivered.x + STONE_R < SHEET.farHogX) {
    delivered.removed = true;
    return true;
  }
  return false;
}

export function anyMoving(stones) {
  return liveStones(stones).some((s) => speedOf(s) > 0.5);
}

export function spawnChips(particles, x, y, count) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 24 + Math.random() * 90;
    particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 18,
      life: 0.45 + Math.random() * 0.4, size: 1.4 + Math.random() * 2.6,
    });
  }
  if (particles.length > 320) particles.splice(0, particles.length - 320);
}

function stepParticles(particles, dt) {
  for (const p of particles) {
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vy += 130 * dt; p.life -= dt;
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    if (particles[i].life <= 0) particles.splice(i, 1);
  }
}
