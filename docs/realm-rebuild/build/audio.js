import { roostAt } from "./birds.js";
import { strike } from "./clocktower.js";
import { complete } from "./sim.js";
import { daylight } from "./lighting.js";
import { shaft } from "./picking.js";
export function spatial(cam, p, reach = 12) {
    const x = p.x - cam.x, z = p.z - cam.z;
    const span = Math.hypot(x, z, cam.dist * 0.32);
    return {
        pan: (0.87 * (x * Math.cos(cam.yaw) - z * Math.sin(cam.yaw))) /
            Math.max(1, span),
        gain: 1 / (1 + (span / reach) ** 2),
    };
}
export function riverSource(cam) {
    let best = { x: cam.x, z: -24 }, nearest = Infinity;
    for (let x = cam.x - 26; x <= cam.x + 26; x += 1) {
        const z = -24 - 5 * Math.sin(x * 0.12);
        const d = (x - cam.x) ** 2 + (z - cam.z) ** 2;
        if (d < nearest) {
            best = { x, z };
            nearest = d;
        }
    }
    return spatial(cam, best, 10);
}
export class TownSounds {
    world;
    tick = -1;
    marks = new Map();
    read(s) {
        const fresh = s !== this.world || this.tick > s.tick;
        if (!fresh && s.tick === this.tick)
            return [];
        if (fresh)
            this.marks.clear();
        const previous = this.tick;
        const chime = !fresh && strike(this.tick, s.tick);
        this.world = s;
        this.tick = s.tick;
        const events = [];
        let index = 0;
        for (const h of s.sites) {
            const roost = h.kind === "farm" && roostAt(index++);
            const prev = this.marks.get(h.id);
            const { x, z, hp, work, open, output } = h;
            let cue;
            if (prev) {
                if (roost &&
                    s.workers.some((w) => w.job === h.id &&
                        w.phase === "Harvesting" &&
                        w.time >= 1 &&
                        w.time - 1 < s.tick - previous))
                    events.push({ cue: "wings", x, z });
                if (chime && h.kind === "hall" && complete(h) && prev.work === work)
                    cue = "bell";
                else if (hp < prev.hp)
                    cue = hp ? "storm" : "collapse";
                else if (work > prev.work) {
                    if (complete(h))
                        cue = "finished";
                    else if (Math.floor((work + 5) / 12) > Math.floor((prev.work + 5) / 12))
                        cue = "mallet";
                }
                else if (open !== prev.open && h.kind === "gate") {
                    cue = "latch";
                    if (h.belfry && !h.masonry)
                        events.push({ cue: "bell", x, z });
                }
                else if (output > prev.output) {
                    if (h.kind === "market")
                        cue = "trade";
                    if (h.kind === "farm")
                        cue = "harvest";
                    if (h.kind === "quarry")
                        cue = "pick";
                    if (h.kind === "wood")
                        cue = "mallet";
                }
            }
            if (cue)
                events.push({ cue, x, z });
            if (!prev)
                this.marks.set(h.id, { hp, work, open, output });
            else {
                prev.hp = hp;
                prev.work = work;
                prev.open = open;
                prev.output = output;
            }
        }
        if (this.marks.size > s.sites.length) {
            const present = new Set(s.sites.map((h) => h.id));
            for (const id of this.marks.keys())
                if (!present.has(id))
                    this.marks.delete(id);
        }
        return events;
    }
}
const rate = 24000, tau = 2 * Math.PI;
const durations = {
    wind: 9.7,
    rain: 6.73,
    water: 7.8,
    sails: 1.39,
    bird: 0.86,
    cricket: 0.69,
    lute: 3.45,
    pipe: 1.59,
    bell: 4.31,
    mallet: 0.41,
    finished: 1.9,
    trade: 0.73,
    latch: 0.64,
    storm: 1.42,
    collapse: 2.56,
    harvest: 0.5,
    wings: 1.1,
    pick: 0.84,
};
const clamp = (x) => Math.max(0, Math.min(1, x));
// Build our instrument and Foley samples once, on the first sound gesture.
// This noise stream is local to the mixer and never touches simulation state.
export function synth(voice, seed = 9837) {
    const length = durations[voice], data = new Float32Array(Math.ceil(length * rate));
    let deep = 0, mid = 0, soft = 0, phase = 0;
    for (let i = 0; i < data.length; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const white = seed / 2147483648 - 1;
        deep += 0.021 * (white - deep);
        mid += 0.145 * (white - mid);
        soft += 0.47 * (white - soft);
        const t = i / rate, a = t * tau;
        const pluck = (f, decay) => Math.sin(a * f) * Math.exp(-decay * t);
        let v = 0;
        switch (voice) {
            case "rain": {
                // Broadband wash with individual roof ticks. Vary the resonant
                // frequency of the last splash rather than repeating one note.
                if (white > 0.992) {
                    phase = t;
                }
                const age = t - phase;
                const tap = Math.exp(-age * 543) *
                    Math.sin(tau * age * (1350 + 670 * Math.cos(132.7 * phase)));
                v =
                    (0.27 * (soft - deep) + 0.13 * (white - soft) + 0.32 * tap) *
                        (0.87 + 0.127 * Math.sin(a * 0.66));
                break;
            }
            case "wind":
                v =
                    (deep * 3.2 + (mid - deep) * 0.44) *
                        (0.64 + 0.15 * Math.sin(a * 0.31) + 0.14 * Math.sin(a * 0.64 + 1));
                break;
            case "water": {
                const wash = 0.63 + 0.17 * Math.cos(1.37 * a) + 0.08 * Math.sin(3.19 * a);
                v = (deep * 1.39 + mid * 0.78 + (soft - mid) * 0.38) * wash;
                break;
            }
            case "sails":
                phase +=
                    (tau * (132 + 13 * Math.sin(a * 1.28) + 2.6 * Math.sin(a * 16))) /
                        rate;
                v =
                    deep * 4 * Math.sin((Math.PI * t) / length) ** 2 +
                        (0.31 * Math.sin(phase) + 0.105 * Math.sin(phase * 2) + mid * 0.22) *
                            Math.exp(-(((t - 0.51) * 7) ** 2));
                break;
            case "wings": {
                // Two slightly offset bursts of feather rustle and lower air pressure.
                for (const [delay, pace] of [
                    [0, 5.6],
                    [0.15, 5.77],
                ]) {
                    const u = t - delay;
                    if (u < 0)
                        continue;
                    const beat = u * pace;
                    const pulse = Math.sin(Math.PI * (beat % 1)) ** 5;
                    const pressure = Math.sin(tau * beat);
                    v +=
                        (0.48 * (soft - mid) + 0.75 * mid + 1.45 * deep * pressure) *
                            pulse *
                            Math.exp(-u * 1.64);
                }
                break;
            }
            case "bird": {
                const note = t < 0.31 ? t : t < 0.54 ? t - 0.31 : t - 0.54;
                const span = t < 0.31 ? 0.215 : t < 0.54 ? 0.176 : 0.241;
                phase +=
                    (tau *
                        (1560 +
                            (t > 0.31 ? 387 : 0) +
                            514 * Math.sin(note * 16) +
                            139 * Math.sin(a * 9))) /
                        rate;
                v =
                    (0.62 * Math.sin(phase) + 0.088 * Math.sin(phase * 2)) *
                        Math.sin(Math.PI * clamp(note / span)) ** 2;
                break;
            }
            case "cricket":
                v =
                    0.41 *
                        Math.sin(3980 * a) *
                        Math.sin(Math.PI * clamp((t % 0.146) / 0.105)) ** 6;
                break;
            case "lute":
                v =
                    (0.54 * pluck(220, 1.42) +
                        0.26 * pluck(440.27, 2.17) +
                        0.175 * pluck(660.9, 3.61) +
                        0.064 * pluck(1104, 5.1) +
                        0.032 * pluck(1548, 7.65) +
                        0.17 * mid * Math.exp(-49 * t)) *
                        clamp(t / 0.007);
                break;
            case "pipe":
                phase +=
                    (tau *
                        (440 -
                            4 * Math.exp(-17 * t) +
                            2.4 * Math.sin(4.8 * a) * clamp(t * 2))) /
                        rate;
                v =
                    (0.54 * Math.sin(phase) +
                        0.081 * Math.sin(phase * 2) +
                        0.048 * Math.sin(phase * 3) +
                        0.078 * (soft - mid)) *
                        Math.sin(Math.PI * clamp(t / length)) ** 0.78;
                break;
            case "bell":
                // Cast bronze hum, prime and minor third with slow beating partials.
                v =
                    0.212 * pluck(146.62, 1.14) +
                        0.231 * pluck(293.66, 1.22) +
                        0.121 * pluck(295.1, 1.32) +
                        0.126 * pluck(351.3, 1.68) +
                        0.092 * pluck(438.94, 1.8) +
                        0.102 * pluck(588.42, 2.54) +
                        0.079 * pluck(795.13, 3.98) +
                        0.046 * pluck(1161, 5.2) +
                        soft * 0.37 * Math.exp(-66 * t);
                break;
            case "mallet":
                v =
                    0.52 * pluck(187, 23) +
                        0.32 * pluck(379, 37) +
                        0.16 * pluck(871, 52) +
                        soft * 0.69 * Math.exp(-77 * t);
                break;
            case "pick":
                v =
                    0.42 * pluck(284, 22) +
                        0.27 * pluck(1046, 7) +
                        0.157 * pluck(2324, 9) +
                        soft * Math.exp(-54 * t);
                break;
            case "finished":
                v =
                    0.31 * pluck(587.33, 2.39) +
                        0.176 * pluck(881, 2.19) +
                        0.104 * pluck(1178, 4.73) +
                        0.082 * pluck(1587, 6.63);
                break;
            case "trade":
                v =
                    0.28 * pluck(1318, 7) +
                        0.164 * pluck(1975, 11) +
                        0.17 * pluck(2639, 5);
                break;
            case "latch":
                phase +=
                    (tau * (193 + 85 * Math.sin(t * 8) + 9 * Math.sin(a * 26))) / rate;
                v =
                    0.29 * Math.sin(phase) * Math.sin(Math.PI * clamp(t / 0.44)) ** 2 +
                        (0.46 * Math.sin(142 * a) + soft * 0.71) *
                            Math.exp(-Math.abs(t - 0.464) * 37);
                break;
            case "storm":
            case "collapse": {
                const r = voice === "collapse" ? 1.67 : 2.84;
                const rumble = deep * 4.07 + mid * 0.37 + 0.15 * Math.sin(a * (81 - 10 * t));
                v =
                    rumble * Math.exp(-t * r) * clamp(t * 22) +
                        soft * Math.exp(-28 * t) * 0.62;
                if (voice === "collapse") {
                    // Loose boards fall separately, followed by a quieter wash of gravel.
                    const knock = (at, hz) => {
                        const dt = t - at;
                        return dt < 0
                            ? 0
                            : (Math.sin(dt * tau * hz) * 0.51 + mid * 0.9) *
                                Math.exp(-dt * 23) *
                                clamp(dt * 310);
                    };
                    v +=
                        0.55 * knock(0.205, 162) +
                            0.39 * knock(0.351, 119) +
                            0.21 * knock(0.517, 238) +
                            0.37 * knock(0.748, 94) +
                            0.14 * knock(1.189, 264) +
                            soft * 0.23 * Math.sin(Math.PI * clamp((t - 0.11) / 1.41)) ** 2;
                }
                break;
            }
            case "harvest":
                v = (mid + 0.28 * white) * Math.sin((Math.PI * t) / length) ** 2;
                break;
        }
        const fade = voice === "water" || voice === "wind" || voice === "rain" ? 0.065 : 0.002;
        data[i] = v * clamp(t / fade) * clamp((length - t) / Math.max(0.024, fade));
    }
    return data;
}
// Six quavers per bar. A descending bass underpins a brighter answer in
// the second half. Let the valley take over between performances.
const bars = [
    [38, 57, 62, 64, 65, 69],
    [36, 55, 60, 64, 67, 64],
    [34, 53, 58, 62, 65, 62],
    [33, 52, 57, 60, 64, 60],
    [38, 57, 62, 65, 69, 72],
    [41, 57, 60, 65, 69, 65],
    [36, 55, 60, 64, 67, 72],
    [31, 50, 55, 58, 62, 67],
    [34, 53, 58, 62, 65, 69],
    [38, 57, 62, 65, 69, 65],
    [43, 58, 62, 67, 70, 69],
    [36, 55, 60, 64, 67, 64],
    [34, 53, 58, 62, 65, 62],
    [36, 55, 60, 64, 67, 72],
    [33, 52, 57, 61, 64, 67],
    [38, 57, 62, 65, 69, 74],
];
const melody = [0, 0, 0, 69, 74, 72, 67, 70, 69, 65, 67, 64, 65, 67, 69, 62];
const limit = {
    bell: 3,
    mallet: 0.17,
    pick: 0.19,
    finished: 0.36,
    latch: 0.14,
    trade: 0.32,
    storm: 0.15,
    collapse: 0.19,
    harvest: 0.18,
    wings: 1.1,
};
const levels = {
    bell: 0.272,
    mallet: 0.34,
    pick: 0.241,
    finished: 0.173,
    latch: 0.24,
    trade: 0.137,
    storm: 0.31,
    collapse: 0.43,
    harvest: 0.135,
    wings: 0.245,
};
export class Soundscape {
    context;
    samples = new Map();
    master;
    score;
    river;
    shower;
    course;
    echo;
    events = new TownSounds();
    next = new Map();
    bar = 0;
    musicAt = 0;
    birdAt = 0;
    wheel = -1;
    updated = -1;
    playingMusic = true;
    constructor(context) {
        this.context = context;
        const c = context;
        this.master = c.createGain();
        this.master.gain.value = 0;
        const ceiling = c.createDynamicsCompressor();
        ceiling.threshold.value = -12;
        ceiling.knee.value = 6;
        ceiling.ratio.value = 5;
        this.master.connect(ceiling).connect(c.destination);
        this.score = c.createGain();
        this.score.connect(this.master);
        this.echo = c.createDelay();
        this.echo.delayTime.value = 0.173;
        const filter = c.createBiquadFilter();
        filter.frequency.value = 2400;
        const reflected = c.createGain();
        reflected.gain.value = 0.183;
        this.echo.connect(filter).connect(reflected).connect(this.master);
        reflected.connect(this.echo);
        this.shower = c.createGain();
        this.shower.gain.value = 0;
        this.shower.connect(this.master);
        this.river = c.createGain();
        this.river.gain.value = 0;
        this.course = c.createStereoPanner();
        this.river.connect(this.course).connect(this.master);
        for (const side of [-1, 1]) {
            this.play("rain", 0.72, side * 0.83, side === 1 ? 0.832 : 1, 0, this.shower, true);
            this.play("wind", 0.067, side * 0.77, side === 1 ? 1 : 0.844, 0, this.master, true);
            this.play("water", 0.67, side * 0.55, side === 1 ? 0.86 : 1, 0, this.river, true);
        }
    }
    get running() {
        return this.context.state === "running";
    }
    get music() {
        return this.playingMusic;
    }
    toggleMusic() {
        this.playingMusic = !this.playingMusic;
        this.score.gain.setTargetAtTime(this.playingMusic ? 1 : 0, this.context.currentTime, 0.057);
        // Let already scheduled notes finish before starting a new phrase.
        if (this.playingMusic && this.musicAt > this.context.currentTime + 2.4)
            this.musicAt = this.context.currentTime + 0.14;
    }
    async toggle() {
        const c = this.context;
        if (this.running && this.updated >= 0) {
            this.master.gain.setTargetAtTime(0, c.currentTime, 0.012);
            await new Promise((resolve) => setTimeout(resolve, 70));
            await c.suspend();
        }
        else {
            await c.resume();
            this.master.gain.setTargetAtTime(0.77, c.currentTime, 0.081);
            this.events = new TownSounds();
            this.wheel = -1;
            this.updated = c.currentTime;
        }
    }
    play(voice, level, pan, speed = 1, delay = 0, bus = this.master, loop = false) {
        if (level < 0.001)
            return;
        const c = this.context;
        let sample = this.samples.get(voice);
        if (!sample) {
            const raw = synth(voice);
            sample = c.createBuffer(1, raw.length, rate);
            sample.getChannelData(0).set(raw);
            this.samples.set(voice, sample);
        }
        const source = c.createBufferSource(), gain = c.createGain(), position = c.createStereoPanner();
        position.pan.value = Math.max(-1, Math.min(1, pan));
        source.buffer = sample;
        source.loop = loop;
        source.playbackRate.value = speed;
        gain.gain.value = level;
        source.connect(gain).connect(position).connect(bus);
        if (!loop && bus === this.master)
            position.connect(this.echo);
        source.start(c.currentTime + delay);
    }
    song(now) {
        if (!this.playingMusic || now + 0.16 < this.musicAt)
            return;
        const i = this.bar;
        const start = Math.max(0, this.musicAt - now);
        const pulse = 0.344;
        for (const [n, note] of bars[i].entries()) {
            if ((i % 4 === 3 && n === 4) ||
                (i % 2 === 1 && n === 1) ||
                (i === 15 && n === 5))
                continue;
            const volume = [0.148, 0.059, 0.084, 0.115, 0.066, 0.075][n];
            this.play("lute", volume, n % 2 === 0 ? -0.26 : 0.23, 2 ** ((note - 57) / 12), start + n * pulse, this.score);
        }
        if (melody[i])
            this.play("pipe", 0.068, 0.34, 2 ** ((melody[i] - 69) / 12), start + 0.047, this.score);
        this.bar = (i + 1) % bars.length;
        this.musicAt =
            Math.max(now, this.musicAt) + pulse * 6 + (this.bar === 0 ? 35 : 0);
    }
    update(s, cam, t, look, rain = 0) {
        if (!this.running)
            return;
        const now = this.context.currentTime;
        for (const event of this.events.read(s)) {
            const { cue } = event;
            if ((this.next.get(cue) ?? 0) > now)
                continue;
            const { gain, pan } = spatial(cam, event, cue === "wings"
                ? 6
                : cue === "bell"
                    ? 34
                    : cue === "collapse" || cue === "storm"
                        ? 26
                        : 16);
            this.play(cue, gain * levels[cue], pan, cue === "bell" ? 1 : 1 + 0.067 * Math.sin(event.x + event.z + now * 5));
            if (cue === "trade")
                this.play(cue, gain * 0.094, pan, 1.332, 0.096);
            this.next.set(cue, now + limit[cue]);
        }
        if (now - this.updated < 0.048)
            return;
        this.updated = now;
        this.shower.gain.setTargetAtTime(0.135 * rain, now, 0.108);
        const water = riverSource(cam);
        this.course.pan.setTargetAtTime(water.pan, now, 0.162);
        this.river.gain.setTargetAtTime(0.147 * water.gain, now, 0.19);
        const turn = Math.floor((t * shaft.speed * 4) / tau);
        if (this.wheel !== turn) {
            const at = spatial(cam, s.sites[0], 9);
            this.play("sails", at.gain * 0.142, at.pan, 1 + 0.038 * Math.sin(turn));
            this.wheel = turn;
        }
        if (now >= this.birdAt) {
            const evening = daylight(s.tick, look).day < 0.5;
            const side = Math.sin(now * 1.817);
            this.play(evening ? "cricket" : "bird", evening ? 0.026 : 0.033, side * 0.74, 1 + 0.21 * Math.sin(now));
            if (!evening)
                this.play("bird", 0.017, -side * 0.81, 0.76, 1.482);
            this.birdAt = now + (evening ? 2.4 : 9.8) * (1 + 0.44 * side);
        }
        this.song(now);
    }
}
