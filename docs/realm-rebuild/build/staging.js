import { duration, edge } from "./sim.js";
export const deckRise = 1.54;
export function staging(h, worker) {
    const angle = ((h.facing ?? Number(h.vertical)) * Math.PI) / 2;
    const c = Math.cos(angle), d = Math.sin(angle);
    const dx = worker ? worker.x / 5 - h.x : 0, dz = worker ? worker.z / 5 - h.z : 0;
    const u = dx * c + dz * d, v = dz * c - dx * d;
    const gate = h.kind === "gate" || !!h.fittingGate;
    const ratio = h.work / duration;
    const tall = h.kind === "hall" || h.kind === "home" || gate;
    const tiers = tall && ratio > 0.61 ? 3 : tall && ratio > 0.33 ? 2 : 1;
    const bays = [];
    // Keep the builder's approach free. Use the opposite face of the
    // structure even if the home's frontage has been turned west or east.
    const stock = edge(h)
        ? gate
            ? { x: 1.96, z: -0.97 }
            : { x: 1.66, z: v > 0 ? 0.94 : -0.94 }
        : { x: 0, z: v < -1 ? 2.32 : -2.32 };
    if (h.kind !== "farm" && ratio >= 0.08 && ratio <= 0.94) {
        if (gate) {
            for (const sign of [-1, 1])
                bays.push({ x: sign * 2.48, z: 1.05, turn: 0 });
        }
        else if (edge(h)) {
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
