import { forecastTown, route, mill, edge, complete, approach, } from "./sim.js";
// Mark the common approaches to the planned plots. Use the final footprints,
// so the survey doesn't cross a cottage or a future palisade. Omit any path
// for a cut-off site. These marks never enter the town's paid road network.
export function survey(s, draft = []) {
    const proposed = draft.filter((p) => !edge(p));
    const pending = new Set(s.sites
        .filter((h) => !edge(h) && !complete(h) && !h.repair)
        .map((h) => h.id));
    if (!pending.size && !proposed.length)
        return [];
    const future = forecastTown(s, draft);
    const ways = new Map();
    for (const h of future.sites) {
        if (h.id < s.next ? !pending.has(h.id) : edge(h))
            continue;
        const path = route(future, mill, approach(h));
        if (!path)
            continue;
        for (const { x, z } of [mill, ...path]) {
            const key = x + 64 * z;
            const mark = ways.get(key);
            if (mark)
                mark.uses++;
            else
                ways.set(key, { x, z, uses: 1 });
        }
    }
    return [...ways.values()];
}
// Keep the meadow between strings until the crew starts work. Walls use a
// single strip, leaving the marked gate open to through traffic.
export function clearance(h, radius) {
    if (edge(h)) {
        if (radius !== 0)
            return 0;
        if (h.work || h.repair)
            return 255;
        return h.kind === "gate" ? 0 : 119;
    }
    if (h.work || h.repair)
        return radius === 2 ? 94 : 255;
    if (radius === 2)
        return 0;
    if (!radius)
        return 131;
    return h.kind === "farm" ? 34 : 64;
}
