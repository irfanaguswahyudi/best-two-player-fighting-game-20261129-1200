// Synthesised WebAudio only — no audio files, no network.
// Every sound is an oscillator and/or filtered noise burst built here.
// The context is created lazily on the first user gesture; in ?shot= mode
// (no gesture) every call is a silent no-op, so screenshots stay quiet.
let ctx = null;
let master = null;
let muted = false;

export function unlockAudio() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') void ctx.resume();
  } catch { /* audio is optional */ }
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.35;
  return muted;
}

function tone(freq, dur, type, vol, slideTo) {
  if (!ctx || !master || muted) return;
  try {
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  } catch { /* ignore */ }
}

function noise(dur, vol, filterFreq, type = 'lowpass') {
  if (!ctx || !master || muted) return;
  try {
    const t = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = filterFreq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t);
  } catch { /* ignore */ }
}

export const sfx = {
  jab() { tone(180, 0.08, 'square', 0.25, 90); noise(0.06, 0.2, 1200); },
  cross() { tone(140, 0.12, 'square', 0.3, 70); noise(0.09, 0.28, 900); },
  kick() { tone(110, 0.16, 'sawtooth', 0.32, 50); noise(0.12, 0.3, 700); },
  block() { tone(900, 0.06, 'triangle', 0.2, 700); noise(0.05, 0.15, 3000, 'highpass'); },
  whiff() { noise(0.08, 0.12, 1800, 'bandpass'); },
  special() { tone(60, 0.5, 'sawtooth', 0.4, 400); tone(1200, 0.4, 'sine', 0.15, 2400); noise(0.4, 0.3, 2500); },
  ko() { tone(55, 0.7, 'sine', 0.5, 30); noise(0.5, 0.4, 400); },
  bell() { tone(880, 0.5, 'sine', 0.3); tone(1318, 0.4, 'sine', 0.18); },
  roundWin() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'triangle', 0.25), i * 90)); },
  jump() { tone(300, 0.12, 'sine', 0.12, 520); },
  land() { noise(0.07, 0.18, 500); },
};
