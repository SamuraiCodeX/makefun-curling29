// audio.js — all sound is synthesized with WebAudio: the rumble of a sliding
// stone, granite clicks on collision, brush swishes while sweeping, and little
// chimes for scoring. No audio files, starts on the first interaction.

let ctx = null;
let master = null;
let slideNodes = null;
let sweepNodes = null;
let muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export function isMuted() { return muted; }

function noiseBuffer(seconds) {
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

// Looping low rumble while a stone slides; gain follows its speed.
export function setSlideSound(speed) {
  if (!ctx) return;
  if (speed > 12 && !slideNodes) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(1.6); src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 240;
    const gain = ctx.createGain(); gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(master);
    src.start();
    slideNodes = { src, gain, filter };
  }
  if (slideNodes) {
    const target = Math.min(0.22, speed / 2600);
    slideNodes.gain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
    slideNodes.filter.frequency.setTargetAtTime(160 + speed * 0.55, ctx.currentTime, 0.1);
    if (speed <= 12) {
      const nodes = slideNodes; slideNodes = null;
      nodes.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.06);
      setTimeout(() => { try { nodes.src.stop(); } catch (e) { /* already stopped */ } }, 320);
    }
  }
}

// Brushing: brighter swishing noise while sweeping is active.
export function setSweepSound(active) {
  if (!ctx) return;
  if (active && !sweepNodes) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(1.2); src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = 1900; filter.Q.value = 0.7;
    const gain = ctx.createGain(); gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(master);
    src.start();
    sweepNodes = { src, gain };
  }
  if (sweepNodes) {
    sweepNodes.gain.gain.setTargetAtTime(active ? 0.13 : 0, ctx.currentTime, 0.05);
    if (!active) {
      const nodes = sweepNodes; sweepNodes = null;
      setTimeout(() => { try { nodes.src.stop(); } catch (e) { /* already stopped */ } }, 260);
    }
  }
}

// Granite click when stones collide; strength 0..1.
export function playClick(strength) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(1750 + strength * 900, t);
  osc.frequency.exponentialRampToValueAtTime(620, t + 0.07);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.05 + strength * 0.3, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
  osc.connect(gain).connect(master);
  osc.start(t); osc.stop(t + 0.13);
}

export function playRelease() {
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(320, t);
  osc.frequency.exponentialRampToValueAtTime(180, t + 0.16);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.12, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
  osc.connect(gain).connect(master);
  osc.start(t); osc.stop(t + 0.2);
}

// Short two-note chime; rising for Coral points, falling for Teal.
export function playScore(team) {
  if (!ctx) return;
  const notes = team === 0 ? [659, 880] : [523, 392];
  notes.forEach((freq, i) => {
    const t = ctx.currentTime + i * 0.14;
    const osc = ctx.createOscillator();
    osc.type = 'sine'; osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
    osc.connect(gain).connect(master);
    osc.start(t); osc.stop(t + 0.36);
  });
}
