import { toll, complete } from "./sim.js";
import { deck } from "./terrain.js";
// One game minute per second at normal speed, matching the guild clock.
export const localTick = (tick) => (tick + 11100) % 28800;
export const looks = ["Live", "Day", "Dusk", "Night"];
export function daylight(tick, look) {
    const hour = [localTick(tick) / 1200, 10.25, 17.62, 22][look];
    const a = ((hour - 6) * Math.PI) / 12;
    const elevation = Math.sin(a);
    const smooth = (x) => {
        const k = Math.max(0, Math.min(1, x));
        return k * k * (3 - 2 * k);
    };
    const day = smooth((elevation + 0.16) / 0.64);
    const dusk = 1 - smooth(Math.abs(elevation - 0.08) / 0.39);
    const night = 1 - smooth((elevation + 0.39) / 0.48);
    // Shadow direction stays above the horizon, fading through twilight.
    const dir = [
        -Math.cos(a),
        0.14 + Math.abs(elevation) * 0.74,
        -0.67 + elevation * 0.98,
    ];
    const norm = Math.hypot(...dir);
    return { dir: dir.map((v) => v / norm), day, dusk, night };
}
let cached;
let rev = -1;
let lights = [];
export function lamps(s) {
    if (s === cached && s.revision === rev)
        return lights;
    cached = s;
    rev = s.revision;
    lights = [];
    for (const sign of [-1, 1])
        for (let z = -10; z >= -30; z -= 4)
            lights.push({
                x: -16 + sign * 1.41,
                y: deck(z) + 1.75,
                z,
                radius: 2.85,
                angle: 0,
                hanging: false,
            });
    for (const side of [-1, 1])
        lights.push({
            x: toll.x + side * 1.924,
            z: toll.z + 0.403,
            y: 2.074,
            radius: 3.09,
            angle: 0,
            hanging: true,
        });
    for (const h of s.sites) {
        if (!complete(h) && !h.repair)
            continue;
        const angle = ((h.facing ?? Number(h.vertical)) * Math.PI) / 2;
        const put = (u, y, v, radius, back = false) => {
            lights.push({
                x: h.x + u * Math.cos(angle) - v * Math.sin(angle),
                y,
                z: h.z + u * Math.sin(angle) + v * Math.cos(angle),
                radius,
                angle: angle + (back ? Math.PI : 0),
                hanging: true,
            });
        };
        if (h.kind === "gate")
            for (const k of [-1, 1])
                for (const j of [-1, 1])
                    put(k * 2.03, 2.29, j * 0.74, 2.56, j < 0);
        if (h.kind === "mill")
            put(-0.837, 1.92, 1.949, 3.84);
        if (h.kind === "home")
            put(0.56, 1.76, 2.12, 3.35);
        if (h.kind === "market")
            for (const k of [-1, 1])
                put(k * 1.68, 2.06, 1.48, 3);
        if (h.kind === "hall")
            for (const k of [-1, 1])
                for (const j of [-1, 1])
                    put(k * 0.65, 1.92, j * 2.21, 3.4, j < 0);
    }
    return lights;
}
