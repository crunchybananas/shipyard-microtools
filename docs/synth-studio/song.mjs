// A song: four one-bar patterns, two voices, six drums, and the order they play in. No sound is made here.

export const STEPS = 16, ROWS = 15, VOICES = ['melody', 'bass'], DRUMS = ['Kick', 'Snare', 'Clap', 'Hat', 'Open hat', 'Tom'], LETTERS = 'ABCD';
export const KEYS = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
export const SCALES = {
  major: ['Major', [0, 2, 4, 5, 7, 9, 11]], minor: ['Minor', [0, 2, 3, 5, 7, 8, 10]], dorian: ['Dorian', [0, 2, 3, 5, 7, 9, 10]],
  bright: ['Major pentatonic', [0, 2, 4, 7, 9]], dark: ['Minor pentatonic', [0, 3, 5, 7, 10]], blues: ['Blues', [0, 3, 5, 6, 7, 10]], every: ['Every note', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]],
};

/** Everything that shapes a voice: name, label, least, most, whether it moves in ratios, and how to read it out. */
const ms = v => v < 1 ? `${Math.round(v * 1000)} ms` : `${v.toFixed(1)} s`, percent = v => `${Math.round(v * 100)}%`, hertz = v => v < 1000 ? `${Math.round(v)} Hz` : `${(v / 1000).toFixed(1)} kHz`;
export const KNOBS = {
  Tone: [['cutoff', 'Brightness', 80, 16000, true, hertz], ['resonance', 'Edge', 0, 18, false, v => v.toFixed(1)], ['sweep', 'Sweep', 0, 5, false, v => `${v.toFixed(1)} oct`], ['spread', 'Thickness', 0, 40, false, v => `${Math.round(v)} ct`], ['drive', 'Grit', 0, 1, false, percent]],
  Shape: [['attack', 'Fade in', .002, 2, true, ms], ['decay', 'Settle', .02, 2, true, ms], ['sustain', 'Hold', 0, 1, false, percent], ['release', 'Fade out', .02, 3, true, ms]],
  Movement: [['wobble', 'Speed', .1, 16, true, v => `${v.toFixed(1)} Hz`], ['vibrato', 'Pitch', 0, 1, false, percent], ['wah', 'Brightness', 0, 1, false, percent]],
  Space: [['echo', 'Echo', 0, 1, false, percent], ['room', 'Room', 0, 1, false, percent], ['level', 'Volume', 0, 1, false, percent]],
};
const RANGES = Object.fromEntries(Object.values(KNOBS).flat().map(([key, , least, most]) => [key, [least, most]]));
export const WAVES = ['sine', 'triangle', 'sawtooth', 'square'];

const PLAIN = { wave: 'triangle', octave: 4, cutoff: 5000, resonance: 1, sweep: 0, spread: 6, drive: 0, attack: .005, decay: .3, sustain: .5, release: .3, wobble: 5, vibrato: 0, wah: 0, echo: .2, room: .2, level: .7 };
const sound = changes => ({ ...PLAIN, ...changes });
export const SOUNDS = {
  Pluck: sound({ wave: 'sawtooth', cutoff: 700, resonance: 3, sweep: 3, decay: .28, sustain: 0, release: .25, echo: .35, room: .25, level: 1 }),
  Keys: sound({ wave: 'triangle', cutoff: 2600, sweep: 1, decay: .9, sustain: .25, spread: 4, room: .3, level: .8 }),
  Glass: sound({ wave: 'sine', spread: 12, decay: 1.4, sustain: 0, release: 1.2, echo: .4, room: .5, level: .8 }),
  Lead: sound({ wave: 'square', cutoff: 2400, resonance: 4, sweep: 1, spread: 10, sustain: .8, vibrato: .15, echo: .3, level: .5 }),
  Strings: sound({ wave: 'sawtooth', cutoff: 2200, spread: 16, attack: .22, sustain: .9, release: .6, room: .5, level: .55 }),
  Pad: sound({ wave: 'sawtooth', cutoff: 800, resonance: 2, spread: 22, attack: .5, sustain: .9, release: 1.4, wobble: .3, wah: .4, room: .6, level: .65 }),
  Brass: sound({ wave: 'sawtooth', cutoff: 700, sweep: 2.2, spread: 9, attack: .06, decay: .25, sustain: .7, release: .15, drive: .2, level: .55 }),
  'Round bass': sound({ wave: 'triangle', octave: 2, cutoff: 900, spread: 3, sustain: .7, release: .12, drive: .15, echo: 0, room: 0, level: .6 }),
  'Growl bass': sound({ wave: 'sawtooth', octave: 2, cutoff: 180, resonance: 7, sweep: 3, spread: 8, decay: .22, sustain: .3, release: .12, drive: .4, echo: 0, room: 0, level: .65 }),
  'Sub bass': sound({ wave: 'sine', octave: 1, cutoff: 400, spread: 0, sustain: .9, release: .15, drive: .25, echo: 0, room: 0, level: .6 }),
};

/** The pitch of a row, as a MIDI number. Rows climb the scale, so changing key or scale moves every note with it. */
export function pitch({ key, scale }, octave, row) {
  const steps = SCALES[scale][1];
  return 12 * (octave + 1 + Math.floor(row / steps.length)) + key + steps[row % steps.length];
}
export const frequency = midi => 440 * 2 ** ((midi - 69) / 12);
export const noteName = midi => `${KEYS[midi % 12]}${Math.floor(midi / 12) - 1}`;

/** Puts a note in, trimming any other on the same row that it runs into. A note is { s: step, n: row, l: length }. */
export function put(notes, note) {
  const end = note.s + note.l, others = notes.filter(other => other !== note && !(other.n === note.n && other.s >= note.s && other.s < end));
  return [...others.map(other => other.n === note.n && other.s < note.s && other.s + other.l > note.s ? { ...other, l: note.s - other.s } : other), note];
}

const within = (value, least, most, otherwise) => Number.isFinite(value) ? Math.max(least, Math.min(most, value)) : otherwise;
const whole = (value, least, most, otherwise) => Math.round(within(value, least, most, otherwise));
const readVoice = (data, base) => ({
  ...Object.fromEntries(Object.entries(RANGES).map(([key, [least, most]]) => [key, within(data?.[key], least, most, base[key])])),
  wave: WAVES.includes(data?.wave) ? data.wave : base.wave, octave: whole(data?.octave, 1, 6, base.octave),
});
const readNotes = data => (Array.isArray(data) ? data.slice(0, STEPS * ROWS) : []).reduce((notes, note) => {
  if (![note?.s, note?.n].every(Number.isFinite)) return notes;
  const s = whole(note.s, 0, STEPS - 1);
  return put(notes, { s, n: whole(note.n, 0, ROWS - 1), l: whole(note.l, 1, STEPS - s, 1) });
}, []);

/** Rebuilds a song from saved or shared data, filling in or limiting whatever is missing or wrong. */
export function readSong(data) {
  const chain = (Array.isArray(data?.chain) ? data.chain : []).filter(i => Number.isInteger(i) && i >= 0 && i < 4).slice(0, 32);
  return {
    tempo: whole(data?.tempo, 50, 200, 110), swing: within(data?.swing, 0, .5, 0), key: whole(data?.key, 0, 11, 0), scale: Object.hasOwn(SCALES, data?.scale) ? data.scale : 'major', volume: within(data?.volume, 0, 1, .8),
    chain: chain.length ? chain : [0],
    voices: { melody: readVoice(data?.voices?.melody, SOUNDS.Pluck), bass: readVoice(data?.voices?.bass, SOUNDS['Round bass']) },
    patterns: Array.from({ length: 4 }, (_, i) => { const from = data?.patterns?.[i]; return { melody: readNotes(from?.melody), bass: readNotes(from?.bass), drums: DRUMS.map((_, d) => whole(from?.drums?.[d], 0, 65535, 0)) }; }),
  };
}

/** Brings over a project from the old Synth Studio, where each of two rows repeated a single note. */
export function fromOldProject({ synth = {}, sequencer = {}, effects = {}, masterVolume }) {
  const pattern = sequencer.pattern ?? {}, on = name => (pattern[name]?.steps ?? []).slice(0, STEPS).reduce((bits, hit, s) => hit ? bits | 1 << s : bits, 0);
  const melody = ['synth1', 'synth2'].flatMap(name => (pattern[name]?.steps ?? []).slice(0, STEPS).flatMap((hit, s) => hit ? [{ s, n: 'CDEFGAB'.indexOf(pattern[name].note?.[0] ?? 'C') + (pattern[name].note === 'C4' ? 7 : 0), l: 1 }] : []));
  return readSong({
    tempo: sequencer.bpm, swing: sequencer.swing, volume: masterVolume, patterns: [{ melody, drums: [on('kick'), on('snare'), on('clap'), on('hihat'), 0, 0] }],
    voices: { melody: { ...synth, wave: synth.waveform, octave: 3 + (synth.octave ?? 0), cutoff: synth.filterCutoff, resonance: synth.filterResonance, sweep: Math.log2(1 + (synth.filterEnvAmount ?? 0) / (synth.filterCutoff || 5000)), spread: Math.abs(synth.detune ?? 0), echo: effects.delayEnabled ? effects.delayMix : 0, room: effects.reverbEnabled ? effects.reverbMix : 0, drive: effects.distortionEnabled ? effects.distortionAmount / 100 : 0 } },
  });
}

/** What sounds at a moment of the song: called for each step in turn by both the player and the export. */
export function soundsAt(song, pattern, step) {
  const { melody, bass, drums } = song.patterns[pattern], length = 15 / song.tempo;
  const notes = VOICES.flatMap(voice => (voice === 'melody' ? melody : bass).filter(note => note.s === step).map(note => ({ voice, midi: pitch(song, song.voices[voice].octave, note.n), seconds: note.l * length * .92 })));
  return { delay: step % 2 ? length * song.swing : 0, notes, hits: DRUMS.flatMap((_, d) => drums[d] >> step & 1 ? [{ drum: d, loud: step % 4 ? .72 : 1 }] : []) };
}

/** Makes up a bar: a short rhythm said twice, wandering by small steps and coming to rest. */
export function invent(random = Math.random) {
  const pick = list => list[Math.floor(random() * list.length)], shapes = [[3, 1, 2, 2], [2, 2, 2, 2], [3, 3, 2], [2, 1, 1, 4], [4, 2, 2], [1, 1, 2, 4]];
  const shape = pick(shapes), moves = shape.map(() => pick([-2, -1, -1, 1, 1, 2, 4]));
  let row = pick([4, 7, 9]), s = 0;
  const notes = [];
  for (const half of [0, 1]) shape.forEach((l, i) => {
    if (random() > .12) notes.push({ s, n: row, l });
    s += l;
    row += half && i === shape.length - 2 ? 0 : moves[i];
    if (row < 2 || row > 12) row += row < 2 ? 5 : -5;
  });
  if (notes.length) notes.at(-1).n = pick([4, 7]);
  return notes;
}

const bits = text => [...text].reduce((all, c, s) => c === 'x' ? all | 1 << s : all, 0), line = text => text.split(' ').map(word => { const [s, n, l] = word.split(',').map(Number); return { s, n, l }; });
const root = n => [[0, 2], [3, 1], [6, 2], [8, 2], [11, 1], [14, 2]].map(([s, l], i) => ({ s, n: i === 4 ? n + 4 : n, l }));
const beat = (extra = {}) => [bits(extra.kick ?? 'x.....x.x.......'), bits('....x.......x...'), bits(extra.clap ?? '................'), bits('x.x.x.x.x.x.x...'), bits('..............x.'), bits(extra.tom ?? '................')];
/** The tune that greets a new visitor. */
export const FIRST = readSong({
  tempo: 104, swing: .12, key: 9, scale: 'minor', chain: [0, 1, 2, 3], voices: { melody: SOUNDS.Pluck, bass: SOUNDS['Round bass'] },
  patterns: [
    { melody: line('0,7,2 3,9,1 4,8,2 6,7,2 8,4,4 12,7,2 14,8,2'), bass: root(0), drums: beat() },
    { melody: line('0,9,2 3,9,1 4,8,2 6,7,2 8,5,4 12,7,2 14,9,2'), bass: root(5), drums: beat() },
    { melody: line('0,11,2 3,9,1 4,8,2 6,9,2 8,6,4 12,8,2 14,9,2'), bass: root(2), drums: beat() },
    { melody: line('0,8,3 3,10,1 4,8,2 6,6,6 13,6,1 14,8,2'), bass: root(6), drums: beat({ kick: 'x.....x.x..x....', clap: '............x...', tom: '..........x..x..' }) },
  ],
});
