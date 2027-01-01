import { workshop } from "./crossing-art.js";
import { instances } from "./engine.js";
import { finish } from "./surfaces.js";
import { yardPoint } from "./sim.js";
const trim = 0xf3b353, oak = 0x6f3925, edge = 0x412727, sides = [-1, 1];
const shelves = new Map();
// The village shares this loft above the receiving door. Its four sack
// places match a normal pantry. Cleared terraces fit a second tier.
// Keep every doorstep and each route through the front gate clear.
function bins(west, large) {
    const id = (west ? "w" : "e") + (large ? "2" : "1");
    let mesh = shelves.get(id);
    if (mesh)
        return mesh;
    const dye = west ? 0x135e57 : 0x774457;
    const { timber, face, bake } = workshop();
    const cap = large ? 1.472 : 0.745;
    const slat = (x, u, y, v, h, d, c, tag) => timber([x, y, v], [u, y, v], h, c, d, tag);
    for (const y of large ? [0, 0.725] : [0]) {
        for (let j = -1; j <= 1; j++)
            slat(-1.263, 1.263, y - 0.076, j * 0.21, 0.1, 0.205, oak);
        slat(-1.316, 1.316, y - 0.058, 0.319, 0.148, 0.068, dye);
        slat(-1.316, 1.316, y + 0.04, 0.319, 0.044, 0.081, trim, finish.brass);
        slat(-1.225, 1.225, y + 0.114, -0.23, 0.235, 0.06, oak);
        for (const k of sides) {
            const x = k * 1.188;
            timber([x, y - 0.04, -0.263], [x, y - 0.04, 0.333], 0.107, edge);
        }
    }
    for (const k of sides) {
        for (const x of [k * 1.159, k * 0.115]) {
            timber([x, -0.142, -1.19], [x, -0.142, 0.365], 0.123, edge);
            timber([x, -0.442, -0.86], [x, -0.121, 0.231], 0.076, oak);
        }
        for (const v of [-0.213, 0.215]) {
            const x = k * 1.183;
            timber([x, -0.107, v], [x, cap + 0.026, v], 0.085, dye);
            for (const y of [0.08, cap - 0.11])
                timber([x, y, v], [x, y + 0.071, v], 0.109, trim, 0.109, finish.brass);
        }
    }
    // Projecting scalloped rain hood. Hems follow the curve of each strip.
    slat(-1.33, 1.33, cap - 0.021, 0.386, 0.078, 0.106, edge);
    const width = 2.71 / 11;
    for (let i = 0; i < 11; i++) {
        const at = (u, v) => [
            (i + u) * width - 1.355,
            cap + 0.21 * (1 - v) + 0.038 * Math.cos((u - 0.5) * Math.PI),
            v * 1.246 - 0.863,
        ];
        const c = i % 2 ? dye : 0xffcb74;
        for (let j = 0; j < 3; j++) {
            const a = at(j / 3, 1), b = at((j + 1) / 3, 1);
            face(at(j / 3, 0), a, b, at((j + 1) / 3, 0), c, finish.plain);
            const hem = (p) => [
                p[0],
                cap + 0.092 - (p[1] - cap) * 2.74 - 0.177,
                p[2] + 0.046,
            ];
            face(a, hem(a), hem(b), b, c, finish.plain);
        }
    }
    mesh = bake();
    shelves.set(id, mesh);
    return mesh;
}
export function larder(h, grain, capacity, west, sack) {
    const y = h.paint === 3 ? 3.034 : 2.683;
    // The projecting oriel and gallery are deeper than the plain gable.
    const v = [2.129, 2.58, 2.65, 2.426][h.paint & 3];
    const angle = (h.facing ?? Number(h.vertical)) * Math.PI * 0.5;
    instances.push({
        ...yardPoint(h, 0, v),
        angle,
        lift: y,
        limit: 500,
        mesh: bins(west, capacity > 12),
    });
    for (let i = 0; i < Math.ceil(grain / 3); i++) {
        const x = (i % 2 ? 1 : -1) * (i % 4 < 2 ? 0.309 : 0.863);
        instances.push({
            ...yardPoint(h, x, v),
            mesh: sack,
            angle: angle + 0.122 * Math.sin(i * 3.63 + h.id),
            lift: y - 0.02 + Math.floor(i / 4) * 0.725,
            limit: 500,
        });
    }
    return { y, v };
}
