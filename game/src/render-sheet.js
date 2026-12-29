// render-sheet.js — drawing the rink from above: pebbled harbor ice, painted
// house rings and lines, side boards, brush trails, granite stones with team
// handles, the aim line with its curl preview, sweepers' brooms and snow chips.

import { HOUSE, SHEET, STONE_R, TEAMS, VIEW, clamp } from './config.js';
import { liveStones } from './stones.js';

// Deterministic pebble/scratch texture so the ice looks the same every load.
const pebbles = [];
const scratches = [];
{
  let seed = 20261229;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let i = 0; i < 1500; i++) {
    pebbles.push({
      x: SHEET.left + rnd() * (SHEET.right - SHEET.left),
      y: SHEET.top + rnd() * (SHEET.bottom - SHEET.top),
      r: 0.8 + rnd() * 1.9, a: 0.05 + rnd() * 0.13,
    });
  }
  for (let i = 0; i < 90; i++) {
    const x = SHEET.left + rnd() * (SHEET.right - SHEET.left);
    const y = SHEET.top + rnd() * (SHEET.bottom - SHEET.top);
    scratches.push({ x, y, len: 18 + rnd() * 70, ang: (rnd() - 0.5) * 0.5, a: 0.04 + rnd() * 0.07 });
  }
}

export function drawSheet(ctx, state) {
  // Harbor-night backdrop around the sheet.
  const bg = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  bg.addColorStop(0, '#0d2233'); bg.addColorStop(1, '#081826');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Ice slab with a soft sheen running down its length.
  const ice = ctx.createLinearGradient(SHEET.left, SHEET.top, SHEET.right, SHEET.bottom);
  ice.addColorStop(0, '#dceef5'); ice.addColorStop(0.55, '#cfe6f0'); ice.addColorStop(1, '#e6f3f8');
  roundRect(ctx, SHEET.left - 14, SHEET.top - 14, SHEET.right - SHEET.left + 28, SHEET.bottom - SHEET.top + 28, 18);
  ctx.fillStyle = '#274b5e'; ctx.fill();
  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 10);
  ctx.fillStyle = ice; ctx.fill();
  ctx.save();
  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 10);
  ctx.clip();

  for (const p of pebbles) {
    ctx.fillStyle = `rgba(255,255,255,${p.a})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.lineWidth = 1;
  for (const s of scratches) {
    ctx.strokeStyle = `rgba(120,160,180,${s.a})`;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.x + Math.cos(s.ang) * s.len, s.y + Math.sin(s.ang) * s.len);
    ctx.stroke();
  }

  drawCompassEmblem(ctx);
  drawHouse(ctx);
  drawLines(ctx);
  drawBrushTrail(ctx, state.trail);
  ctx.restore();

  drawBoards(ctx);
}

// A faint harbor compass rose frozen under the ice at centre sheet.
function drawCompassEmblem(ctx) {
  const cx = 520, cy = SHEET.centerY;
  ctx.save();
  ctx.strokeStyle = 'rgba(46,111,183,0.16)';
  ctx.fillStyle = 'rgba(46,111,183,0.10)';
  ctx.lineWidth = 2;
  for (const r of [86, 58]) {
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  }
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    const len = i % 2 === 0 ? 86 : 52;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a - 0.1) * 14, cy + Math.sin(a - 0.1) * 14);
    ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len);
    ctx.lineTo(cx + Math.cos(a + 0.1) * 14, cy + Math.sin(a + 0.1) * 14);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function drawHouse(ctx) {
  const rings = [
    { r: HOUSE.r12, fill: '#2e6fb7' },   // 12-foot
    { r: HOUSE.r8, fill: '#f4f9fb' },    // 8-foot
    { r: HOUSE.r4, fill: '#d84a3a' },    // 4-foot
    { r: HOUSE.button, fill: '#f7f3e8' },// button
  ];
  for (const ring of rings) {
    ctx.beginPath();
    ctx.arc(HOUSE.x, HOUSE.y, ring.r, 0, Math.PI * 2);
    ctx.fillStyle = ring.fill; ctx.fill();
    ctx.strokeStyle = 'rgba(20,50,70,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(HOUSE.x, HOUSE.y, 4, 0, Math.PI * 2);
  ctx.fillStyle = '#d84a3a'; ctx.fill();
}

function drawLines(ctx) {
  ctx.lineWidth = 3;
  // Centre line the length of the sheet.
  ctx.strokeStyle = 'rgba(46,111,183,0.5)';
  line(ctx, SHEET.left, SHEET.centerY, SHEET.right, SHEET.centerY);
  // Hog lines (red), tee line and back line through/behind the house.
  ctx.strokeStyle = 'rgba(216,74,58,0.85)';
  line(ctx, SHEET.nearHogX, SHEET.top, SHEET.nearHogX, SHEET.bottom);
  line(ctx, SHEET.farHogX, SHEET.top, SHEET.farHogX, SHEET.bottom);
  ctx.strokeStyle = 'rgba(46,111,183,0.75)';
  line(ctx, SHEET.teeX, SHEET.top, SHEET.teeX, SHEET.bottom);
  ctx.strokeStyle = 'rgba(30,60,80,0.7)';
  line(ctx, SHEET.backX, SHEET.top, SHEET.backX, SHEET.bottom);
  // Free-guard zone shading between far hog line and house.
  ctx.fillStyle = 'rgba(46,111,183,0.07)';
  ctx.fillRect(SHEET.farHogX, SHEET.top, SHEET.teeX - HOUSE.r12 - SHEET.farHogX, SHEET.bottom - SHEET.top);
  ctx.fillStyle = 'rgba(30,70,100,0.55)';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HOG LINE', SHEET.farHogX, SHEET.top + 18);
  ctx.fillText('FREE-GUARD ZONE', (SHEET.farHogX + SHEET.teeX - HOUSE.r12) / 2, SHEET.bottom - 12);
  ctx.fillText('TEE', SHEET.teeX, SHEET.top + 18);
  // The hack: two rubber footholds the thrower pushes from.
  ctx.fillStyle = '#22303a';
  roundRect(ctx, SHEET.hackX - 26, SHEET.centerY - 30, 34, 13, 5); ctx.fill();
  roundRect(ctx, SHEET.hackX - 26, SHEET.centerY + 17, 34, 13, 5); ctx.fill();
  ctx.fillStyle = 'rgba(30,70,100,0.55)';
  ctx.fillText('HACK', SHEET.hackX - 9, SHEET.centerY + 58);
}

function drawBoards(ctx) {
  ctx.fillStyle = '#17384c';
  roundRect(ctx, SHEET.left - 14, SHEET.top - 14, SHEET.right - SHEET.left + 28, 10, 5); ctx.fill();
  roundRect(ctx, SHEET.left - 14, SHEET.bottom + 4, SHEET.right - SHEET.left + 28, 10, 5); ctx.fill();
  // Little harbor lamps along the top board; plain studs along the bottom so
  // their glow never washes over the weight meter.
  for (let x = SHEET.left + 60; x < SHEET.right; x += 150) {
    const glow = ctx.createRadialGradient(x, SHEET.top - 9, 1, x, SHEET.top - 9, 16);
    glow.addColorStop(0, 'rgba(255,214,140,0.95)');
    glow.addColorStop(1, 'rgba(255,214,140,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, SHEET.top - 9, 16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,214,140,0.8)';
    ctx.beginPath(); ctx.arc(x, SHEET.bottom + 9, 3, 0, Math.PI * 2); ctx.fill();
  }
}

// Polished streaks the brooms leave: bright swept bands that fade back to pebble.
export function drawBrushTrail(ctx, trail) {
  for (const mark of trail) {
    ctx.save();
    ctx.translate(mark.x, mark.y);
    ctx.rotate(mark.angle);
    const wob = Math.sin(mark.wobble) * 5;
    const grad = ctx.createLinearGradient(-30, 0, 30, 0);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.5, `rgba(255,255,255,${0.42 * mark.alpha})`);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    roundRect(ctx, -30, -16 + wob, 60, 32, 16); ctx.fill();
    // Faint broom-head stripes across the polished streak.
    ctx.strokeStyle = `rgba(90,140,170,${0.16 * mark.alpha})`;
    ctx.lineWidth = 2;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 11, -14 + wob);
      ctx.lineTo(i * 11 + 7, 14 + wob);
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function drawStones(ctx, state) {
  for (const stone of liveStones(state.stones)) drawStone(ctx, stone, state);
}

export function drawStone(ctx, stone, state) {
  const team = TEAMS[stone.team];
  // Soft shadow, then the granite body with a polished running band.
  ctx.beginPath();
  ctx.ellipse(stone.x + 3, stone.y + 5, STONE_R, STONE_R * 0.92, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(20,50,70,0.28)'; ctx.fill();
  const body = ctx.createRadialGradient(stone.x - 6, stone.y - 7, 3, stone.x, stone.y, STONE_R + 2);
  body.addColorStop(0, '#8d99a3'); body.addColorStop(0.7, '#5c686f'); body.addColorStop(1, '#414c53');
  ctx.beginPath(); ctx.arc(stone.x, stone.y, STONE_R, 0, Math.PI * 2);
  ctx.fillStyle = body; ctx.fill();
  ctx.strokeStyle = 'rgba(15,30,40,0.55)'; ctx.lineWidth = 1.5; ctx.stroke();
  // Team-coloured top and handle, rotating with the stone's turn.
  ctx.beginPath(); ctx.arc(stone.x, stone.y, STONE_R * 0.68, 0, Math.PI * 2);
  ctx.fillStyle = team.color; ctx.fill();
  ctx.strokeStyle = team.dark; ctx.lineWidth = 2; ctx.stroke();
  ctx.save();
  ctx.translate(stone.x, stone.y);
  ctx.rotate(stone.angle);
  ctx.fillStyle = team.dark;
  roundRect(ctx, -STONE_R * 0.52, -3.4, STONE_R * 1.04, 6.8, 3.4); ctx.fill();
  ctx.fillStyle = team.light;
  ctx.beginPath(); ctx.arc(0, 0, 3.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (stone.sweepGlow > 0.05) {
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, STONE_R + 5 + stone.sweepGlow * 4, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255,226,150,${0.65 * stone.sweepGlow})`;
    ctx.lineWidth = 3; ctx.stroke();
  }
  if (state && state.countingIds && state.countingIds.has(stone.id)) {
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, STONE_R + 7, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,196,64,0.95)';
    ctx.lineWidth = 3; ctx.setLineDash([7, 5]); ctx.stroke(); ctx.setLineDash([]);
  }
}

// Aim line from the hack, ghost stone at the mouse, dotted preview of the curl.
export function drawAim(ctx, state) {
  const { aimAngle, curl, mouse, charge } = state;
  const hx = SHEET.hackX, hy = SHEET.centerY;
  const reach = 240 + charge * 640;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2.5; ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.lineTo(hx + Math.cos(aimAngle) * reach, hy + Math.sin(aimAngle) * reach);
  ctx.stroke();
  ctx.setLineDash([]);
  // Curl preview: dotted arc bending away from the aim line.
  ctx.fillStyle = 'rgba(255,180,84,0.95)';
  let px = hx, py = hy, vx = Math.cos(aimAngle), vy = Math.sin(aimAngle);
  for (let i = 0; i < 46; i++) {
    const t = i / 46;
    const bend = curl * 0.0038 * (0.25 + t * 1.5);
    const nvx = vx - vy * bend, nvy = vy + vx * bend;
    const m = Math.hypot(nvx, nvy); vx = nvx / m; vy = nvy / m;
    px += vx * 19; py += vy * 19;
    if (i % 2 === 0) { ctx.beginPath(); ctx.arc(px, py, 3.2, 0, Math.PI * 2); ctx.fill(); }
    if (px > SHEET.right - 10) break;
  }
  // Ghost stone where the skip's broom sits (the mouse).
  if (mouse.x > SHEET.hackX + 60) {
    ctx.beginPath();
    ctx.arc(clamp(mouse.x, SHEET.left + STONE_R, SHEET.right - STONE_R),
      clamp(mouse.y, SHEET.top + STONE_R, SHEET.bottom - STONE_R), STONE_R, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,107,87,0.28)'; ctx.fill();
    ctx.strokeStyle = 'rgba(160,40,25,0.9)'; ctx.lineWidth = 2.5;
    ctx.setLineDash([5, 5]); ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.restore();
}

// Two broom heads scrubbing just ahead of the sliding stone while sweeping.
export function drawBrooms(ctx, state) {
  const stone = state.activeStone;
  if (!stone || !state.sweeping) return;
  const speed = Math.hypot(stone.vx, stone.vy) || 1;
  const ux = stone.vx / speed, uy = stone.vy / speed;
  const scrub = Math.sin(state.time * 34) * 9;
  for (const side of [-1, 1]) {
    const bx = stone.x + ux * (STONE_R + 24) - uy * side * 15 + ux * scrub * side;
    const by = stone.y + uy * (STONE_R + 24) + ux * side * 15 + uy * scrub * side;
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(Math.atan2(uy, ux) + Math.PI / 2);
    ctx.fillStyle = TEAMS[stone.team].dark;
    roundRect(ctx, -17, -5, 34, 10, 4); ctx.fill();
    ctx.strokeStyle = 'rgba(240,220,170,0.95)';
    ctx.lineWidth = 2;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath(); ctx.moveTo(i * 4.6, 5); ctx.lineTo(i * 4.6 + 2, 12); ctx.stroke();
    }
    ctx.restore();
  }
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.strokeStyle = 'rgba(10,35,50,0.85)'; ctx.lineWidth = 5;
  const label = stone.team === 0 ? 'SWEEP!' : 'TEAL SWEEPS!';
  ctx.strokeText(label, stone.x, stone.y - 44);
  ctx.fillText(label, stone.x, stone.y - 44);
}

export function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.fillStyle = `rgba(255,255,255,${clamp(p.life * 1.6, 0, 0.95)})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
}

// Measuring line from the button to the stone that decides the end.
export function drawMeasure(ctx, state) {
  if (!state.measure) return;
  const { x, y, label } = state.measure;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,196,64,0.95)';
  ctx.lineWidth = 2.5; ctx.setLineDash([6, 5]);
  ctx.beginPath(); ctx.moveTo(HOUSE.x, HOUSE.y); ctx.lineTo(x, y); ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const mx = (HOUSE.x + x) / 2, my = (HOUSE.y + y) / 2 - 12;
  ctx.fillStyle = 'rgba(8,30,45,0.85)';
  roundRect(ctx, mx - 74, my - 19, 148, 27, 8); ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.fillText(label, mx, my);
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}
