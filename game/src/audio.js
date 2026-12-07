// All sound is synthesised with WebAudio: whistle blasts, a boot thump, a
// keeper's glove smack and a rising crowd cheer built from filtered noise.
// Nothing loads from a file, and the context stays silent until first input.
export function createAudio() {
  let ctx = null;
  let muted = false;
  function ensure() {
    if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; } }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type, gain, when = 0, slideTo = 0) {
    const c = ensure(); if (!c || muted) return;
    const t = c.currentTime + when;
    const o = c.createOscillator(); const g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, gain, freq, when = 0) {
    const c = ensure(); if (!c || muted) return;
    const t = c.currentTime + when;
    const len = Math.max(1, (dur * c.sampleRate) | 0);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource(); src.buffer = buf;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8;
    const g = c.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f).connect(g).connect(c.destination); src.start(t); src.stop(t + dur + 0.02);
  }
  return {
    unlock() { ensure(); },
    setMuted(m) { muted = m; },
    whistle(long = false) { tone(2350, long ? 0.7 : 0.28, 'square', 0.05); noise(long ? 0.7 : 0.28, 0.03, 2400); },
    kick(power = 0.5) { tone(120, 0.09, 'sine', 0.16 * power + 0.05, 0, 45); noise(0.05, 0.05, 700); },
    save() { noise(0.12, 0.1, 500); tone(300, 0.1, 'triangle', 0.06, 0, 160); },
    goalCheer() {
      noise(1.4, 0.14, 900); noise(1.1, 0.1, 1400, 0.1);
      tone(523, 0.16, 'triangle', 0.05, 0); tone(659, 0.16, 'triangle', 0.05, 0.12);
      tone(784, 0.3, 'triangle', 0.06, 0.24); tone(1046, 0.42, 'triangle', 0.05, 0.4);
    },
    click() { tone(660, 0.05, 'sine', 0.04); },
  };
}
