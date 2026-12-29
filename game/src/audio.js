// Procedural arena sound with WebAudio: stone rumble, granite clack, broom scrub,
// crowd murmur and a cheer for a counting stone. No audio files, works offline.
let ctx = null;
let master = null;
let rumble = null;
let scrub = null;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  crowd();
}

function noiseBuffer() {
  const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

function crowd() {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(); src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = 420;
  const gain = ctx.createGain(); gain.gain.value = 0.018;
  src.connect(filter).connect(gain).connect(master);
  src.start();
}

function loopNoise(freq, type) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(); src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = type; filter.frequency.value = freq;
  const gain = ctx.createGain(); gain.gain.value = 0;
  src.connect(filter).connect(gain).connect(master);
  src.start();
  return gain;
}

export function setRumble(level) {
  if (!ctx) return;
  if (!rumble) rumble = loopNoise(180, 'lowpass');
  rumble.gain.setTargetAtTime(Math.min(0.22, level * 0.09), ctx.currentTime, 0.08);
}

export function setScrub(on) {
  if (!ctx) return;
  if (!scrub) scrub = loopNoise(2600, 'bandpass');
  scrub.gain.setTargetAtTime(on ? 0.05 : 0, ctx.currentTime, 0.05);
}

export function clack(strength = 1) {
  if (!ctx) return;
  const t = ctx.currentTime;
  for (const freq of [1900, 2700, 3600]) {
    const osc = ctx.createOscillator();
    osc.type = 'sine'; osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.11 * strength, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    osc.connect(gain).connect(master);
    osc.start(t); osc.stop(t + 0.18);
  }
}

export function cheer() {
  if (!ctx) return;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer();
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass'; filter.frequency.value = 900; filter.Q.value = 0.6;
  const gain = ctx.createGain();
  const t = ctx.currentTime;
  gain.gain.setValueAtTime(0.001, t);
  gain.gain.exponentialRampToValueAtTime(0.14, t + 0.25);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 1.6);
  src.connect(filter).connect(gain).connect(master);
  src.start(t); src.stop(t + 1.7);
}

export function whistle() {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  const t = ctx.currentTime;
  osc.frequency.setValueAtTime(2200, t);
  osc.frequency.linearRampToValueAtTime(2600, t + 0.12);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.05, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
  osc.connect(gain).connect(master);
  osc.start(t); osc.stop(t + 0.32);
}
