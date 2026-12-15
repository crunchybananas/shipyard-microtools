export const span = 0.926;
export const offset = 0.172;
// Each door folds back on a second pivot behind the wood. Recess the
// pivot at the jamb slightly, so the two meeting edges clear each other.
export function panels(center, yaw, open) {
    const a = (open * Math.PI) / 2;
    const c = Math.cos(a), s = Math.sin(a);
    const parts = [];
    for (const sign of [-1, 1]) {
        const frame = yaw + (sign === 1 ? Math.PI : 0);
        const base = -1.89 - 0.094 * s;
        const place = (u, v, angle, name) => ({
            x: center.x + u * Math.cos(frame) - v * Math.sin(frame),
            z: center.z + u * Math.sin(frame) + v * Math.cos(frame),
            angle: frame + angle,
            name,
        });
        parts.push(place(base, sign * 0.094 * (1 - c), -sign * a, "leaf"));
        parts.push(place(base + span * c + 2 * offset * s, sign * (0.094 * (1 - c) - span * s), sign * a, "return"));
    }
    return parts;
}
export class Swing {
    amount;
    last;
    constructor(open, seconds) {
        this.amount = Number(open);
        this.last = seconds;
    }
    at(open, seconds) {
        const step = Math.max(0, (seconds - this.last) / 0.32);
        this.amount = open
            ? Math.min(1, this.amount + step)
            : Math.max(0, this.amount - step);
        this.last = seconds;
        return this.amount * this.amount * (3 - 2 * this.amount);
    }
}
// Two rings shed their facing stones into the shoulders of the lane.
// Only the settled pose is visible on load. The path stays clear down the middle.
export function fallenArch(seconds) {
    const stones = [];
    for (const side of [-1, 1])
        for (const front of [-1, 1])
            for (let i = 0; i < 4; i++) {
                const a = 0.23 + i * 0.346;
                const x = 2.04 * Math.cos(a), y = 2.59 + 1.462 * Math.sin(a);
                const floor = 0.143 + (i === 1 ? 0.104 : 0);
                const duration = Math.sqrt((y - floor) / 4.905);
                const t = Math.min(1.4, Math.max(0, seconds - (3 - i) * 0.042));
                const drop = Math.min(t, duration);
                const bounce = Math.min(0.204, t - drop);
                const f = drop / duration;
                const spread = (drop + bounce * 0.4) / (duration + 0.0816);
                const u = x + (1.31 + 0.4 * (i % 2) - x) * spread;
                const v = 0.73 + (0.626 * Math.floor(i / 2) - 0.43) * spread;
                stones.push({
                    u: u * side,
                    v: v * front,
                    lift: y - 4.905 * drop * drop + bounce * (0.204 - bounce) * 4.905,
                    angle: (front < 0 ? Math.PI : 0) + side * f * (i * 1.93 + 0.56),
                    swing: side * (f * (i % 2 === 0 ? 3.29 : -3.85) + bounce * 0.65),
                });
            }
    return stones;
}
