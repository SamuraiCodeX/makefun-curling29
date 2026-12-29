// render-hud.js — the scoreboard in the sport's own spirit: end-by-end scores,
// the hammer, stones still to come, whose turn it is, the weight meter with
// draw/take-out zones, curl direction, banners and the controls strip.

import { MATCH, TEAMS, VIEW, clamp } from './config.js';
import { roundRect } from './render-sheet.js';

export function drawHud(ctx, state) {
  drawTopBar(ctx, state);
  drawWeightMeter(ctx, state);
  drawControlsStrip(ctx, state);
  if (state.banner) drawBanner(ctx, state.banner);
}

function drawTopBar(ctx, state) {
  ctx.fillStyle = 'rgba(7,26,39,0.92)';
  ctx.fillRect(0, 0, VIEW.width, 84);
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(0, 84, VIEW.width, 3);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#f4f9fb';
  ctx.font = '800 27px Georgia, serif';
  ctx.fillText('Button & Broom', 26, 38);
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillStyle = '#9fc6d8';
  ctx.fillText('HARBOR ICE CURLING', 27, 62);

  // End + hammer, big enough to read at a glance.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f4f9fb';
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText(`END ${state.end} / ${MATCH.ends}`, 430, 42);
  const hammerTeam = TEAMS[state.hammer];
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillStyle = hammerTeam.color;
  ctx.fillText(`HAMMER (last stone): ${hammerTeam.name.toUpperCase()}`, 430, 67);
  drawHammerIcon(ctx, 256, 56, hammerTeam.color);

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

// Classic curling scoreboard: a row per team, a column per end, total at right.
function drawScoreTable(ctx, state) {
  const x0 = 640, y0 = 12, colW = 52, rowH = 27;
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9fc6d8';
  for (let e = 0; e < MATCH.ends; e++) ctx.fillText(String(e + 1), x0 + 92 + e * colW + colW / 2, y0 + 13);
  ctx.fillText('TOTAL', x0 + 92 + MATCH.ends * colW + 34, y0 + 13);
  TEAMS.forEach((team, t) => {
    const y = y0 + 20 + t * rowH;
    ctx.fillStyle = team.color;
    ctx.beginPath(); ctx.arc(x0 + 14, y + 8, 9, 0, Math.PI * 2); ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f4f9fb';
    ctx.font = '800 17px system-ui, sans-serif';
    ctx.fillText(team.name + (state.hammer === t ? ' ⚒' : ''), x0 + 30, y + 14);
    ctx.textAlign = 'center';
    ctx.font = '700 18px system-ui, sans-serif';
    for (let e = 0; e < MATCH.ends; e++) {
      const v = state.endScores[e] ? state.endScores[e][t] : null;
      ctx.fillStyle = e === state.end - 1 ? 'rgba(255,209,102,0.18)' : 'rgba(255,255,255,0.05)';
      roundRect(ctx, x0 + 92 + e * colW + 3, y - 4, colW - 6, rowH - 3, 5); ctx.fill();
      ctx.fillStyle = v === null ? '#5d7d8f' : '#f4f9fb';
      ctx.fillText(v === null ? '·' : String(v), x0 + 92 + e * colW + colW / 2, y + 14);
    }
    ctx.fillStyle = '#ffd166';
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.fillText(String(state.totals[t]), x0 + 92 + MATCH.ends * colW + 34, y + 15);
  });
}

function drawTurnAndStones(ctx, state) {
  const x = 1112;
  ctx.textAlign = 'left';
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillStyle = '#9fc6d8';
  ctx.fillText('STONES TO COME', x, 24);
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
  const who = state.phase === 'match-end' ? 'MATCH OVER'
    : state.phase === 'end-end' ? 'END COMPLETE'
    : `${turnTeam.name.toUpperCase()} TO THROW`;
  ctx.fillText(who, 1254, 78);
  ctx.textAlign = 'left';
}

// Weight meter along the bottom of the sheet, with draw / hit zones marked.
function drawWeightMeter(ctx, state) {
  const x = 34, y = 656, w = 760, h = 22;
  ctx.fillStyle = 'rgba(7,26,39,0.9)';
  roundRect(ctx, x - 8, y - 26, w + 16, 62, 10); ctx.fill();
  ctx.textAlign = 'left';
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillStyle = '#9fc6d8';
  ctx.fillText('WEIGHT — hold mouse / Enter to charge, release to deliver', x, y - 9);
  const zones = [
    { to: 0.36, color: '#3d6b82', label: 'GUARD' },
    { to: 0.52, color: '#2e9e6b', label: 'DRAW' },
    { to: 0.72, color: '#e0a63c', label: 'HIT & ROLL' },
    { to: 1.0, color: '#d84a3a', label: 'TAKE-OUT' },
  ];
  let from = 0;
  ctx.font = '700 12px system-ui, sans-serif';
  for (const zone of zones) {
    ctx.fillStyle = zone.color;
    roundRect(ctx, x + from * w + 1, y, (zone.to - from) * w - 2, h, 5); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.textAlign = 'center';
    ctx.fillText(zone.label, x + ((from + zone.to) / 2) * w, y + 15);
    from = zone.to;
  }
  // Charge fill + needle.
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

  // Curl direction readout beside the meter.
  const cx = 830;
  ctx.textAlign = 'left';
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillStyle = '#9fc6d8';
  ctx.fillText('CURL (A / D)', cx, y - 9);
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(state.curl < 0 ? '◀ IN-TURN' : 'OUT-TURN ▶', cx, y + 16);
}

function drawControlsStrip(ctx, state) {
  ctx.textAlign = 'left';
  ctx.font = '600 14.5px system-ui, sans-serif';
  ctx.fillStyle = '#cfe6f0';
  const msg = state.message || '';
  ctx.textAlign = 'right';
  ctx.fillText(msg, 1246, 672);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#7fa6ba';
  ctx.font = '600 13.5px system-ui, sans-serif';
  ctx.fillText('Mouse aim · hold+release weight · A/D curl · SPACE / waggle mouse = sweep · R restart · M mute', 34, 706);
  ctx.textAlign = 'right';
  ctx.fillText(state.muted ? 'SOUND OFF (M)' : 'SOUND ON (M)', 1246, 706);
}

function drawBanner(ctx, banner) {
  const w = 640, h = banner.sub ? 118 : 88;
  const x = (VIEW.width - w) / 2, y = 150;
  ctx.fillStyle = 'rgba(7,26,39,0.9)';
  roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 16); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f4f9fb';
  ctx.font = '800 36px Georgia, serif';
  ctx.fillText(banner.title, VIEW.width / 2, y + 52);
  if (banner.sub) {
    ctx.font = '600 19px system-ui, sans-serif';
    ctx.fillStyle = '#ffd166';
    ctx.fillText(banner.sub, VIEW.width / 2, y + 88);
  }
}
