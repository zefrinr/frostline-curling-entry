// All sound is synthesised with WebAudio: granite rumble, broom swish,
// stone clacks and a little arena chime. No audio files, no network.

let ctx = null;
let master = null;
let slideGain = null;
let sweepGain = null;
export let muted = false;

function ensure() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.8;
  master.connect(ctx.destination);
  // Looping filtered noise drives both the sliding rumble and the brooms.
  const len = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { const white = Math.random() * 2 - 1; last = (last + 0.04 * white) / 1.04; data[i] = last * 3.2; }
  const mkLoop = (freq, q) => {
    const src = ctx.createBufferSource(); src.buffer = buffer; src.loop = true;
    const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq; filter.Q.value = q;
    const gain = ctx.createGain(); gain.gain.value = 0;
    src.connect(filter); filter.connect(gain); gain.connect(master); src.start();
    return gain;
  };
  slideGain = mkLoop(240, 0.7);
  sweepGain = mkLoop(2600, 0.5);
  return true;
}

export function unlockAudio() { ensure(); }
export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.8;
  return muted;
}

/** Called every frame: rumble follows stone speed, swish follows sweeping. */
export function updateLoops(stoneSpeed, sweepAmount) {
  if (!ctx) return;
  const t = ctx.currentTime;
  slideGain.gain.setTargetAtTime(Math.min(0.34, stoneSpeed / 1400), t, 0.08);
  sweepGain.gain.setTargetAtTime(Math.min(0.30, sweepAmount * 0.34), t, 0.05);
}

function tone(freq, dur, type = 'sine', vol = 0.18, slideTo = null, delay = 0) {
  if (!ensure()) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator(); const gain = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain); gain.connect(master); osc.start(t); osc.stop(t + dur + 0.02);
}

export function playRelease() { tone(180, 0.22, 'triangle', 0.16, 90); }
export function playClack(strength) {
  const v = Math.min(0.5, 0.12 + strength / 900);
  tone(1900 + Math.random() * 500, 0.07, 'square', v * 0.35);
  tone(420, 0.12, 'triangle', v, 180);
}
export function playBoard() { tone(130, 0.18, 'triangle', 0.22, 70); }
export function playScore(points) {
  const base = [523, 659, 784, 1047];
  for (let i = 0; i < Math.min(4, 1 + points); i++) tone(base[i], 0.34, 'sine', 0.16, null, i * 0.11);
}
export function playBlank() { tone(392, 0.3, 'sine', 0.12); tone(330, 0.4, 'sine', 0.12, null, 0.16); }
export function playFanfare() {
  [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.42, 'triangle', 0.17, null, i * 0.15));
}
export function playClick() { tone(880, 0.05, 'sine', 0.08); }
