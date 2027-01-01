import { passShelf } from "./refuge.js";
import { passAt } from "./passroad.js";
import { walkPose, strideLength } from "./crowd.js";
import { groundAt } from "./terrain.js";
import { firstSnow, bellEvery, fairMeals } from "./frost.js";
const limit = (x) => Math.min(1, Math.max(0, x));
const ease = (x) => {
    const u = limit(x);
    return u * u * (3 - 2 * u);
};
const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
// Two hikers come from opposite directions. Lay out a quarter-turn
// from each side of the table onto the existing graded mountain road.
// Parameterise each route by its actual length, including the incline.
const routes = new Map();
export function plankHeight(side, x, z) {
    const p = passShelf(side), end = passAt(x) - 0.67;
    const v = limit((z - p.z - 1.54) / Math.max(0.2, end - p.z - 1.54));
    return p.lift * (1 - v) + v * groundAt(x, end);
}
function survey(side, k) {
    const p = passShelf(side);
    const x = p.x + 1.24 * k, z = p.z + 0.536;
    const run = passAt(x) - z;
    const at = (u) => {
        const theta = limit((u - run + 0.84) / 1.32) * Math.PI * 0.5;
        const east = 0.84 * (1 - Math.cos(theta)) + Math.max(0, u - run - 0.48);
        const X = x + k * east;
        const Z = z +
            Math.min(u, run - 0.84) +
            0.84 * Math.sin(theta) +
            (passAt(X) - passAt(x)) * Math.sin(theta);
        return {
            x: X,
            z: Z,
            y: Z <= passAt(X) - 0.67 ? plankHeight(side, X, Z) : groundAt(X, Z),
        };
    };
    const path = [{ ...at(0), length: 0 }];
    let length = 0;
    for (let i = 1; length < 9.24; i++) {
        const a = path.at(-1), b = at(i / 12);
        length += Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
        path.push({ ...b, length });
    }
    return (m) => {
        const u = Math.max(0, Math.min(length, m));
        let lo = 0, hi = path.length - 1;
        while (hi - lo > 1) {
            const q = (lo + hi) >> 1;
            if (path[q].length < u)
                lo = q;
            else
                hi = q;
        }
        const a = path[lo], b = path[hi], mix = (u - a.length) / (b.length - a.length);
        return {
            x: a.x + mix * (b.x - a.x),
            z: a.z + mix * (b.z - a.z),
            y: a.y + mix * (b.y - a.y),
        };
    };
}
const faces = [
    [8, 16],
    [21, 7],
    [18, 4],
    [23, 15],
    [10, 14],
];
// A party reaches the table just before its meal. The fixed clock,
// rather than renderer history, chooses the pair and their footprints.
export function traveller(bank, k, elapsed) {
    const party = Math.floor((elapsed - firstSnow + 144) / bellEvery);
    if (party < 0 || party >= fairMeals)
        return;
    const dt = (elapsed - firstSnow - party * bellEvery) / 20;
    const outward = dt >= 0;
    const travel = (outward ? dt - 5.7 : -dt) - 0.19 * (k > 0 ? 1 : 0);
    const key = bank * 2 + Number(k > 0);
    if (!routes.has(key))
        routes.set(key, survey(bank, k));
    const point = routes.get(key);
    const walk = Math.max(0, travel - 0.52), pace = limit(walk / 0.44);
    const metres = Math.min(9.2, 1.54 * (walk < 0.44 ? walk * pace * 0.5 : walk - 0.22));
    const a = point(metres - 0.174), b = point(metres + 0.174), p = point(metres);
    const table = k * 1.19;
    const yaw = Math.atan2(a.x - b.x, b.z - a.z) + (outward ? 0 : Math.PI);
    const angle = table + ease((travel - 0.18) / 0.71) * wrap(yaw - table);
    const cycle = 2 *
        Math.PI *
        (31 + party * 0.29 + ((outward ? 1 : -1) * metres) / (strideLength * 4));
    const pose = walkPose(cycle, pace, 4 * strideLength, 0, (_, z, high) => {
        const contact = point(metres + z * (outward ? 1 : -1));
        return { z, high: high + (contact.y - p.y) * pace, shift: 0 };
    });
    const fade = ease((travel - 5.5) / 1.13);
    const face = faces[party % faces.length][k > 0 ? 1 : 0];
    return {
        ...p,
        face,
        angle,
        cycle,
        pose,
        pace,
        sit: 1 - ease(travel / 0.65),
        fade,
        party,
        arrived: dt >= 0,
    };
}
