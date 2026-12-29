// input.js — keyboard and mouse: mouse aims the skip's broom, hold-and-release
// sets the weight, A/D picks the turn (curl), Space or a fast mouse waggle in
// front of the stone sweeps, R restarts, M mutes.

import { SHEET, VIEW, clamp } from './config.js';
import { initAudio, toggleMute } from './audio.js';

export function attachInput(canvas, state, hooks) {
  function toGameCoords(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (VIEW.width / rect.width),
      y: (event.clientY - rect.top) * (VIEW.height / rect.height),
    };
  }

  canvas.addEventListener('mousemove', (event) => {
    const pos = toGameCoords(event);
    const now = performance.now();
    const dt = Math.max(now - state.mouseTime, 1);
    const speed = Math.hypot(pos.x - state.mouse.x, pos.y - state.mouse.y) / dt * 1000;
    state.mouseSpeed = speed;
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
    state.mouse = toGameCoords(event);
    if (state.phase === 'aim') hooks.startCharge();
    if (state.phase === 'end-end' || state.phase === 'match-end') hooks.advance();
  });

  window.addEventListener('mouseup', () => {
    if (state.charging) hooks.releaseCharge();
  });

  window.addEventListener('keydown', (event) => {
    initAudio();
    const key = event.key.toLowerCase();
    if (key === 'a' || key === 'arrowleft') state.curl = -1;
    if (key === 'd' || key === 'arrowright') state.curl = 1;
    if (key === ' ' || key === 'enter') {
      event.preventDefault();
      if (event.repeat) return;
      if (state.phase === 'aim' && !state.charging) hooks.startCharge();
      else if (state.phase === 'end-end' || state.phase === 'match-end') hooks.advance();
      else state.spaceHeld = true;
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
    state.mouse = toGameCoords(touch);
    if (state.phase === 'aim') {
      state.aimAngle = clamp(
        Math.atan2(state.mouse.y - SHEET.centerY, Math.max(state.mouse.x - SHEET.hackX, 40)),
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
