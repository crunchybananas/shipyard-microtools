import { localTick } from "./lighting.js";
export const axle = 8.025;
const hour = 1200;
export function clockwork(tick) {
    const time = localTick(tick);
    const phase = time % hour;
    const age = phase >= hour - 8 ? phase - hour : phase;
    // Lift the headstock into its first strike, then damp the return swings.
    const swing = age < 0
        ? 0.47 * (1 + Math.cos((Math.PI * age) / 8)) * 0.5
        : age < 64
            ? 0.47 * Math.cos((Math.PI * age) / 14) * (1 - age / 64) ** 2
            : 0;
    const minuteAngle = (2 * Math.PI * phase) / hour;
    const hourAngle = (2 * Math.PI * (time % (12 * hour))) / (12 * hour);
    return { swing, minuteAngle, hourAngle };
}
export function strike(previous, tick) {
    // Discard historical chimes after long sleeps and clock jumps.
    return (previous >= 0 &&
        tick > previous &&
        tick - previous < 60 &&
        localTick(tick) % hour < tick - previous);
}
