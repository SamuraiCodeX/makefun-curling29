// input.js — keyboard and mouse: mouse aims the skip's broom, hold-and-release
// sets the weight, A/D picks the turn (curl), Space or a fast mouse waggle in
// front of the stone sweeps. v2 keys: T arena, E match length, D AI level,
// P practice drills, 1-4 call the shot, N next drill, Esc menu, R restart,
// M mute, H help. Menu rows and called-shot chips are clickable too.

import { CALLED_CHIP_ROW, CALLED_SHOTS, MENU_PANEL, MENU_ROWS, SHEET, VIEW, clamp } from './config.js';
import { initAudio, toggleMute } from './audio.js';

export function attachInput(canvas, state, hooks) {
  function toGameCoords(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (VIEW.width / rect.width),
      y: (event.clientY - rect.top) * (VIEW.height / rect.height),
    };
  }

  // Returns true when the click hit a menu row or a called-shot chip, so the
  // same click never also starts charging a delivery.
  function handleClick(pos) {
    if (state.phase === 'menu') {
      for (const row of MENU_ROWS) {
        const top = row.id === 'start' ? row.y - 34 : row.y - 30;
        const height = row.id === 'start' ? 54 : 44;
        if (pos.x >= MENU_PANEL.x + 26 && pos.x <= MENU_PANEL.x + MENU_PANEL.w - 26
          && pos.y >= top && pos.y <= top + height) {
          hooks.action(row.id);
          return true;
        }
      }
      return true; // clicks elsewhere on the menu do nothing
    }
    if (state.mode !== 'drills' && (state.phase === 'aim' || state.phase === 'sliding')) {
      const { x, y, w, h, gap } = CALLED_CHIP_ROW;
      for (let i = 0; i < CALLED_SHOTS.length; i++) {
        const cx = x + i * (w + gap);
        if (pos.x >= cx && pos.x <= cx + w && pos.y >= y && pos.y <= y + h) {
          hooks.action(`call-${CALLED_SHOTS[i].id}`);
          return true;
        }
      }
    }
    return false;
  }

  canvas.addEventListener('mousemove', (event) => {
    const pos = toGameCoords(event);
    const now = performance.now();
    const dt = Math.max(now - state.mouseTime, 1);
    state.mouseSpeed = Math.hypot(pos.x - state.mouse.x, pos.y - state.mouse.y) / dt * 1000;
    state.mouse = pos;
    state.mouseTime = now;
    if (state.phase === 'aim') {
      state.aimAngle = clamp(
        Math.atan2(pos.y - SHEET.centerY, Math.max(pos.x - SHEET.hackX, 40)),
        -0.34, 0.34,
      );
    }
  });

  canvas.addEventListener('mousedown', (event) => {
    initAudio();
    const pos = toGameCoords(event);
    state.mouse = pos;
    if (handleClick(pos)) return;
    if (state.phase === 'aim') hooks.startCharge();
    if (state.phase === 'end-end' || state.phase === 'match-end'
      || state.phase === 'drill-result') hooks.advance();
  });

  window.addEventListener('mouseup', () => {
    if (state.charging) hooks.releaseCharge();
  });

  window.addEventListener('keydown', (event) => {
    initAudio();
    const key = event.key.toLowerCase();
    if (key === 'a' || key === 'arrowleft') state.curl = -1;
    if (key === 'd' || key === 'arrowright') {
      // D is both "out-turn" and the AI-level key: during a match it sets the
      // curl, on the menu it cycles the level. Shift+D cycles it anytime.
      if (state.phase === 'menu' || event.shiftKey) hooks.action('difficulty');
      else state.curl = 1;
    }
    if (key === ' ' || key === 'enter') {
      event.preventDefault();
      if (event.repeat) return;
      if (state.phase === 'menu') hooks.action('start');
      else if (state.phase === 'aim' && !state.charging) hooks.startCharge();
      else if (state.phase === 'end-end' || state.phase === 'match-end'
        || state.phase === 'drill-result') hooks.advance();
      else state.spaceHeld = true;
    }
    if (key === 't') hooks.action('arena');
    if (key === 'e') hooks.action('ends');
    if (key === 'p') hooks.action('drills');
    if (key === 'n') hooks.action('next-drill');
    if (key === 'escape' || key === 'q') hooks.action('menu');
    if (key >= '1' && key <= '4') {
      const shot = CALLED_SHOTS[Number(key) - 1];
      if (shot) hooks.action(`call-${shot.id}`);
    }
    if (key === 'r') hooks.restart();
    if (key === 'm') state.muted = toggleMute();
    if (key === 'h') state.showHelp = !state.showHelp;
  });

  window.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    if (key === ' ' || key === 'enter') {
      state.spaceHeld = false;
      if (state.charging) hooks.releaseCharge();
    }
  });

  canvas.addEventListener('touchstart', (event) => {
    initAudio();
    const touch = event.touches[0];
    const pos = toGameCoords(touch);
    state.mouse = pos;
    if (handleClick(pos)) { event.preventDefault(); return; }
    if (state.phase === 'aim') {
      state.aimAngle = clamp(
        Math.atan2(pos.y - SHEET.centerY, Math.max(pos.x - SHEET.hackX, 40)),
        -0.34, 0.34,
      );
      hooks.startCharge();
    }
    event.preventDefault();
  }, { passive: false });
  canvas.addEventListener('touchend', (event) => {
    if (state.charging) hooks.releaseCharge();
    event.preventDefault();
  }, { passive: false });
}

// Is the player sweeping right now? Space held, or the mouse waggling fast in
// front of their sliding stone — the classic broom scrub.
export function playerSweeping(state) {
  if (state.phase !== 'sliding' || !state.activeStone || state.activeStone.team !== 0) return false;
  if (state.spaceHeld) return true;
  const s = state.activeStone;
  const nearStone = Math.hypot(state.mouse.x - s.x, state.mouse.y - s.y) < 190;
  return nearStone && state.mouseSpeed > 620 && performance.now() - state.mouseTime < 140;
}
