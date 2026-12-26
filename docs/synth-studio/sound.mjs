// Turns notes into sound, on any audio context, so that the export is made by exactly what you hear.
import { VOICES, WAVES, frequency, soundsAt } from './song.mjs';

const curve = amount => Float32Array.from({ length: 513 }, (_, i) => { const x = i / 256 - 1, k = 1 + amount * 14; return Math.tanh(x * k) / Math.tanh(k); });

export class Rig {
  constructor(ctx) {
    this.ctx = ctx;
    this.sounding = new Set();
    const gain = (value, ...to) => { const node = ctx.createGain(); node.gain.value = value; to.forEach(next => node.connect(next)); return node; };
    this.scope = ctx.createAnalyser();
    this.scope.fftSize = 2048;
    this.scope.connect(ctx.destination);
    const limiter = new DynamicsCompressorNode(ctx, { threshold: -9, knee: 6, ratio: 16, attack: .002, release: .12 });
    limiter.connect(gain(.72, this.scope));
    this.master = gain(.8, limiter);

    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    this.noise.getChannelData(0).forEach((_, i, data) => { data[i] = Math.random() * 2 - 1; });
    const room = ctx.createConvolver(), tail = ctx.createBuffer(2, ctx.sampleRate * 2.2, ctx.sampleRate);
    for (const side of [0, 1]) tail.getChannelData(side).forEach((_, i, data) => { data[i] = (Math.random() * 2 - 1) * Math.exp(-3.2 * i / ctx.sampleRate); });
    room.buffer = tail;
    room.connect(gain(.8, this.master));
    this.echo = new DelayNode(ctx, { maxDelayTime: 2 });
    const dull = new BiquadFilterNode(ctx, { frequency: 2600 }), back = gain(.42, this.echo);
    this.echo.connect(dull).connect(back);
    dull.connect(this.master);

    this.voices = Object.fromEntries(VOICES.map(name => {
      const level = gain(.7, this.master), grit = ctx.createWaveShaper(), input = gain(.32, grit), sway = ctx.createOscillator();
      const echo = gain(0, this.echo), hall = gain(0, room), vibrato = gain(0), wah = gain(0);
      grit.oversample = '2x';
      grit.connect(level);
      level.connect(echo);
      level.connect(hall);
      sway.connect(vibrato);
      sway.connect(wah);
      sway.start();
      return [name, { level, grit, input, sway, echo, hall, vibrato, wah }];
    }));
    this.beat = gain(.9, this.master);
  }

  /** Takes on a song's settings. Notes already sounding follow the parts that are shared. */
  set(song) {
    const now = this.ctx.currentTime, to = (param, value) => { if (param.value !== value) param.setTargetAtTime(value, now, .015); };
    this.song = song;
    to(this.master.gain, song.volume);
    to(this.echo.delayTime, 45 / song.tempo);
    for (const [name, voice] of Object.entries(this.voices)) {
      const patch = song.voices[name];
      if (voice.drive !== patch.drive) { voice.drive = patch.drive; voice.grit.curve = patch.drive ? curve(patch.drive) : null; }
      to(voice.level.gain, patch.level * (1 - patch.drive * .45));
      to(voice.echo.gain, patch.echo);
      to(voice.hall.gain, patch.room * .5);
      to(voice.sway.frequency, patch.wobble);
      to(voice.vibrato.gain, patch.vibrato * 100);
      to(voice.wah.gain, patch.wah * 2400);
    }
  }

  /** Starts a note. Give its length, or keep the function it returns and call that to let go. */
  note(name, midi, at, seconds = null) {
    const { ctx } = this, voice = this.voices[name], patch = this.song.voices[name], { attack, decay, sustain, release, sweep } = patch;
    const amp = new GainNode(ctx, { gain: 0 }), filter = new BiquadFilterNode(ctx, { frequency: patch.cutoff, Q: patch.resonance });
    amp.gain.setTargetAtTime(1, at, attack / 4);
    amp.gain.setTargetAtTime(sustain, at + attack, decay / 3);
    if (sweep) { filter.detune.setTargetAtTime(sweep * 1200, at, attack / 4); filter.detune.setTargetAtTime(0, at + attack, decay / 3); }
    voice.wah.connect(filter.detune);
    const sources = (patch.spread ? [-1, 1] : [0]).map(side => {
      const source = new OscillatorNode(ctx, { type: WAVES.includes(patch.wave) ? patch.wave : 'sine', frequency: frequency(midi), detune: side * patch.spread / 2 });
      voice.vibrato.connect(source.detune);
      source.connect(filter);
      source.start(at);
      return source;
    });
    filter.connect(amp).connect(voice.input);
    let ending = Infinity;
    const off = when => {
      if (when >= ending) return;
      ending = when;
      amp.gain.cancelScheduledValues(when);
      amp.gain.setTargetAtTime(0, when, release / 4);
      sources.forEach(source => source.stop(when + release * 1.6 + .05));
    };
    this.sounding.add(off);
    sources[0].onended = () => { this.sounding.delete(off); voice.wah.disconnect(filter.detune); sources.forEach(source => voice.vibrato.disconnect(source.detune)); amp.disconnect(); };
    if (seconds) off(at + seconds);
    return off;
  }
  hush() { for (const off of this.sounding) off(this.ctx.currentTime); }

  /** A burst that dies away: either a falling tone or filtered noise. */
  #hit(at, loud, fade, { from, to = from, bend = .08, wave = 'sine', type, tone, q = 1, delay = 0 }) {
    const { ctx } = this, start = at + delay, amp = new GainNode(ctx, { gain: 0 }), source = from ? new OscillatorNode(ctx, { type: wave }) : new AudioBufferSourceNode(ctx, { buffer: this.noise, loop: true });
    amp.gain.setValueAtTime(loud, start);
    amp.gain.exponentialRampToValueAtTime(.001, start + fade);
    if (from) { source.frequency.setValueAtTime(from, start); source.frequency.exponentialRampToValueAtTime(to, start + bend); source.connect(amp); }
    else source.connect(new BiquadFilterNode(ctx, { type, frequency: tone, Q: q })).connect(amp);
    amp.connect(this.beat);
    source.start(start, ...from ? [] : [Math.random() * .5]);
    source.stop(start + fade + .02);
  }
  drum(kind, at, loud) {
    const hit = (level, fade, shape) => this.#hit(at, level * loud, fade, shape);
    [
      () => { hit(.95, .38, { from: 150, to: 44, bend: .09 }); hit(.2, .02, { from: 900, to: 200, bend: .02, wave: 'square' }); },
      () => { hit(.5, .17, { type: 'highpass', tone: 1400 }); hit(.45, .11, { from: 260, to: 160, wave: 'triangle' }); },
      () => { for (const delay of [0, .011, .023]) hit(.5, .04, { type: 'bandpass', tone: 1500, q: 2, delay }); hit(.55, .16, { type: 'bandpass', tone: 1250, q: 1.4, delay: .03 }); },
      () => hit(.42, .05, { type: 'highpass', tone: 7500 }),
      () => hit(.36, .3, { type: 'highpass', tone: 6800 }),
      () => { hit(.6, .26, { from: 210, to: 105, bend: .12 }); hit(.08, .03, { type: 'lowpass', tone: 2500 }); },
    ][kind]();
  }
  /** Schedules everything that starts on one step. */
  step(pattern, step, at) {
    const { delay, notes, hits } = soundsAt(this.song, pattern, step);
    for (const { voice, midi, seconds } of notes) this.note(voice, midi, at + delay, seconds);
    for (const { drum, loud } of hits) this.drum(drum, at + delay, loud);
  }
}

/** Plays patterns through without speakers and returns the recording. */
export async function render(song, patterns, sampleRate = 44100) {
  const step = 15 / song.tempo, tail = 2.5, ctx = new OfflineAudioContext(2, Math.ceil((patterns.length * 16 * step + tail) * sampleRate), sampleRate), rig = new Rig(ctx);
  rig.set(song);
  patterns.forEach((pattern, bar) => { for (let s = 0; s < 16; s++) rig.step(pattern, s, .02 + (bar * 16 + s) * step); });
  return ctx.startRendering();
}

/** A 16-bit stereo WAV file. */
export function wav(buffer) {
  const sides = [0, 1].map(i => buffer.getChannelData(i)), size = buffer.length * 4, view = new DataView(new ArrayBuffer(44 + size));
  const text = (at, words) => [...words].forEach((c, i) => view.setUint8(at + i, c.charCodeAt()));
  text(0, 'RIFF'); view.setUint32(4, 36 + size, true); text(8, 'WAVEfmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 2, true);
  view.setUint32(24, buffer.sampleRate, true); view.setUint32(28, buffer.sampleRate * 4, true); view.setUint16(32, 4, true); view.setUint16(34, 16, true); text(36, 'data'); view.setUint32(40, size, true);
  for (let i = 0; i < buffer.length; i++) for (const side of [0, 1]) view.setInt16(44 + i * 4 + side * 2, Math.max(-1, Math.min(1, sides[side][i])) * 32767, true);
  return view.buffer;
}
