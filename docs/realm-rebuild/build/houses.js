import { district } from "./frost.js";
import { complete } from "./sim.js";
// Measured in the same local axes as models/houses.py and models/works.py. The ridge and
// springing line locate the temporary roof trusses during construction.
export const houses = [
    {
        mesh: "cottage",
        height: 5.86,
        ridge: 5.141,
        eave: 2.531,
        flue: [0.933, -0.627],
        pots: 2,
    },
    {
        mesh: "loft",
        height: 6.59,
        ridge: 5.876,
        eave: 2.609,
        flue: [-0.723, -1.148],
        pots: 1,
    },
    {
        mesh: "gallery",
        height: 6.17,
        ridge: 5.76,
        eave: 4.143,
        flue: [-1.091, -0.814],
        pots: 2,
    },
    {
        mesh: "porch",
        height: 5.56,
        ridge: 4.784,
        eave: 2.596,
        flue: [1.019, -0.965],
        pots: 1,
    },
];
// One fire per household, regardless of how many villagers are at work.
// Derive it from the bed assignments so removing or restoring a house is
// immediately reflected in the skyline.
export const occupied = (state, id) => state.workers.some((w) => w.home === id);
// The rear line hangs from the eaves. Use the same resident order as
// doorstep(), so a worker keeps their side when viewed from the front.
export function washLine(state, h, time) {
    if (h.kind !== "home" || !complete(h))
        return [];
    const angle = ((h.facing ?? Number(h.vertical)) * Math.PI) / 2;
    const c = Math.cos(angle), s = Math.sin(angle);
    return state.workers
        .filter((w) => w.home === h.id)
        .map((w, i) => {
        const x = i ? 1.055 : -1.055, z = -1.907;
        const gust = time * 2.08 + h.x * 0.54 + h.z * 0.17 + i * 0.59;
        return {
            id: w.id,
            x: h.x + c * x - s * z,
            z: h.z + s * x + c * z,
            lift: 2.416,
            angle: angle + Math.PI,
            swing: -0.074 - 0.064 * Math.sin(gust) - 0.027 * Math.sin(gust * 2.4),
        };
    });
}
// Each home shares its village's three embers. Pack the three two-bit
// counts into the smoke and lighting cache keys, apart from road revisions.
export function emberKey(s) {
    const h = s.frost?.homes;
    return h ? h[0].fire + 4 * h[1].fire + 16 * h[2].fire : 63;
}
export function warmth(s, h) {
    return s.frost?.homes[district(h)].fire ?? 3;
}
export function hearths(state, hidden) {
    const sources = [];
    for (const h of state.sites) {
        if (hidden?.has(h.id))
            continue;
        if (h.bakery === "ready") {
            const a = (Number(h.vertical) * Math.PI) / 2;
            for (const offset of [-0.145, 0.145])
                sources.push({
                    x: h.x + (0.825 + offset) * Math.cos(a) + 0.131 * Math.sin(a),
                    y: 5.561,
                    z: h.z + (0.825 + offset) * Math.sin(a) - 0.131 * Math.cos(a),
                    density: 0.76,
                    phase: (h.id * 0.61803399 + offset) % 1,
                });
        }
        if (h.kind !== "home" || !complete(h) || !occupied(state, h.id))
            continue;
        const fire = warmth(state, h);
        if (!fire)
            continue;
        const { height, flue, pots } = houses[h.paint & 3];
        const a = ((h.facing ?? Number(h.vertical)) * Math.PI) / 2;
        for (const offset of pots === 1 ? [0] : [-0.145, 0.145]) {
            const u = flue[0] + offset, v = flue[1];
            sources.push({
                x: h.x + u * Math.cos(a) - v * Math.sin(a),
                y: height,
                z: h.z + u * Math.sin(a) + v * Math.cos(a),
                density: (pots === 1 ? 1 : 0.61) * (fire / 3),
                phase: (h.id * 0.61803399 + offset) % 1,
            });
        }
    }
    return sources;
}
export function smokeVertices(sources) {
    const data = [];
    const corners = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, -1],
        [1, 1],
        [-1, 1],
    ];
    for (const { x, y, z, density, phase } of sources) {
        for (let i = 0; i < 24; i++)
            for (const [u, v] of corners)
                data.push(x, y, z, u, v, i / 24, density, phase, i);
    }
    return data;
}
