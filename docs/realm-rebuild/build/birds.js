import { ripenTicks, harvestTicks, hz } from "./sim.js";
export const roostAt = (index) => index % 3 === 0;
const { PI, cos, sin } = Math;
function unit(v) {
    return Math.max(0, Math.min(1, v));
}
function smooth(t) {
    const u = unit(t);
    return u * u * (3 - 2 * u);
}
// Feet sit on the paired .635 m end posts. The harvest clock continues
// into the next growing season via the croft's existing ready tick.
export function pigeon(h, tick, worker, fraction, i) {
    const seed = (h.paint + 4 * h.id) % 127;
    const now = tick + fraction;
    const start = i * 3 + 1;
    const time = (worker
        ? worker.time + fraction
        : harvestTicks + ripenTicks + now - h.ready) - start;
    const length = harvestTicks + ripenTicks - 42 - i * 6;
    const t = unit(time / length);
    // Brake in the last few wing beats and push off from rest.
    const ramp = 0.043;
    const launch = (a) => (a * a) / (2 * ramp * (1 - ramp));
    const u = t < ramp
        ? launch(t)
        : t > 1 - ramp
            ? 1 - launch(1 - t)
            : (t - 0.5 * ramp) / (1 - ramp);
    const turn = seed % 2 ? 1 : -1;
    const base = PI * (0.25 + 0.5 * (seed % 4) + i);
    const flapBird = u > 0 && u < 1;
    const lift = 0.798;
    if (!flapBird) {
        const f = now / hz + seed * 2 + i * 5;
        const angle = base + (turn < 0 ? PI : 0);
        return {
            x: h.x + 2.567 * cos(base),
            z: h.z + 2.567 * sin(base),
            lift,
            angle: angle + 0.48 * sin(f * 1.22) * smooth(0.5 + 0.7 * sin(f * 2.31)),
            swing: 0.058 * sin(3.2 * f) - 0.19 * Math.pow(0.5 + 0.5 * cos(f * 3.97), 15),
            wing: undefined,
            bank: 0,
        };
    }
    function at(t) {
        const sky = sin(PI * t);
        const high = smooth((sky - 0.66) / 0.28);
        const r = 2.567 - 0.73 * smooth(sky * 2.4) + high * (4.1 + i * 0.58);
        const a = base +
            turn * (4 * PI * t + 0.33 * sin(4 * PI * t) - 0.26 * sin(2 * PI * t));
        return { x: r * cos(a), z: r * sin(a) };
    }
    const a = at(u), b = at(u + 0.0001);
    const angle = Math.atan2(a.x - b.x, b.z - a.z);
    const beat = (2 * PI * (5.6 + 0.17 * i) * time) / hz;
    const glide = smooth((sin(u * PI) - 0.58) * 4) * smooth(0.65 + 0.6 * sin(25 * u + seed));
    const rise = sin(PI * u);
    const wing = -0.17 - (1 - glide) * 0.97 * cos(beat);
    // Keep downstrokes above the woven fence and away from ripe ears.
    const room = smooth(rise * 14);
    return {
        x: h.x + a.x,
        z: h.z + a.z,
        lift: lift +
            (11.3 + i * 0.63) * rise +
            0.044 * sin(beat) * smooth(rise * 14) * (1 - glide),
        angle,
        swing: -0.42 * cos(u * PI) + 0.035 * sin(beat) - 0.69 * smooth((u - 0.95) * 20),
        wing: Math.min(wing, -0.22 + room * 1.35),
        bank: 0.29 * turn * smooth(rise * 7),
    };
}
