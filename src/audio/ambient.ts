// Winter ambience synthesised with Web Audio — no audio files to download.
// Soft wind (filtered noise with slow gusts) + distant bells now and then,
// plus tiny UI sounds. Browsers only allow sound after a user gesture.

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let windGain: GainNode | null = null;
let bellTimer = 0;
let enabled = false;
let volume = 0.6;

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || (window as any).webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);

  // brown-ish noise loop for wind
  const len = ctx.sampleRate * 4;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    d[i] = last * 3.5;
  }
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 520;
  lp.Q.value = 0.7;
  windGain = ctx.createGain();
  windGain.gain.value = 0.35;
  // slow gusts move both loudness and brightness
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoAmt = ctx.createGain();
  lfoAmt.gain.value = 0.18;
  lfo.connect(lfoAmt).connect(windGain.gain);
  const lfo2 = ctx.createOscillator();
  lfo2.frequency.value = 0.045;
  const lfo2Amt = ctx.createGain();
  lfo2Amt.gain.value = 220;
  lfo2.connect(lfo2Amt).connect(lp.frequency);
  src.connect(lp).connect(windGain).connect(master);
  src.start();
  lfo.start();
  lfo2.start();
  return ctx;
}

function bell(freq: number, when = 0, gain = 0.08) {
  if (!ctx || !master) return;
  const t = ctx.currentTime + when;
  // a few inharmonic partials make a small church/sleigh bell
  [1, 2.76, 5.4, 8.93].forEach((m, i) => {
    const o = ctx!.createOscillator();
    const g = ctx!.createGain();
    o.type = 'sine';
    o.frequency.value = freq * m;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain / (i + 1), t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.8 / (i + 1));
    o.connect(g).connect(master!);
    o.start(t);
    o.stop(t + 3);
  });
}

function scheduleBells() {
  window.clearTimeout(bellTimer);
  if (!enabled) return;
  bellTimer = window.setTimeout(() => {
    const notes = [784, 988, 1175, 1319, 1568];
    const n = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) bell(notes[Math.floor(Math.random() * notes.length)], i * 0.32, 0.05);
    scheduleBells();
  }, 9000 + Math.random() * 14000);
}

export function setSound(on: boolean, vol = volume) {
  volume = vol;
  enabled = on;
  if (!on) engOn = false;
  if (on) ensure();
  if (!ctx || !master) return;
  if (on && ctx.state === 'suspended') ctx.resume();
  master.gain.cancelScheduledValues(ctx.currentTime);
  master.gain.linearRampToValueAtTime(on ? volume : 0, ctx.currentTime + 0.6);
  scheduleBells();
}

export function sfx(kind: 'click' | 'on' | 'off' | 'pop' | 'crunch' | 'chop' | 'thud' | 'whistle' | 'splat') {
  if (!enabled || !ctx) return;
  if (kind === 'click') bell(1760, 0, 0.03);
  if (kind === 'on') { bell(1175, 0, 0.05); bell(1568, 0.12, 0.05); }
  if (kind === 'off') bell(659, 0, 0.04);
  if (kind === 'pop') bell(2093, 0, 0.035);
  if (kind === 'crunch') crunch();
  if (kind === 'splat') crunch(0.07, 1200);
  if (kind === 'chop') { thump(180, 0.09, 0.08); crunch(0.05, 2600); }
  if (kind === 'thud') { thump(70, 0.35, 0.16); crunch(0.1, 900); }
  if (kind === 'whistle') whistle();
}

function thump(freq: number, len: number, vol: number) {
  if (!ctx || !master) return;
  const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * 0.5, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(g).connect(master); o.start(t); o.stop(t + len + 0.05);
}

// A distant steam whistle: two soft detuned tones that swell and fade.
function whistle() {
  if (!ctx || !master) return;
  const t = ctx.currentTime, g = ctx.createGain(), f = ctx.createBiquadFilter();
  f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 1.2;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05, t + 0.15); g.gain.setValueAtTime(0.05, t + 0.7); g.gain.linearRampToValueAtTime(0, t + 1.1);
  for (const fr of [587, 740, 880]) { const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = fr; o.connect(f); o.start(t); o.stop(t + 1.2); }
  f.connect(g).connect(master);
}

// Tractor engine: a low pulsing hum, only while sound is on and the tractor drives.
let eng: { o: OscillatorNode; g: GainNode; lfo: OscillatorNode } | null = null;
let engOn = false;
export function engine(on: boolean, level: number) {
  const want = on && enabled;
  if (want === engOn) return;
  engOn = want;
  if (!ctx || !master) return;
  if (want && !eng) {
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 52;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260;
    const g = ctx.createGain(); g.gain.value = 0;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 11;
    const la = ctx.createGain(); la.gain.value = 0.02;
    lfo.connect(la).connect(g.gain);
    o.connect(f).connect(g).connect(master);
    o.start(); lfo.start();
    eng = { o, g, lfo };
  }
  if (eng) eng.g.gain.linearRampToValueAtTime(want ? 0.06 * level : 0, ctx.currentTime + 0.8);
}

function crunch(vol = 0.12, band = 1800) {
  if (!ctx || !master) return;
  const len = ctx.sampleRate * 0.18;
  const b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
  const s = ctx.createBufferSource(); s.buffer = b;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = band; f.Q.value = 0.8;
  const g = ctx.createGain(); g.gain.value = vol;
  s.connect(f).connect(g).connect(master); s.start();
}
