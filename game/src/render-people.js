// render-people.js — the curlers themselves: two sweepers per team who run
// alongside the sliding stone and scrub in front of it, plus each skip standing
// in the house calling the line. Upright broadcast-style figures (head, jacket,
// legs, broom) so they read clearly against the top-down sheet.

import { HOUSE, SHEET, STONE_R, TEAMS, clamp } from './config.js';
import { roundRect } from './render-sheet.js';

// One figure per role; skin/hair vary so the four sweepers are individuals.
const CAST = {
  0: [
    { skin: '#f2c49b', hair: '#4a2c1a', pants: '#2e3440' },
    { skin: '#c98a5e', hair: '#191410', pants: '#3a2e3a' },
  ],
  1: [
    { skin: '#f6d3ae', hair: '#b5772e', pants: '#24343a' },
    { skin: '#8a5a3b', hair: '#0f0d0c', pants: '#2c2c34' },
  ],
};
const SKIP_CAST = {
  0: { skin: '#e8b48c', hair: '#6b3a22', pants: '#2e3440' },
  1: { skin: '#d9a06b', hair: '#2a2a30', pants: '#24343a' },
};

// Draw one curler standing on the ice at (x, y) — y is the feet. `lean` tilts
// the body into the run, `stride` (-1..1) swings the legs, `broom` is
// 'sweep' (head down scrubbing), 'carry' (held up) or 'point' (skip's call).
// `scrub` is the sideways broom-head offset while sweeping.
function drawCurler(ctx, x, y, team, cast, pose) {
  const t = TEAMS[team];
  const bob = Math.abs(pose.stride) * 2.2;
  ctx.save();
  ctx.translate(x, y);
  // Reflection smeared on the polished ice below the feet: jacket colour and
  // head flipped and faded, broken up like real ice glare.
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.scale(1, -0.62);
  ctx.fillStyle = t.color;
  roundRect(ctx, -11, -52, 22, 29, 8); ctx.fill();
  ctx.fillStyle = cast.skin;
  ctx.beginPath(); ctx.arc(0, -62, 9.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = cast.pants;
  roundRect(ctx, -9, -26, 18, 24, 6); ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  for (let i = 0; i < 3; i++) ctx.fillRect(-14 + i * 3, 6 + i * 9, 26 - i * 5, 2.2);
  // Shadow on the ice.
  ctx.beginPath();
  ctx.ellipse(2, 2, 17, 5.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(20,50,70,0.34)'; ctx.fill();
  ctx.rotate(pose.lean);
  ctx.translate(0, -bob);

  // Legs: dark trousers, shoes sliding on the ice, scissoring with the stride.
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    const swing = pose.stride * side * 9;
    // Dark outline pass under the trouser leg, then the leg itself.
    ctx.strokeStyle = 'rgba(12,26,36,0.85)'; ctx.lineWidth = 9.5;
    ctx.beginPath();
    ctx.moveTo(side * 4, -26);
    ctx.lineTo(side * 5 + swing * 0.5, -13);
    ctx.lineTo(side * 5 + swing, -2);
    ctx.stroke();
    ctx.strokeStyle = cast.pants; ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(side * 4, -26);
    ctx.lineTo(side * 5 + swing * 0.5, -13);
    ctx.lineTo(side * 5 + swing, -2);
    ctx.stroke();
    ctx.fillStyle = '#f4f6f8';
    roundRect(ctx, side * 5 + swing - 3, -5, 13, 5, 2.5); ctx.fill();
    ctx.strokeStyle = 'rgba(20,40,55,0.5)'; ctx.lineWidth = 1;
    roundRect(ctx, side * 5 + swing - 3, -5, 13, 5, 2.5); ctx.stroke();
  }

  // Torso: team jacket with a light chest stripe and collar.
  const jacket = ctx.createLinearGradient(0, -52, 0, -24);
  jacket.addColorStop(0, t.color); jacket.addColorStop(1, t.dark);
  ctx.fillStyle = jacket;
  roundRect(ctx, -11, -52, 22, 29, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(12,26,36,0.9)'; ctx.lineWidth = 2.1;
  roundRect(ctx, -11, -52, 22, 29, 8); ctx.stroke();
  // Side shade + chest stripe + team crest, so the jacket reads as kit.
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  roundRect(ctx, 4, -52, 7, 29, 6); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.fillRect(-11, -40, 22, 4);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(0, -46.5, 4.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = t.dark;
  ctx.font = '800 7px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(t.short[0], 0, -44.2);
  // Scarf in the team light colour, tail fluttering with the stride.
  ctx.fillStyle = t.light;
  roundRect(ctx, -8, -55.5, 16, 5, 2.5); ctx.fill();
  ctx.strokeStyle = 'rgba(12,26,36,0.55)'; ctx.lineWidth = 1;
  roundRect(ctx, -8, -55.5, 16, 5, 2.5); ctx.stroke();
  ctx.fillStyle = t.light;
  ctx.beginPath();
  ctx.moveTo(-8, -52);
  ctx.quadraticCurveTo(-16 - Math.abs(pose.stride) * 5, -46, -13 - Math.abs(pose.stride) * 7, -38);
  ctx.lineTo(-7, -40);
  ctx.closePath(); ctx.fill();

  // Head: skin, hair cap in team colours, simple determined face.
  ctx.beginPath(); ctx.arc(0, -62, 9.5, 0, Math.PI * 2);
  ctx.fillStyle = cast.skin; ctx.fill();
  ctx.strokeStyle = 'rgba(12,26,36,0.85)'; ctx.lineWidth = 1.7; ctx.stroke();
  // Rosy cold cheeks.
  ctx.fillStyle = 'rgba(240,120,100,0.35)';
  ctx.beginPath(); ctx.arc(-6, -58, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(6, -58, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(0, -64.5, 9.5, Math.PI * 1.02, Math.PI * 1.98);
  ctx.closePath(); ctx.fillStyle = cast.hair; ctx.fill();
  ctx.fillStyle = t.dark;
  roundRect(ctx, -10, -71, 20, 5, 2.5); ctx.fill();          // cap band
  ctx.strokeStyle = 'rgba(12,26,36,0.7)'; ctx.lineWidth = 1;
  roundRect(ctx, -10, -71, 20, 5, 2.5); ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(0, -68.5, 2.1, 0, Math.PI * 2); ctx.fill(); // cap badge
  ctx.fillStyle = '#22303a';
  ctx.beginPath(); ctx.arc(-3.4, -61, 1.3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(3.4, -61, 1.3, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(90,45,30,0.8)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(0, -56.5, 3, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();

  drawArmsAndBroom(ctx, team, cast, pose);
  ctx.restore();
}

function drawArmsAndBroom(ctx, team, cast, pose) {
  const t = TEAMS[team];
  ctx.lineCap = 'round';
  if (pose.broom === 'sweep') {
    // Both hands on the shaft, broom head well ahead of the feet scrubbing
    // the ice in front of the stone, snow chips flying off the bristles.
    const hx = 40 + pose.scrub, hy = -2;
    ctx.strokeStyle = 'rgba(12,26,36,0.85)'; ctx.lineWidth = 8.6;
    ctx.beginPath(); ctx.moveTo(9, -48); ctx.lineTo(22, -33); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-9, -48); ctx.lineTo(13, -29); ctx.stroke();
    ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 4.4;
    ctx.beginPath(); ctx.moveTo(2, -46); ctx.lineTo(hx, hy - 6); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,235,200,0.55)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(4, -47); ctx.lineTo(hx - 2, hy - 8); ctx.stroke();
    ctx.strokeStyle = t.dark; ctx.lineWidth = 6.5;
    ctx.beginPath(); ctx.moveTo(9, -48); ctx.lineTo(22, -33); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-9, -48); ctx.lineTo(13, -29); ctx.stroke();
    ctx.fillStyle = cast.skin;
    ctx.beginPath(); ctx.arc(22, -33, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(13, -29, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(12,26,36,0.6)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(22, -33, 3.6, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(13, -29, 3.6, 0, Math.PI * 2); ctx.stroke();
    // Snow spray kicked sideways off the scrubbing head.
    const spray = pose.spray || 0;
    if (spray > 0.05) {
      for (let i = 0; i < 14; i++) {
        const ph = (pose.time * 2.6 + i * 0.618) % 1;
        const dir = i % 2 ? 1 : -1;
        const sx = hx + Math.sin(i * 2.7) * 13 + dir * ph * 20;
        const sy = hy + 2 - Math.sin(ph * Math.PI) * (7 + (i % 4) * 3.4);
        ctx.fillStyle = `rgba(255,255,255,${(1 - ph) * 0.9 * spray})`;
        ctx.beginPath(); ctx.arc(sx, sy, 1.3 + (i % 3) * 0.8, 0, Math.PI * 2); ctx.fill();
      }
      // Polished sheen patch under the broom head.
      ctx.fillStyle = `rgba(255,255,255,${0.30 * spray})`;
      ctx.beginPath(); ctx.ellipse(hx, hy + 3, 24, 6.5, 0, 0, Math.PI * 2); ctx.fill();
    }
    // Broom head: team block with pale bristles biting the ice.
    ctx.save(); ctx.translate(hx, hy - 4); ctx.rotate(0.12);
    ctx.fillStyle = t.dark;
    roundRect(ctx, -18, -6.5, 36, 9.5, 4); ctx.fill();
    ctx.strokeStyle = 'rgba(12,26,36,0.85)'; ctx.lineWidth = 1.6;
    roundRect(ctx, -18, -6.5, 36, 9.5, 4); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    roundRect(ctx, -18, -6.5, 36, 3, 1.5); ctx.fill();
    ctx.strokeStyle = 'rgba(245,228,180,0.98)'; ctx.lineWidth = 2.2;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath(); ctx.moveTo(i * 4.8, 3); ctx.lineTo(i * 4.8 + 3, 10); ctx.stroke();
    }
    ctx.restore();
  } else if (pose.broom === 'point') {
    // Skip: broom planted upright, free arm raised calling the line.
    ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(15, -58); ctx.lineTo(19, -4); ctx.stroke();
    ctx.fillStyle = t.dark;
    roundRect(ctx, 4, -10, 30, 8, 4); ctx.fill();
    ctx.strokeStyle = 'rgba(245,228,180,0.95)'; ctx.lineWidth = 2;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath(); ctx.moveTo(19 + i * 4.2, -2); ctx.lineTo(19 + i * 4.2 + 2, 3); ctx.stroke();
    }
    ctx.strokeStyle = t.dark; ctx.lineWidth = 6.5;
    ctx.beginPath(); ctx.moveTo(9, -48); ctx.lineTo(15, -40); ctx.stroke();
    const raise = pose.calling ? -66 : -34;
    ctx.beginPath(); ctx.moveTo(-9, -48); ctx.lineTo(-19, raise); ctx.stroke();
    ctx.fillStyle = cast.skin;
    ctx.beginPath(); ctx.arc(-19, raise, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(15, -40, 3.4, 0, Math.PI * 2); ctx.fill();
  } else {
    // Carrying the broom across the body while jogging back / waiting.
    ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-16, -30); ctx.lineTo(24, -52); ctx.stroke();
    ctx.fillStyle = t.dark;
    roundRect(ctx, 18, -60, 26, 8, 4); ctx.fill();
    ctx.strokeStyle = 'rgba(245,228,180,0.9)'; ctx.lineWidth = 2;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.moveTo(31 + i * 4.6, -52); ctx.lineTo(31 + i * 4.6 + 2, -46); ctx.stroke();
    }
    ctx.strokeStyle = t.dark; ctx.lineWidth = 6.5;
    ctx.beginPath(); ctx.moveTo(9, -48); ctx.lineTo(14, -44); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-9, -48); ctx.lineTo(-6, -36); ctx.stroke();
    ctx.fillStyle = cast.skin;
    ctx.beginPath(); ctx.arc(14, -44, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(-6, -36, 3.4, 0, Math.PI * 2); ctx.fill();
  }
}

// Where each sweeper stands. The throwing team's pair runs with the stone
// (ahead of it, brooms down while sweeping); the other pair waits by the house
// boards. In the menu / staged cover they pose mid-sheet beside a stone.
function sweeperSpots(state, team) {
  const stone = state.activeStone;
  const mine = stone && stone.team === team && state.phase === 'sliding';
  if (mine) {
    const speed = Math.hypot(stone.vx, stone.vy) || 1;
    const ux = stone.vx / speed, uy = stone.vy / speed;
    return [-1, 1].map((side) => ({
      // Level with the stone, a stride to each side, so the broom heads land
      // on the ice directly in front of the granite.
      x: clamp(stone.x + ux * 2 - uy * side * 50, SHEET.left + 24, SHEET.right - 24),
      y: clamp(stone.y + uy * 2 + ux * side * 50 + 30, SHEET.top + 76, SHEET.bottom - 4),
      running: speed > 24,
    }));
  }
  if (state.phase === 'menu' || state.shotMode === 1) {
    // Posed for the cover: Coral pair sweeping a stone into the house.
    if (team === 0) return [{ x: 748, y: 318, running: true }, { x: 748, y: 424, running: true }];
    return [{ x: 918, y: 196, running: false }, { x: 962, y: 560, running: false }];
  }
  // Waiting: throwing team by the hack, defenders flanking the house.
  if (team === state.turn) {
    return [{ x: SHEET.hackX - 42, y: SHEET.centerY - 70, running: false },
      { x: SHEET.hackX - 42, y: SHEET.centerY + 110, running: false }];
  }
  return [{ x: HOUSE.x - 178, y: HOUSE.y - 168, running: false },
    { x: HOUSE.x - 178, y: HOUSE.y + 196, running: false }];
}

export function drawPeople(ctx, state) {
  const sweepingNow = state.sweeping && state.activeStone;
  // Skips first (behind the house), then sweepers, so runners overlap the ice.
  for (const team of [0, 1]) drawSkip(ctx, state, team);
  for (const team of [1, 0]) {
    const spots = sweeperSpots(state, team);
    spots.forEach((spot, i) => {
      const active = sweepingNow && state.activeStone.team === team;
      const posed = state.shotMode === 1 && team === 0;
      const scrubbing = active || posed;
      const stride = spot.running
        ? Math.sin(state.time * 11 + i * 2.4 + team) : Math.sin(state.time * 1.6 + i * 2) * 0.12;
      drawCurler(ctx, spot.x, spot.y, team, CAST[team][i], {
        lean: scrubbing ? 0.23 : spot.running ? 0.16 : 0.03,
        stride,
        broom: scrubbing ? 'sweep' : 'carry',
        scrub: Math.sin(state.time * 30 + i * 1.7) * 11,
        time: state.time + i * 0.37,
        spray: scrubbing ? Math.max(state.sweepIntensity || 0, posed ? 0.9 : 0) : 0,
      });
    });
  }
  if (sweepingNow || state.shotMode === 1) {
    const stone = state.activeStone;
    const label = !stone || stone.team === 0 ? 'SWEEP! HARD!' : 'TEAL SWEEPS!';
    const x = stone ? stone.x - 78 : 790;
    const y = stone ? Math.max(stone.y - 104, SHEET.top + 34) : 268;
    ctx.font = '800 29px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(10,35,50,0.88)'; ctx.lineWidth = 6;
    ctx.strokeText(label, x, y);
    ctx.fillStyle = '#ffd166';
    ctx.fillText(label, x, y);
  }
}

function drawSkip(ctx, state, team) {
  // Skips stand behind the house on opposite sides, broom planted on the line.
  const x = HOUSE.x + 128;
  const y = team === 0 ? HOUSE.y - 132 : HOUSE.y + 196;
  const calling = state.sweeping && state.activeStone && state.activeStone.team === team;
  const aiming = (state.phase === 'aim' || state.phase === 'ai-wait') && state.turn === team;
  drawCurler(ctx, x, y, team, SKIP_CAST[team], {
    lean: 0.02, stride: Math.sin(state.time * 1.4 + team * 2) * 0.1,
    broom: 'point', calling: calling || aiming,
  });
  // Name tag so the judge can tell who is who.
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const label = `${TEAMS[team].name.toUpperCase()} SKIP`;
  const w = ctx.measureText(label).width + 14;
  ctx.fillStyle = 'rgba(7,26,39,0.82)';
  roundRect(ctx, x - w / 2, y + 6, w, 19, 9); ctx.fill();
  ctx.fillStyle = TEAMS[team].light;
  ctx.fillText(label, x, y + 20);
  if (calling || aiming) {
    // Speech bubble with the call.
    const text = calling ? 'HARD! HARD!' : 'Line is good…';
    ctx.font = '800 15px system-ui, sans-serif';
    const bw = ctx.measureText(text).width + 22;
    const bx = clamp(x - bw - 6, SHEET.left + 4, SHEET.right - bw - 4);
    const by = y - 104;
    ctx.fillStyle = 'rgba(255,251,240,0.96)';
    roundRect(ctx, bx, by, bw, 30, 12); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(bx + bw - 18, by + 28); ctx.lineTo(bx + bw - 4, by + 28);
    ctx.lineTo(bx + bw + 2, by + 40); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#22303a';
    ctx.fillText(text, bx + bw / 2, by + 20);
  }
}

export { STONE_R };
