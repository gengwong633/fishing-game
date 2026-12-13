// Every sound is synthesised with WebAudio — no audio files, nothing to
// load. The context is created on the first user gesture, and M (or the
// speaker corner) mutes the whole lake.

let ctx = null;
let master = null;
let muted = false;

export function audioReady() {
  return ctx !== null;
}

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

// Call from any pointer/key handler; safe to call repeatedly.
export function wakeAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
}

function tone(freqFrom, freqTo, seconds, type, gainPeak, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqFrom, t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), t0 + seconds);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(gainPeak, t0 + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
  osc.connect(gain).connect(master);
  osc.start(t0);
  osc.stop(t0 + seconds + 0.05);
}

function noise(seconds, filterFrom, filterTo, gainPeak, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const frames = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = 1.1;
  filter.frequency.setValueAtTime(filterFrom, t0);
  filter.frequency.exponentialRampToValueAtTime(Math.max(60, filterTo), t0 + seconds);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(gainPeak, t0 + seconds * 0.3);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
  src.connect(filter).connect(gain).connect(master);
  src.start(t0);
}

// The rod sweeping forward as the cast leaves.
export function castWhoosh() {
  noise(0.45, 500, 2400, 0.22);
}

// Bobber touching down.
export function plip() {
  tone(620, 210, 0.16, 'sine', 0.25);
  noise(0.12, 1800, 700, 0.08);
}

// A curious nibble — not the bite yet.
export function nibbleTick() {
  tone(880, 660, 0.07, 'triangle', 0.10);
}

// The real bite: two bright notes, unmistakable.
export function biteCue() {
  tone(1180, 1180, 0.11, 'triangle', 0.28);
  tone(1560, 1560, 0.16, 'triangle', 0.28, 0.1);
  noise(0.2, 900, 400, 0.14);
}

// One click of the reel handle.
export function reelClick() {
  noise(0.03, 3200, 2600, 0.10);
}

// Fish thrashing at the surface.
export function splash(big = false) {
  noise(big ? 0.5 : 0.28, 1400, 500, big ? 0.3 : 0.16);
}

// Line snapping under too much strain.
export function snapCrack() {
  noise(0.08, 4200, 900, 0.35);
  tone(300, 90, 0.3, 'sawtooth', 0.08, 0.03);
}

// It got away.
export function escapeSlip() {
  tone(520, 240, 0.35, 'sine', 0.14);
  noise(0.3, 1000, 450, 0.1, 0.05);
}

// Catch landed: a small rising chime, brighter for rarer fish.
export function catchChime(stars) {
  const base = 660 + stars * 60;
  tone(base, base, 0.14, 'triangle', 0.24);
  tone(base * 1.25, base * 1.25, 0.14, 'triangle', 0.24, 0.11);
  tone(base * 1.5, base * 1.5, 0.26, 'triangle', 0.26, 0.22);
  if (stars >= 4) tone(base * 2, base * 2, 0.4, 'sine', 0.2, 0.36);
}

// Coins changing hands at the shop.
export function coinClink() {
  tone(2100, 2100, 0.07, 'square', 0.06);
  tone(2800, 2800, 0.12, 'square', 0.06, 0.06);
}
