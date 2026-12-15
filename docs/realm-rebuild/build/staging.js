export const duration = 60;
function axes(h) {
    const i = h.facing ?? Number(h.vertical);
    return { c: [1, 0, -1, 0][i], d: [0, 1, 0, -1][i] };
}
// A wall remains a wall to the pathfinder until the last fastening.
// Reuse its lower courses, replace the centre with the folding panels,
// then raise the arch. An existing breach keeps the passage open.
export function gateFit(h) {
    if (!h.fittingGate)
        return;
    const skirt = 2.34;
    const top = h.masonry ? 5.62 : 6.34;
    const strip = h.masonry ? 3.67 : 2.86;
    const swap = 12;
    if (h.work < swap)
        return { door: false, height: strip + ((skirt - strip) * h.work) / swap };
    return {
        door: true,
        height: skirt + ((top - skirt) * (h.work - swap)) / (duration - swap),
    };
}
export const deckRise = 1.54;
export function staging(h, worker) {
    const { c, d } = axes(h);
    const boundary = h.kind === "wall" || h.kind === "gate";
    const dx = worker ? worker.x / 5 - h.x : 0, dz = worker ? worker.z / 5 - h.z : 0;
    const u = dx * c + dz * d, v = dz * c - dx * d;
    const gate = h.kind === "gate" || !!h.fittingGate;
    const ratio = h.work / duration;
    const tall = h.kind === "hall" || h.kind === "home" || gate;
    const tiers = tall && ratio > 0.61 ? 3 : tall && ratio > 0.33 ? 2 : 1;
    const bays = [];
    // Keep the builder's approach free. Use the opposite face of the
    // structure even if the home's frontage has been turned west or east.
    const stock = boundary
        ? gate
            ? { x: 1.96, z: -0.97 }
            : { x: 0, z: v > 0 ? -0.84 : 0.84 }
        : { x: 0, z: v < -1 ? 2.32 : -2.32 };
    if (h.kind !== "farm" && ratio >= 0.08 && ratio <= 0.94) {
        if (gate) {
            for (const sign of [-1, 1])
                bays.push({ x: sign * 2.48, z: 1.05, turn: 0 });
        }
        else if (boundary) {
            bays.push(v > 0 ? { x: 0, z: -0.84, turn: Math.PI } : { x: 0, z: 0.84, turn: 0 });
        }
        else {
            if (u < 1)
                bays.push({ x: 2.24, z: 0, turn: -Math.PI / 2 });
            if (u >= 1 || (u > -1 && tall && ratio > 0.29))
                bays.push({ x: -2.24, z: 0, turn: Math.PI / 2 });
        }
    }
    return { stock, bays, tiers, gate };
}
// The crew reserves space for the largest assembly while unloading.
// Costs are preferences only. Barricades and gate clearance stay authoritative.
export function workZone(h, w, mark) {
    const { stock, bays, gate } = staging({ ...h, work: duration / 2 }, w);
    const { c, d } = axes(h);
    const cell = (u, v, cost) => mark(h.x + c * u - d * v, h.z + d * u + c * v, cost);
    // Keep space for cleanup through the last tick. Completion or removal
    // changes the town revision and invalidates every affected detour.
    for (let i = -1; i <= 1; i++)
        cell(Math.round(stock.x) + i, Math.round(stock.z), 10);
    for (const bay of bays) {
        if (gate) {
            for (const u of [2, 3])
                cell(Math.sign(bay.x) * u, 1, 15);
        }
        else if (h.kind === "wall") {
            for (let u = -2; u <= 2; u++)
                cell(u, Math.sign(bay.z), 15);
        }
        else {
            for (let v = -2; v <= 2; v++)
                cell(Math.sign(bay.x) * 2, v, 15);
        }
    }
    if (h.kind === "gate" || h.kind === "wall") {
        // Preserve a passage across the middle of an open gate or a breach.
        for (let u = -3; u <= 3; u++)
            if (Math.abs(u) > 1 || (h.hp && !(h.kind === "gate" && h.open)))
                cell(u, 0, 35);
    }
    else
        for (let u = -1; u <= 1; u++)
            for (let v = -1; v <= 1; v++)
                cell(u, v, 60);
}
