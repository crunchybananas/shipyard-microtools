import { yardPoint, recoveryTicks } from "./sim.js";
export { yardPoint };
// Local anchors match the three root stools in the shed model. Rotated
// lots use the same frame for the worker, picking volumes and meshes.
export const stools = [
    { name: "grove", x: 0.89, z: -1.48, height: 4.76 },
    { name: "grove1", x: 1.32, z: -0.894, height: 3.726 },
    { name: "grove2", x: 0.96, z: -0.292, height: 2.871 },
];
export function coppice(s, h, subtick = 0) {
    const worker = s.workers.find((w) => w.job === h.id && w.phase === "Cutting poles");
    const t = worker ? worker.time + subtick : 0;
    const age = Math.min(1, Math.max(0, 1 - (h.ready - s.tick - subtick) / recoveryTicks(h)));
    const trees = stools.map(({ name, x, z, height }, i) => {
        const cut = Math.max(0, Math.min(1, (t - 9 - 14 * i) / 6));
        const grown = Math.min(1, age * (1 + 0.05 * i));
        return {
            name,
            ...yardPoint(h, x, z),
            height,
            growth: (0.079 + 0.921 * grown) * (1 - cut * cut),
            cut,
        };
    });
    return { trees, stock: h.stock + trees.filter((a) => a.cut === 1).length };
}
// The sawyer enters at the east path. Take three short steps between
// stools, returning to that very same simulation cell before dispatch.
export function sawyer(s, w, fraction = 0) {
    if (w.phase !== "Cutting poles")
        return;
    const h = s.sites.find((h) => h.kind === "wood" && h.id === w.job);
    if (!h)
        return;
    const t = w.time + fraction;
    const stops = [
        [0, 2, -1],
        [5, 1.64, -1.54],
        [15, 1.64, -1.54],
        [20, 2, -0.81],
        [29, 2, -0.81],
        [34, 1.69, -0.21],
        [43, 1.69, -0.21],
        [50, 2, -1],
    ];
    let j = 1;
    while (j < stops.length - 1 && t > stops[j][0])
        j++;
    const [start, x, z] = stops[j - 1], [end, u, v] = stops[j];
    const k = Math.min(1, (t - start) / (end - start));
    return {
        ...yardPoint(h, x + (u - x) * k, z + (v - z) * k),
        angle: h.vertical ? Math.PI : Math.PI / 2,
    };
}
