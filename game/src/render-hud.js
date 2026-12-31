// render-hud.js — broadcast furniture: scoreboard with hammer and stones to
// come, called-shot chips, the house-cam shot-chart inset with match stats,
// weight meter, stone-speed and sweep-intensity readouts, commentary ticker,
// drill panel, verdict toast, banners and the start menu.

import {
  ARENAS, CALLED_CHIP_ROW, CALLED_SHOTS, DIFFICULTIES, HOUSE, MATCH,
  MENU_PANEL, MENU_ROWS, TEAMS, VIEW, clamp, cmOf,
} from './config.js';
import { arenaOf, roundRect } from './render-sheet.js';
import { DRILLS } from './features.js';

export function drawHud(ctx, state) {
  drawTopBar(ctx, state);
  if (state.phase !== 'menu') {
    drawInset(ctx, state);
    if (state.mode === 'drills') drawDrillPanel(ctx, state);
    else drawCalledChips(ctx, state);
    drawMessagePill(ctx, state);
    drawWeightMeter(ctx, state);
    drawSpeedPanel(ctx, state);
  }
  drawTicker(ctx, state);
  if (state.banner && state.phase !== 'menu') drawBanner(ctx, state.banner);
  if (state.verdict && state.verdictTimer > 0) drawVerdict(ctx, state);
  if (state.phase === 'menu') drawMenu(ctx, state);
}

function panel(ctx, x, y, w, h, fill = 'rgba(7,26,39,0.92)') {
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.35)'; ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 12); ctx.stroke();
}

function drawTopBar(ctx, state) {
  const arena = arenaOf(state);
  ctx.fillStyle = 'rgba(7,26,39,0.94)';
  ctx.fillRect(0, 0, VIEW.width, 84);
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(0, 84, VIEW.width, 3);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#f4f9fb';
  ctx.font = '800 27px Georgia, serif';
  ctx.fillText('Button & Broom', 26, 38);
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillStyle = '#9fc6d8';
  ctx.fillText(arena.name.toUpperCase(), 27, 62);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#f4f9fb';
  ctx.font = '800 29px system-ui, sans-serif';
  const endLabel = state.mode === 'drills'
    ? `DRILL ${state.drillIndex + 1} / ${DRILLS.length}`
    : `END ${state.end} / ${state.endsTotal}`;
  ctx.fillText(endLabel, 372, 42);
  const hammerTeam = TEAMS[state.hammer];
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillStyle = hammerTeam.color;
  ctx.fillText(state.mode === 'drills' ? 'PRACTICE ICE — NO HAMMER, JUST REPS'
    : `HAMMER (last stone): ${hammerTeam.name.toUpperCase()}`, 372, 67);
  if (state.mode !== 'drills') drawHammerIcon(ctx, 212, 56, hammerTeam.color);

  drawScoreTable(ctx, state);
  drawTurnAndStones(ctx, state);
}

function drawHammerIcon(ctx, x, y, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.6);
  ctx.fillStyle = color;
  roundRect(ctx, -13, -6, 26, 11, 3); ctx.fill();
  ctx.fillStyle = '#c9a06a';
  roundRect(ctx, -3, 4, 6, 17, 3); ctx.fill();
  ctx.restore();
}

// Classic curling scoreboard; columns squeeze when an 8-end match is chosen.
function drawScoreTable(ctx, state) {
  const ends = state.endsTotal;
  const colW = ends > 4 ? 34 : 52;
  const x0 = ends > 4 ? 528 : 600;
  const y0 = 12, rowH = 27;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9fc6d8';
  for (let e = 0; e < ends; e++) ctx.fillText(String(e + 1), x0 + 92 + e * colW + colW / 2, y0 + 13);
  ctx.fillText('TOTAL', 934, y0 + 13);
  TEAMS.forEach((team, t) => {
    const y = y0 + 20 + t * rowH;
    ctx.fillStyle = team.color;
    ctx.beginPath(); ctx.arc(x0 + 14, y + 8, 9, 0, Math.PI * 2); ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f4f9fb';
    ctx.font = '800 17px system-ui, sans-serif';
    ctx.fillText(team.name + (state.hammer === t && state.mode !== 'drills' ? ' ⚒' : ''), x0 + 30, y + 14);
    ctx.textAlign = 'center';
    ctx.font = '700 17px system-ui, sans-serif';
    for (let e = 0; e < ends; e++) {
      const v = state.endScores[e] ? state.endScores[e][t] : null;
      ctx.fillStyle = e === state.end - 1 ? 'rgba(255,209,102,0.18)' : 'rgba(255,255,255,0.05)';
      roundRect(ctx, x0 + 92 + e * colW + 2, y - 4, colW - 4, rowH - 3, 5); ctx.fill();
      ctx.fillStyle = v === null ? '#5d7d8f' : '#f4f9fb';
      ctx.fillText(v === null ? '·' : String(v), x0 + 92 + e * colW + colW / 2, y + 14);
    }
    ctx.fillStyle = '#ffd166';
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.fillText(String(state.totals[t]), 934, y + 15);
  });
}

function drawTurnAndStones(ctx, state) {
  const x = 982;
  ctx.textAlign = 'left';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillStyle = '#9fc6d8';
  ctx.fillText(`STONES TO COME · AI ${DIFFICULTIES[state.difficulty].name.toUpperCase()}`, x, 24);
  TEAMS.forEach((team, t) => {
    const remaining = MATCH.stonesPerTeam - state.thrown[t];
    for (let i = 0; i < MATCH.stonesPerTeam; i++) {
      const cx = x + 9 + i * 19, cy = 42 + t * 24;
      ctx.beginPath(); ctx.arc(cx, cy, 7.5, 0, Math.PI * 2);
      if (i < remaining) {
        ctx.fillStyle = team.color; ctx.fill();
        ctx.strokeStyle = team.dark; ctx.lineWidth = 1.6; ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(159,198,216,0.4)'; ctx.lineWidth = 1.4; ctx.stroke();
      }
    }
  });
  const turnTeam = TEAMS[state.turn];
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillStyle = turnTeam.color;
  ctx.textAlign = 'right';
  const who = state.mode === 'drills' ? 'CORAL TO THROW'
    : state.phase === 'match-end' ? 'MATCH OVER'
    : state.phase === 'end-end' ? 'END COMPLETE'
    : `${turnTeam.name.toUpperCase()} TO THROW`;
  ctx.fillText(who, 1254, 78);
  ctx.textAlign = 'left';
}

// House-cam inset: magnified house with every finished stone plotted on the
// shot chart, beside the running match statistics.
function drawInset(ctx, state) {
  const x = 36, y = 448, w = 336, h = 182;
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'left';
  ctx.font = '800 14px system-ui, sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText('⌖ HOUSE CAM · SHOT CHART', x + 14, y + 24);

  const cx = x + 84, cy = y + 106, r = 66;
  const arena = arenaOf(state);
  const ringScale = [1, HOUSE.r8 / HOUSE.r12, HOUSE.r4 / HOUSE.r12, HOUSE.button / HOUSE.r12];
  ringScale.forEach((s, i) => {
    ctx.beginPath(); ctx.arc(cx, cy, r * s, 0, Math.PI * 2);
    ctx.fillStyle = arena.rings[i]; ctx.fill();
    ctx.strokeStyle = 'rgba(20,50,70,0.4)'; ctx.lineWidth = 1.2; ctx.stroke();
  });
  // Plot finished stones; the latest gets a gold halo.
  const scale = r / (HOUSE.r12 + 46);
  state.shotChart.forEach((dot, i) => {
    const dx = clamp((dot.x - HOUSE.x) * scale, -r - 4, r + 4);
    const dy = clamp((dot.y - HOUSE.y) * scale, -r - 4, r + 4);
    ctx.beginPath(); ctx.arc(cx + dx, cy + dy, 5, 0, Math.PI * 2);
    ctx.fillStyle = dot.removed ? 'rgba(190,200,210,0.85)' : TEAMS[dot.team].color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.3; ctx.stroke();
    if (i === state.shotChart.length - 1) {
      ctx.beginPath(); ctx.arc(cx + dx, cy + dy, 9, 0, Math.PI * 2);
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.2; ctx.stroke();
    }
  });
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillStyle = '#9fc6d8';
  ctx.textAlign = 'center';
  ctx.fillText('final stone positions', cx, y + h - 8);

  // Statistics column.
  const sx = x + 168;
  const stats = state.stats;
  const pct = stats.calledAttempts
    ? Math.round(100 * stats.calledMade / stats.calledAttempts) : null;
  const drillTotal = state.drillBest.reduce((a, b) => a + b, 0);
  const rows = [
    ['CALLED SHOTS', pct === null ? '—' : `${stats.calledMade}/${stats.calledAttempts} · ${pct}%`],
    ['TAKE-OUTS MADE', String(stats.takeoutsMade)],
    ['BEST DRAW', stats.bestDrawPx === null ? '—' : `${cmOf(stats.bestDrawPx)} cm to button`],
    ['DRILLS BEST', `${drillTotal} / ${DRILLS.length * 10}`],
  ];
  ctx.textAlign = 'left';
  rows.forEach(([label, value], i) => {
    const ry = y + 50 + i * 33;
    ctx.font = '700 11.5px system-ui, sans-serif';
    ctx.fillStyle = '#9fc6d8';
    ctx.fillText(label, sx, ry);
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.fillStyle = '#f4f9fb';
    ctx.fillText(value, sx, ry + 16);
  });
}

// Called-shot chips along the bottom of the sheet; the declared shot glows.
function drawCalledChips(ctx, state) {
  const { x, y, w, h, gap } = CALLED_CHIP_ROW;
  ctx.textAlign = 'left';
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText('CALL IT:', x, y - 7);
  CALLED_SHOTS.forEach((shot, i) => {
    const cx = x + i * (w + gap);
    const selected = state.calledShot === shot.id;
    ctx.fillStyle = selected ? '#ffd166' : 'rgba(7,26,39,0.92)';
    roundRect(ctx, cx, y, w, h, 9); ctx.fill();
    ctx.strokeStyle = selected ? '#fff3cf' : 'rgba(255,209,102,0.45)';
    ctx.lineWidth = selected ? 2.4 : 1.4;
    roundRect(ctx, cx, y, w, h, 9); ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.fillStyle = selected ? '#5a3d05' : '#f4f9fb';
    ctx.fillText(`${shot.key}  ${shot.name.toUpperCase()}`, cx + w / 2, y + 20);
  });
  ctx.textAlign = 'left';
}

function drawMessagePill(ctx, state) {
  if (!state.message) return;
  ctx.font = '700 14.5px system-ui, sans-serif';
  const w = Math.min(ctx.measureText(state.message).width + 28, 306);
  const x = 1246 - w, y = 600;
  panel(ctx, x, y, w, 30, 'rgba(7,26,39,0.88)');
  ctx.fillStyle = '#cfe6f0';
  ctx.textAlign = 'center';
  ctx.fillText(state.message, x + w / 2, y + 20, w - 16);
  ctx.textAlign = 'left';
}

// Drill panel: current drill, brief, and the six drill scores as chips.
function drawDrillPanel(ctx, state) {
  const drill = DRILLS[state.drillIndex];
  panel(ctx, 392, 116, 536, 62);
  ctx.textAlign = 'left';
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(`DRILL ${state.drillIndex + 1}: ${drill.name}`, 410, 144);
  ctx.font = '600 14.5px system-ui, sans-serif';
  ctx.fillStyle = '#cfe6f0';
  ctx.fillText(drill.brief, 410, 166);
  ctx.textAlign = 'right';
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillStyle = '#f4f9fb';
  ctx.fillText(`BEST ${state.drillBest[state.drillIndex]}/10`, 912, 144);

  const { x, y, gap } = CALLED_CHIP_ROW;
  const w = 84;
  DRILLS.forEach((d, i) => {
    const cx = x + i * (w + gap);
    const current = i === state.drillIndex;
    ctx.fillStyle = current ? '#ffd166' : 'rgba(7,26,39,0.92)';
    roundRect(ctx, cx, y, w, 30, 9); ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,0.45)'; ctx.lineWidth = 1.4;
    roundRect(ctx, cx, y, w, 30, 9); ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = '800 14px system-ui, sans-serif';
    ctx.fillStyle = current ? '#5a3d05' : '#f4f9fb';
    ctx.fillText(`D${i + 1} · ${state.drillBest[i]}`, cx + w / 2, y + 20);
  });
  ctx.textAlign = 'left';
}

// Weight meter along the bottom, with guard/draw/hit zones marked.
function drawWeightMeter(ctx, state) {
  const x = 44, y = 664, w = 520, h = 20;
  panel(ctx, 26, 638, 556, 56);
  ctx.textAlign = 'left';
  ctx.font = '700 13.5px system-ui, sans-serif';
  ctx.fillStyle = '#9fc6d8';
  ctx.fillText('WEIGHT — hold mouse / Enter, release to deliver', x, y - 8);
  const zones = [
    { to: 0.36, color: '#3d6b82', label: 'GUARD' },
    { to: 0.52, color: '#2e9e6b', label: 'DRAW' },
    { to: 0.72, color: '#e0a63c', label: 'HIT & ROLL' },
    { to: 1.0, color: '#d84a3a', label: 'TAKE-OUT' },
  ];
  let from = 0;
  ctx.font = '700 11.5px system-ui, sans-serif';
  for (const zone of zones) {
    ctx.fillStyle = zone.color;
    roundRect(ctx, x + from * w + 1, y, (zone.to - from) * w - 2, h, 5); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.textAlign = 'center';
    ctx.fillText(zone.label, x + ((from + zone.to) / 2) * w, y + 14);
    from = zone.to;
  }
  const charge = clamp(state.charge, 0, 1);
  if (charge > 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    roundRect(ctx, x, y, charge * w, h, 5); ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  const nx = x + charge * w;
  ctx.beginPath();
  ctx.moveTo(nx - 7, y - 4); ctx.lineTo(nx + 7, y - 4); ctx.lineTo(nx, y + 5);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(nx - 1.5, y, 3, h);
  ctx.textAlign = 'left';
}

// Curl direction, live stone speed (m/s) and sweep intensity.
function drawSpeedPanel(ctx, state) {
  panel(ctx, 594, 638, 660, 56);
  const y = 664;
  ctx.textAlign = 'left';
  ctx.font = '700 13.5px system-ui, sans-serif';
  ctx.fillStyle = '#9fc6d8';
  ctx.fillText('CURL (A / D)', 612, y - 8);
  ctx.fillText('STONE SPEED', 764, y - 8);
  ctx.fillText('SWEEP INTENSITY (SPACE / waggle)', 918, y - 8);
  ctx.font = '800 18px system-ui, sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(state.curl < 0 ? '◀ IN-TURN' : 'OUT-TURN ▶', 612, y + 16);
  ctx.fillStyle = '#f4f9fb';
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillText(`${state.speedMs.toFixed(1)} m/s`, 764, y + 17);
  // Sweep meter bar.
  const bx = 918, bw = 240;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, bx, y + 2, bw, 15, 7); ctx.fill();
  const intensity = clamp(state.sweepIntensity, 0, 1);
  if (intensity > 0.01) {
    const grad = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    grad.addColorStop(0, '#2e9e6b'); grad.addColorStop(0.65, '#ffd166'); grad.addColorStop(1, '#ff6b57');
    ctx.fillStyle = grad;
    roundRect(ctx, bx, y + 2, bw * intensity, 15, 7); ctx.fill();
  }
  ctx.font = '800 14px system-ui, sans-serif';
  ctx.fillStyle = intensity > 0.05 ? '#ffd166' : '#7fa6ba';
  ctx.fillText(intensity > 0.05 ? `${Math.round(intensity * 100)}%` : 'idle', bx + bw + 10, y + 15);
}

// Scrolling commentary ticker along the very bottom.
function drawTicker(ctx, state) {
  ctx.fillStyle = 'rgba(5,18,28,0.96)';
  ctx.fillRect(0, 698, VIEW.width, 22);
  ctx.fillStyle = '#d84a3a';
  roundRect(ctx, 8, 701, 58, 16, 8); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 11.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('● LIVE', 37, 713);
  const text = `${state.ticker || 'Welcome to Button & Broom.'}   •   `;
  ctx.font = '600 14px system-ui, sans-serif';
  const textW = Math.max(ctx.measureText(text).width, 1);
  const offset = (state.time * 62) % textW;
  ctx.save();
  ctx.beginPath(); ctx.rect(74, 698, VIEW.width - 74, 22); ctx.clip();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#cfe6f0';
  for (let x = 82 - offset; x < VIEW.width; x += textW) {
    ctx.fillText(text, x, 714);
  }
  ctx.restore();
  ctx.textAlign = 'left';
}

function drawVerdict(ctx, state) {
  const v = state.verdict;
  ctx.font = '800 19px system-ui, sans-serif';
  const w = ctx.measureText(v.headline).width + 44;
  const x = (VIEW.width - w) / 2;
  const y = state.banner ? 282 : state.mode === 'drills' ? 190 : 118;
  ctx.fillStyle = v.made ? 'rgba(24,84,52,0.94)' : 'rgba(94,36,30,0.94)';
  roundRect(ctx, x, y, w, 40, 20); ctx.fill();
  ctx.strokeStyle = v.made ? '#7be0a3' : '#ffb3a3'; ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, 40, 20); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(v.headline, VIEW.width / 2, y + 27);
  ctx.textAlign = 'left';
}

function drawBanner(ctx, banner) {
  const w = 640, h = banner.sub ? 118 : 88;
  const x = (VIEW.width - w) / 2, y = 150;
  ctx.fillStyle = 'rgba(7,26,39,0.92)';
  roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 16); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f4f9fb';
  ctx.font = '800 36px Georgia, serif';
  ctx.fillText(banner.title, VIEW.width / 2, y + 52);
  if (banner.sub) {
    ctx.font = '600 18px system-ui, sans-serif';
    ctx.fillStyle = '#ffd166';
    ctx.fillText(banner.sub, VIEW.width / 2, y + 88, w - 40);
  }
  ctx.textAlign = 'left';
}

// Start menu: every v2 option on one card, clickable and key-driven.
function drawMenu(ctx, state) {
  const { x, y, w, h } = MENU_PANEL;
  panel(ctx, x, y, w, h, 'rgba(7,26,39,0.95)');
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f4f9fb';
  ctx.font = '800 40px Georgia, serif';
  ctx.fillText('Button & Broom', x + 34, y + 56);
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillStyle = '#9fc6d8';
  ctx.fillText('Harbor ice curling — you skip Coral against Teal\'s AI.', x + 34, y + 84);
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillStyle = '#cfe6f0';
  ctx.fillText('Aim with the mouse · hold + release for weight · A/D curl', x + 34, y + 112);
  ctx.fillText('SPACE / waggle to sweep · call your shot with 1–4 first', x + 34, y + 136);
  // Mini house in the panel corner, in the current arena's ring colours.
  const hx = x + w - 66, hy = y + 66;
  [30, 20, 10, 4].forEach((r, i) => {
    ctx.beginPath(); ctx.arc(hx, hy, r, 0, Math.PI * 2);
    ctx.fillStyle = ARENAS[state.arenaIndex].rings[i]; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1; ctx.stroke();
  });
  ctx.fillStyle = 'rgba(255,209,102,0.5)';
  ctx.fillRect(x + 34, y + 150, w - 68, 2);

  const arena = ARENAS[state.arenaIndex];
  const rows = {
    arena: ['T', 'Arena', `${arena.name} — ${arena.tag}`],
    ends: ['E', 'Match length', `${state.endsTotal} ends · 8 stones a side · hammer`],
    difficulty: ['D', 'Teal AI level', `${DIFFICULTIES[state.difficulty].name} skip`],
    drills: ['P', 'Practice drills', '6 drills: draw, guard, take-out, freeze, hit & roll, double'],
  };
  for (const row of MENU_ROWS) {
    if (row.id === 'start') continue;
    const [key, label, value] = rows[row.id];
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    roundRect(ctx, x + 26, row.y - 30, w - 52, 44, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,0.30)'; ctx.lineWidth = 1.4;
    roundRect(ctx, x + 26, row.y - 30, w - 52, 44, 10); ctx.stroke();
    ctx.fillStyle = '#ffd166';
    roundRect(ctx, x + 40, row.y - 20, 30, 26, 7); ctx.fill();
    ctx.fillStyle = '#5a3d05';
    ctx.font = '800 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(key, x + 55, row.y - 2);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#9fc6d8';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText(label.toUpperCase(), x + 84, row.y - 12);
    ctx.fillStyle = '#f4f9fb';
    ctx.font = '800 17px system-ui, sans-serif';
    ctx.fillText(value, x + 84, row.y + 8, w - 130);
    // Right-hand selector readout on the label line: arena dots, ends
    // segments, difficulty pips, drills best — state at a glance.
    const rx = x + w - 44;
    ctx.textAlign = 'right';
    if (row.id === 'arena') {
      ARENAS.forEach((a, i) => {
        ctx.beginPath(); ctx.arc(rx - (3 - i) * 17, row.y - 16, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = i === state.arenaIndex ? a.rings[0] : 'rgba(255,255,255,0.16)';
        ctx.fill();
        if (i === state.arenaIndex) {
          ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 1.8; ctx.stroke();
        }
      });
    } else if (row.id === 'ends') {
      ctx.font = '800 13px system-ui, sans-serif';
      ctx.fillStyle = state.endsTotal === 8 ? '#ffd166' : '#5d7d8f';
      ctx.fillText('8 ENDS', rx, row.y - 12);
      ctx.fillStyle = state.endsTotal === 4 ? '#ffd166' : '#5d7d8f';
      ctx.fillText('4 ENDS', rx - 62, row.y - 12);
    } else if (row.id === 'difficulty') {
      for (let i = 0; i < DIFFICULTIES.length; i++) {
        ctx.beginPath(); ctx.arc(rx - (2 - i) * 17, row.y - 16, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = i <= state.difficulty ? '#ffd166' : 'rgba(255,255,255,0.16)';
        ctx.fill();
      }
    } else if (row.id === 'drills') {
      const best = state.drillBest.reduce((a, b) => a + b, 0);
      ctx.font = '800 13px system-ui, sans-serif';
      ctx.fillStyle = best > 0 ? '#ffd166' : '#5d7d8f';
      ctx.fillText(best > 0 ? `BEST ${best} / ${DRILLS.length * 10}` : '6 DRILLS · 0–10 EACH', rx, row.y - 12);
    }
    ctx.textAlign = 'left';
  }

  const start = MENU_ROWS.find((r) => r.id === 'start');
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, x + 26, start.y - 30, w - 52, 54, 14); ctx.fill();
  const startGrad = ctx.createLinearGradient(x, start.y - 34, x, start.y + 20);
  startGrad.addColorStop(0, '#ff8266'); startGrad.addColorStop(1, '#e04a34');
  ctx.fillStyle = startGrad;
  roundRect(ctx, x + 26, start.y - 34, w - 52, 54, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,220,200,0.8)'; ctx.lineWidth = 1.6;
  roundRect(ctx, x + 26, start.y - 34, w - 52, 54, 14); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 23px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('▶  START MATCH  (Enter)', x + w / 2, start.y + 2);
  ctx.font = '600 13.5px system-ui, sans-serif';
  ctx.fillStyle = '#7fa6ba';
  ctx.fillText('R restart · M mute · H help · Esc menu · T arena anytime', x + w / 2, y + h - 18);
  ctx.textAlign = 'left';
}
