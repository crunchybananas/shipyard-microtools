// Synthesized sound and guarded storage, shared by the games. No audio files.

export const store = {
  get: key => { try { return localStorage.getItem(key); } catch { return null; } },
  set: (key, value) => { try { localStorage.setItem(key, value); } catch { /* storage is optional */ } },
};

/** Synthesized effects. Nothing is created until the first user gesture. */
export function createSound() {
  let ctx, out, hiss;
  let muted = store.get('arcade:muted') === '1';
  const ready = () => ctx?.state === 'running' && !muted;
  const envelope = (gain, at, dur, pan = 0) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(gain, at + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    if (pan) g.connect(new StereoPannerNode(ctx, { pan: Math.max(-1, Math.min(1, pan)) })).connect(out);
    else g.connect(out);
    return g;
  };
  return {
    get muted() { return muted; },
    toggle() { muted = !muted; store.set('arcade:muted', muted ? '1' : '0'); return muted; },
    unlock() {
      if (!ctx) {
        ctx = new AudioContext();
        out = ctx.createDynamicsCompressor();
        out.connect(ctx.destination);
        hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const data = hiss.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      }
      if (ctx.state === 'suspended') ctx.resume();
    },
    tone(from, to, dur, gain = 0.15, type = 'sine', delay = 0, pan = 0) {
      if (!ready()) return;
      const at = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(from, at);
      osc.frequency.exponentialRampToValueAtTime(to, at + dur);
      osc.connect(envelope(gain, at, dur, pan));
      osc.start(at);
      osc.stop(at + dur);
    },
    noise(freq, dur, gain = 0.15, q = 0.8, delay = 0, pan = 0) {
      if (!ready()) return;
      const at = ctx.currentTime + delay;
      const src = ctx.createBufferSource();
      const filter = ctx.createBiquadFilter();
      src.buffer = hiss;
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(freq, at);
      filter.frequency.exponentialRampToValueAtTime(freq * 0.4, at + dur);
      filter.Q.value = q;
      src.connect(filter).connect(envelope(gain, at, dur, pan));
      src.start(at, Math.random() * 0.5, dur);
    },
    /** A steady bed of filtered noise, such as wind or surf. Returns a function that sets its level. */
    bed(freq, q = 0.6) {
      if (!ctx) return () => {};
      const src = new AudioBufferSourceNode(ctx, { buffer: hiss, loop: true });
      const level = new GainNode(ctx, { gain: 0 });
      src.connect(new BiquadFilterNode(ctx, { type: 'bandpass', frequency: freq, Q: q })).connect(level).connect(out);
      src.start();
      return (gain, pitch = 1) => { level.gain.setTargetAtTime(muted ? 0 : gain, ctx.currentTime, 0.2); src.playbackRate.setTargetAtTime(pitch, ctx.currentTime, 0.2); };
    },
  };
}
