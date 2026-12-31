// render-sheet.js — drawing the rink from above in four arenas (Harbor Night,
// Aurora Fjord, Glasshouse, Granite Hall): pebbled ice, painted house rings and
// lines, side boards, brush trails, granite stones with team handles, the aim
// line with its curl preview, drill target zones and snow chips. The curlers
// themselves live in render-people.js.

import { ARENAS, HOUSE, SHEET, STONE_R, TEAMS, VIEW, clamp } from './config.js';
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

export function arenaOf(state) { return ARENAS[state.arenaIndex || 0]; }

export function drawSheet(ctx, state) {
  const arena = arenaOf(state);
  // Arena backdrop around the sheet.
  const bg = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  bg.addColorStop(0, arena.bgTop); bg.addColorStop(1, arena.bgBottom);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawBackdropDecor(ctx, arena, state);

  // Ice slab with a soft sheen running down its length.
  const ice = ctx.createLinearGradient(SHEET.left, SHEET.top, SHEET.right, SHEET.bottom);
  ice.addColorStop(0, arena.ice[0]); ice.addColorStop(0.55, arena.ice[1]); ice.addColorStop(1, arena.ice[2]);
  roundRect(ctx, SHEET.left - 14, SHEET.top - 14, SHEET.right - SHEET.left + 28, SHEET.bottom - SHEET.top + 28, 18);
  ctx.fillStyle = arena.slab; ctx.fill();
  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 10);
  ctx.fillStyle = ice; ctx.fill();
  ctx.save();
  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 10);
  ctx.clip();

  // Two-tone pebble: pale grains with a darker twin offset, so the surface
  // reads as frozen droplets with relief instead of flat noise.
  for (const p of pebbles) {
    ctx.fillStyle = `rgba(70,110,135,${p.a * 0.55})`;
    ctx.beginPath(); ctx.arc(p.x + 1.1, p.y + 1.2, p.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = `rgba(255,255,255,${p.a + 0.05})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  // Lamp reflections: long soft pools of arena light smeared down the ice
  // from each board lamp, plus a broad sheen band across the sheet.
  for (let x = SHEET.left + 60; x < SHEET.right; x += 150) {
    const pool = ctx.createRadialGradient(x, SHEET.top + 6, 4, x, SHEET.top + 6, 150);
    pool.addColorStop(0, `${arena.lamp}0.20)`);
    pool.addColorStop(1, `${arena.lamp}0)`);
    ctx.fillStyle = pool;
    ctx.save();
    ctx.translate(x, SHEET.top + 6); ctx.scale(0.55, 1.6); ctx.translate(-x, -(SHEET.top + 6));
    ctx.beginPath(); ctx.arc(x, SHEET.top + 6, 150, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    const poolB = ctx.createRadialGradient(x, SHEET.bottom - 6, 4, x, SHEET.bottom - 6, 120);
    poolB.addColorStop(0, `${arena.lamp}0.13)`);
    poolB.addColorStop(1, `${arena.lamp}0)`);
    ctx.fillStyle = poolB;
    ctx.save();
    ctx.translate(x, SHEET.bottom - 6); ctx.scale(0.55, 1.5); ctx.translate(-x, -(SHEET.bottom - 6));
    ctx.beginPath(); ctx.arc(x, SHEET.bottom - 6, 120, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  const sheen = ctx.createLinearGradient(SHEET.left, SHEET.top, SHEET.right, SHEET.bottom);
  sheen.addColorStop(0, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.42, 'rgba(255,255,255,0.10)');
  sheen.addColorStop(0.58, 'rgba(255,255,255,0.02)');
  sheen.addColorStop(1, 'rgba(30,60,85,0.08)');
  ctx.fillStyle = sheen;
  ctx.fillRect(SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top);
  ctx.lineWidth = 1;
  for (const s of scratches) {
    ctx.strokeStyle = `rgba(120,160,180,${s.a})`;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.x + Math.cos(s.ang) * s.len, s.y + Math.sin(s.ang) * s.len);
    ctx.stroke();
  }

  drawIceEmblem(ctx, arena);
  drawHouse(ctx, arena);
  drawLines(ctx, arena);
  if (state.mode === 'drills' && state.drillTarget) drawDrillTarget(ctx, state);
  drawBrushTrail(ctx, state.trail);
  ctx.restore();

  drawBoards(ctx, arena, state);
}

// Venue dressing in the margins: aurora ribbons, glasshouse panes, granite
// columns or harbor masts, all behind/around the sheet.
function drawBackdropDecor(ctx, arena, state) {
  ctx.save();
  if (arena.emblem === 'aurora') {
    for (let band = 0; band < 3; band++) {
      ctx.beginPath();
      for (let x = 0; x <= VIEW.width; x += 32) {
        const y = 96 + band * 10 + Math.sin(x / 190 + band * 1.4 + state.time * 0.14) * 9;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = `rgba(${band === 1 ? '150,120,255' : '90,255,190'},${0.20 - band * 0.05})`;
      ctx.lineWidth = 9 - band * 2;
      ctx.stroke();
    }
    // Pine silhouettes along the bottom margin.
    ctx.fillStyle = 'rgba(6,26,24,0.9)';
    for (let x = 8; x < VIEW.width; x += 46) {
      const h = 20 + ((x * 37) % 14);
      ctx.beginPath();
      ctx.moveTo(x, VIEW.height); ctx.lineTo(x + 11, VIEW.height - h);
      ctx.lineTo(x + 22, VIEW.height); ctx.closePath(); ctx.fill();
    }
  } else if (arena.emblem === 'leaves') {
    // Glasshouse roof panes arching over the sheet.
    ctx.strokeStyle = 'rgba(220,240,200,0.16)'; ctx.lineWidth = 3;
    for (let x = -80; x < VIEW.width + 80; x += 128) {
      ctx.beginPath();
      ctx.moveTo(x, VIEW.height);
      ctx.quadraticCurveTo(x + 64, 40, x + 128, VIEW.height);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(120,190,90,0.35)';
    for (let i = 0; i < 26; i++) {
      const x = (i * 173) % VIEW.width;
      const y = i % 2 ? 8 + (i * 29) % 60 : VIEW.height - 12 - (i * 23) % 40;
      ctx.beginPath(); ctx.ellipse(x, y, 13, 6, i * 0.9, 0, Math.PI * 2); ctx.fill();
    }
  } else if (arena.emblem === 'crest') {
    // Granite columns and hanging banners at the hall's ends.
    for (const x of [6, VIEW.width - 30]) {
      ctx.fillStyle = 'rgba(120,112,140,0.5)';
      ctx.fillRect(x, 84, 24, VIEW.height - 84);
      ctx.fillStyle = 'rgba(200,190,220,0.35)';
      for (let y = 110; y < VIEW.height; y += 64) ctx.fillRect(x, y, 24, 4);
    }
    for (const [x, color] of [[180, '#a63a4a'], [640, '#5a4a7a'], [1060, '#a63a4a']]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x, 84); ctx.lineTo(x + 44, 84); ctx.lineTo(x + 44, 128);
      ctx.lineTo(x + 22, 114); ctx.lineTo(x, 128); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,220,150,0.9)';
      ctx.beginPath(); ctx.arc(x + 22, 102, 7, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    // Harbor masts and rigging silhouettes behind the top board.
    ctx.strokeStyle = 'rgba(140,190,220,0.28)'; ctx.lineWidth = 2.5;
    for (const x of [150, 470, 800, 1120]) {
      ctx.beginPath(); ctx.moveTo(x, 92); ctx.lineTo(x, 34); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, 40); ctx.lineTo(x - 34, 92); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, 40); ctx.lineTo(x + 34, 92); ctx.stroke();
    }
  }
  ctx.restore();
}

// The emblem frozen under the ice at centre sheet, per arena.
function drawIceEmblem(ctx, arena) {
  const cx = 520, cy = SHEET.centerY;
  ctx.save();
  if (arena.emblem === 'aurora') {
    // Aurora reflection streaks shimmering across the ice.
    for (let band = 0; band < 4; band++) {
      ctx.beginPath();
      for (let x = SHEET.left + 30; x < SHEET.right - 30; x += 36) {
        const y = SHEET.top + 52 + band * 118 + Math.sin(x / 160 + band * 2) * 22;
        if (x === SHEET.left + 30) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = `rgba(${band % 2 ? '150,120,255' : '60,220,170'},0.13)`;
      ctx.lineWidth = 15;
      ctx.stroke();
    }
  } else if (arena.emblem === 'leaves') {
    // Pane grid + scattered leaves under the glasshouse ice.
    ctx.strokeStyle = 'rgba(90,130,70,0.14)'; ctx.lineWidth = 2;
    for (let x = SHEET.left; x <= SHEET.right; x += 152) line(ctx, x, SHEET.top, x, SHEET.bottom);
    for (let y = SHEET.top; y <= SHEET.bottom; y += 133) line(ctx, SHEET.left, y, SHEET.right, y);
    ctx.fillStyle = 'rgba(90,150,70,0.20)';
    for (let i = 0; i < 18; i++) {
      const x = SHEET.left + 70 + (i * 211) % (SHEET.right - SHEET.left - 140);
      const y = SHEET.top + 46 + (i * 149) % (SHEET.bottom - SHEET.top - 92);
      ctx.beginPath(); ctx.ellipse(x, y, 16, 7, i * 1.1, 0, Math.PI * 2); ctx.fill();
    }
  } else if (arena.emblem === 'crest') {
    // Stone tile seams and a hall crest at centre ice.
    ctx.strokeStyle = 'rgba(90,80,110,0.16)'; ctx.lineWidth = 2;
    for (let x = SHEET.left; x <= SHEET.right; x += 202) line(ctx, x, SHEET.top, x, SHEET.bottom);
    line(ctx, SHEET.left, SHEET.top + 132, SHEET.right, SHEET.top + 132);
    line(ctx, SHEET.left, SHEET.bottom - 132, SHEET.right, SHEET.bottom - 132);
    ctx.strokeStyle = 'rgba(90,74,122,0.30)'; ctx.fillStyle = 'rgba(90,74,122,0.12)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 52, cy - 66); ctx.lineTo(cx + 52, cy - 66);
    ctx.lineTo(cx + 52, cy + 6); ctx.quadraticCurveTo(cx + 52, cy + 56, cx, cy + 78);
    ctx.quadraticCurveTo(cx - 52, cy + 56, cx - 52, cy + 6);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy - 14, 24, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 30, cy + 34); ctx.lineTo(cx + 30, cy + 34);
    ctx.moveTo(cx, cy + 14); ctx.lineTo(cx, cy + 52); ctx.stroke();
  } else {
    // Harbor compass rose.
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
  }
  ctx.restore();
}

function drawHouse(ctx, arena) {
  // Soft drop shadow under the painted house so the rings sit in the ice.
  ctx.beginPath();
  ctx.ellipse(HOUSE.x + 5, HOUSE.y + 8, HOUSE.r12 + 4, HOUSE.r12 * 0.97, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(25,55,80,0.16)'; ctx.fill();
  const radii = [HOUSE.r12, HOUSE.r8, HOUSE.r4, HOUSE.button];
  radii.forEach((r, i) => {
    ctx.beginPath();
    ctx.arc(HOUSE.x, HOUSE.y, r, 0, Math.PI * 2);
    ctx.fillStyle = arena.rings[i]; ctx.fill();
    ctx.strokeStyle = 'rgba(20,50,70,0.35)'; ctx.lineWidth = 2; ctx.stroke();
    // Painted-ring relief: light catching the top edge, shade at the bottom.
    ctx.beginPath();
    ctx.arc(HOUSE.x, HOUSE.y, r - 2.5, Math.PI * 1.08, Math.PI * 1.72);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.beginPath();
    ctx.arc(HOUSE.x, HOUSE.y, r - 2.5, Math.PI * 0.14, Math.PI * 0.78);
    ctx.strokeStyle = 'rgba(20,50,70,0.20)'; ctx.lineWidth = 2.4; ctx.stroke();
  });
  ctx.beginPath();
  ctx.arc(HOUSE.x, HOUSE.y, 4, 0, Math.PI * 2);
  ctx.fillStyle = arena.rings[2]; ctx.fill();
}

function drawLines(ctx, arena) {
  ctx.lineWidth = 3;
  ctx.strokeStyle = `${arena.line}0.5)`;
  line(ctx, SHEET.left, SHEET.centerY, SHEET.right, SHEET.centerY);
  ctx.strokeStyle = 'rgba(216,74,58,0.85)';
  line(ctx, SHEET.nearHogX, SHEET.top, SHEET.nearHogX, SHEET.bottom);
  line(ctx, SHEET.farHogX, SHEET.top, SHEET.farHogX, SHEET.bottom);
  ctx.strokeStyle = `${arena.line}0.75)`;
  line(ctx, SHEET.teeX, SHEET.top, SHEET.teeX, SHEET.bottom);
  ctx.strokeStyle = 'rgba(30,60,80,0.7)';
  line(ctx, SHEET.backX, SHEET.top, SHEET.backX, SHEET.bottom);
  ctx.fillStyle = `${arena.line}0.07)`;
  ctx.fillRect(SHEET.farHogX, SHEET.top, SHEET.teeX - HOUSE.r12 - SHEET.farHogX, SHEET.bottom - SHEET.top);
  ctx.fillStyle = 'rgba(30,70,100,0.55)';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HOG LINE', SHEET.farHogX, SHEET.top + 18);
  ctx.fillText('FREE-GUARD ZONE', (SHEET.farHogX + SHEET.teeX - HOUSE.r12) / 2, SHEET.bottom - 12);
  ctx.fillText('TEE', SHEET.teeX, SHEET.top + 18);
  ctx.fillStyle = '#22303a';
  roundRect(ctx, SHEET.hackX - 26, SHEET.centerY - 30, 34, 13, 5); ctx.fill();
  roundRect(ctx, SHEET.hackX - 26, SHEET.centerY + 17, 34, 13, 5); ctx.fill();
  ctx.fillStyle = 'rgba(30,70,100,0.55)';
  ctx.fillText('HACK', SHEET.hackX - 9, SHEET.centerY + 72);
}

// Pulsing gold target ring for the current practice drill.
function drawDrillTarget(ctx, state) {
  const t = state.drillTarget;
  const pulse = 1 + Math.sin(state.time * 4) * 0.045;
  ctx.save();
  ctx.beginPath(); ctx.arc(t.x, t.y, t.r * pulse, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,196,64,0.16)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,170,30,0.95)'; ctx.lineWidth = 3.5;
  ctx.setLineDash([10, 7]); ctx.stroke(); ctx.setLineDash([]);
  ctx.beginPath(); ctx.arc(t.x, t.y, 5, 0, Math.PI * 2);
  ctx.fillStyle = '#ffb020'; ctx.fill();
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const labelY = t.y - t.r - 14 < SHEET.top + 24 ? t.y + t.r + 26 : t.y - t.r - 14;
  ctx.strokeStyle = 'rgba(10,35,50,0.85)'; ctx.lineWidth = 4;
  ctx.strokeText(t.label, t.x, labelY);
  ctx.fillStyle = '#ffd166';
  ctx.fillText(t.label, t.x, labelY);
  ctx.restore();
}

function drawBoards(ctx, arena, state) {
  // Spectators packed behind the far board: silhouetted heads with the odd
  // team scarf, bobbing gently, lanterns glowing among them.
  for (let i = 0, x = SHEET.left + 6; x < SHEET.right - 4; i++, x += 25) {
    const bob = Math.sin(state.time * 1.7 + i * 1.31) * 1.1;
    const hy = SHEET.top - 12 + bob + ((i * 37) % 3);
    const tone = 22 + ((i * 53) % 26);
    ctx.fillStyle = `rgb(${tone},${tone + 16},${tone + 30})`;
    ctx.beginPath(); ctx.arc(x, hy, 7.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = `${arena.lamp}0.55)`; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.arc(x, hy, 7.2, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
    if (i % 7 === 3) { // a Coral scarf in the crowd
      ctx.fillStyle = 'rgba(255,107,87,0.9)';
      roundRect(ctx, x - 5, hy + 4.5, 10, 3.4, 1.7); ctx.fill();
    } else if (i % 9 === 5) { // a Teal one
      ctx.fillStyle = 'rgba(23,179,166,0.9)';
      roundRect(ctx, x - 5, hy + 4.5, 10, 3.4, 1.7); ctx.fill();
    }
  }
  ctx.fillStyle = arena.board;
  roundRect(ctx, SHEET.left - 14, SHEET.top - 4, SHEET.right - SHEET.left + 28, 8, 4); ctx.fill();
  roundRect(ctx, SHEET.left - 14, SHEET.bottom + 4, SHEET.right - SHEET.left + 28, 10, 5); ctx.fill();
  // In-ice sponsor boards along the far edge (original venue signage),
  // segmented to keep the hog-line and tee labels clear.
  const segments = [[48, 268], [332, 268], [606, 132], [852, 158]];
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  segments.forEach(([sx, sw], i) => {
    ctx.fillStyle = 'rgba(7,26,39,0.78)';
    roundRect(ctx, sx, SHEET.top + 4, sw, 19, 5); ctx.fill();
    ctx.strokeStyle = `${arena.lamp}0.55)`; ctx.lineWidth = 1.2;
    roundRect(ctx, sx, SHEET.top + 4, sw, 19, 5); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.beginPath();
    ctx.moveTo(sx + 6, SHEET.top + 23); ctx.lineTo(sx + sw * 0.42, SHEET.top + 4);
    ctx.lineTo(sx + sw * 0.58, SHEET.top + 4); ctx.lineTo(sx + sw * 0.22, SHEET.top + 23);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#eaf4f8';
    ctx.fillText(`◆ ${arena.boards[i]} ◆`, sx + sw / 2, SHEET.top + 18, sw - 12);
  });
  for (let x = SHEET.left + 60; x < SHEET.right; x += 150) {
    const glow = ctx.createRadialGradient(x, SHEET.top - 9, 1, x, SHEET.top - 9, 16);
    glow.addColorStop(0, `${arena.lamp}0.95)`);
    glow.addColorStop(1, `${arena.lamp}0)`);
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, SHEET.top - 9, 16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = `${arena.lamp}0.8)`;
    ctx.beginPath(); ctx.arc(x, SHEET.bottom + 9, 3, 0, Math.PI * 2); ctx.fill();
  }
  // Arena name plate on the top board.
  ctx.font = '800 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const label = `◆ ${arena.name.toUpperCase()} ◆  (T)`;
  const w = ctx.measureText(label).width + 26;
  ctx.fillStyle = 'rgba(7,26,39,0.88)';
  roundRect(ctx, VIEW.width / 2 - w / 2, SHEET.top - 22, w, 24, 12); ctx.fill();
  ctx.strokeStyle = `${arena.lamp}0.9)`; ctx.lineWidth = 1.6;
  roundRect(ctx, VIEW.width / 2 - w / 2, SHEET.top - 22, w, 24, 12); ctx.stroke();
  ctx.fillStyle = '#f4f9fb';
  ctx.fillText(label, VIEW.width / 2, SHEET.top - 6);
  void state;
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
    // Team-tinted polished edge: the swept lane glows in the sweepers' colour.
    ctx.strokeStyle = mark.team === 0
      ? `rgba(255,130,105,${0.30 * mark.alpha})` : `rgba(60,200,185,${0.30 * mark.alpha})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-28, -15 + wob); ctx.quadraticCurveTo(0, -20 + wob, 28, -15 + wob);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-28, 15 + wob); ctx.quadraticCurveTo(0, 20 + wob, 28, 15 + wob);
    ctx.stroke();
    ctx.strokeStyle = `rgba(90,140,170,${0.16 * mark.alpha})`;
    ctx.lineWidth = 2;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 11, -14 + wob);
      ctx.lineTo(i * 11 + 7, 14 + wob);
      ctx.stroke();
    }
    // Sparkles where the brooms polished the pebble flat.
    ctx.fillStyle = `rgba(255,255,255,${0.75 * mark.alpha})`;
    for (let i = 0; i < 3; i++) {
      const sx = -18 + i * 17 + Math.sin(mark.wobble * 2 + i) * 4;
      const sy = wob + Math.cos(mark.wobble + i * 2.1) * 9;
      ctx.beginPath(); ctx.arc(sx, sy, 1.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
}

export function drawStones(ctx, state) {
  for (const stone of liveStones(state.stones)) drawStone(ctx, stone, state);
}

export function drawStone(ctx, stone, state) {
  const team = TEAMS[stone.team];
  const speed = Math.hypot(stone.vx || 0, stone.vy || 0);
  // Motion streaks trailing a fast stone, opposite its travel.
  if (speed > 90) {
    const ux = stone.vx / speed, uy = stone.vy / speed;
    ctx.lineCap = 'round';
    for (const off of [-9, 0, 9]) {
      const len = 26 + speed * 0.11 - Math.abs(off) * 1.4;
      ctx.strokeStyle = `rgba(255,255,255,${off === 0 ? 0.5 : 0.32})`;
      ctx.lineWidth = off === 0 ? 3.4 : 2.4;
      ctx.beginPath();
      ctx.moveTo(stone.x - ux * (STONE_R + 3) - uy * off, stone.y - uy * (STONE_R + 3) + ux * off);
      ctx.lineTo(stone.x - ux * (STONE_R + 3 + len) - uy * off,
        stone.y - uy * (STONE_R + 3 + len) + ux * off);
      ctx.stroke();
    }
  }
  // Reflection smear on the polished ice, then the contact shadow.
  const refl = ctx.createRadialGradient(stone.x, stone.y + STONE_R * 0.9, 2,
    stone.x, stone.y + STONE_R * 0.9, STONE_R * 1.5);
  refl.addColorStop(0, stone.team === 0 ? 'rgba(255,107,87,0.20)' : 'rgba(23,179,166,0.20)');
  refl.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = refl;
  ctx.beginPath();
  ctx.ellipse(stone.x, stone.y + STONE_R * 0.95, STONE_R * 1.25, STONE_R * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(stone.x + 3, stone.y + 5, STONE_R, STONE_R * 0.92, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(20,50,70,0.28)'; ctx.fill();
  const body = ctx.createRadialGradient(stone.x - 6, stone.y - 7, 3, stone.x, stone.y, STONE_R + 2);
  body.addColorStop(0, '#8d99a3'); body.addColorStop(0.7, '#5c686f'); body.addColorStop(1, '#414c53');
  ctx.beginPath(); ctx.arc(stone.x, stone.y, STONE_R, 0, Math.PI * 2);
  ctx.fillStyle = body; ctx.fill();
  ctx.strokeStyle = 'rgba(15,30,40,0.55)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.beginPath(); ctx.arc(stone.x, stone.y, STONE_R * 0.68, 0, Math.PI * 2);
  ctx.fillStyle = team.color; ctx.fill();
  ctx.strokeStyle = team.dark; ctx.lineWidth = 2; ctx.stroke();
  ctx.save();
  ctx.translate(stone.x, stone.y);
  ctx.rotate(stone.angle);
  ctx.fillStyle = team.dark;
  roundRect(ctx, -STONE_R * 0.52, -3.4, STONE_R * 1.04, 6.8, 3.4); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  roundRect(ctx, -STONE_R * 0.52, -3.4, STONE_R * 1.04, 2.2, 1.1); ctx.fill();
  ctx.fillStyle = team.light;
  ctx.beginPath(); ctx.arc(0, 0, 3.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Painted stone number on the granite shoulder, upright for the broadcast.
  if (stone.num) {
    ctx.font = '800 9.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fillText(String(stone.num), stone.x, stone.y - STONE_R * 0.62);
    ctx.font = '700 6.5px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText(team.short, stone.x, stone.y + STONE_R * 0.86);
  }
  // Specular gloss: a bright crescent where the arena lamps hit the granite.
  ctx.save();
  ctx.beginPath(); ctx.arc(stone.x, stone.y, STONE_R - 1, 0, Math.PI * 2); ctx.clip();
  const gloss = ctx.createRadialGradient(stone.x - 8, stone.y - 10, 1, stone.x - 8, stone.y - 10, 15);
  gloss.addColorStop(0, 'rgba(255,255,255,0.85)');
  gloss.addColorStop(0.45, 'rgba(255,255,255,0.28)');
  gloss.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gloss;
  ctx.beginPath();
  ctx.ellipse(stone.x - 8, stone.y - 10, 11, 6.5, -0.6, 0, Math.PI * 2);
  ctx.fill();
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

export function drawParticles(ctx, particles) {
  for (const p of particles) {
    const a = clamp(p.life * 1.6, 0, 0.95);
    ctx.fillStyle = `rgba(90,130,155,${a * 0.45})`;
    ctx.beginPath(); ctx.arc(p.x + 1, p.y + 1.4, p.size, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = `rgba(255,255,255,${a})`;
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
