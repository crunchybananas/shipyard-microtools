import { complete, edge, paved, trackAt, } from "./sim.js";
// Plot coordinates keep sheds fixed when the next croft is planted,
// removed or reassigned to a different crop.
export function fieldCorner(p) {
    const x = p.x / 6, z = p.z / 6;
    const type = (((x + 2 * z) % 3) + 3) % 3;
    if (!type)
        return;
    return {
        quarter: (x + z) % 2 ? 3 : 2,
        frame: type === 2 ? "corncrib" : "strawstand",
        load: type === 2 ? "cribstraw" : "stooks",
    };
}
export function fieldPaths(s, h, stamp) {
    if (h.kind !== "farm" || !complete(h))
        return;
    stamp(h.x, h.z, 173);
    for (const [dx, dz] of [
        [0, 1],
        [1, 0],
        [0, -1],
        [-1, 0],
    ]) {
        const pos = (i) => ({ x: h.x + dx * i, z: h.z + dz * i });
        const at = (i) => {
            const p = pos(i);
            return s.sites.find((t) => t.x === p.x && t.z === p.z);
        };
        const mark = (i, v) => {
            const p = pos(i);
            stamp(p.x, p.z, v);
        };
        mark(1, 144);
        const section = at(3);
        const near = at(6);
        const passage = section &&
            edge(section) &&
            complete(section) &&
            (!section.hp || (section.kind === "gate" && section.open));
        if (section && !passage)
            continue;
        const meets = near &&
            complete(near) &&
            ["home", "mill", "market", "farm", "hall"].includes(near.kind);
        const road = [2, 3].some((i) => {
            const { x, z } = pos(i);
            return trackAt(s, x, z) === paved;
        });
        if (passage || meets || road)
            mark(2, 154);
        if (meets || passage)
            mark(3, 132);
        if (meets)
            mark(4, 143);
    }
}
// The same footfalls that expose a trail in the dirt thin the field margin.
export function fieldBank(s, h, i) {
    const dx = i === 0 || i === 3 ? 1 : -1, dz = i < 2 ? 1 : -1;
    const wear = Math.max(trackAt(s, h.x + dx, h.z + 2 * dz) ?? 0, trackAt(s, h.x + 2 * dx, h.z + dz) ?? 0, trackAt(s, h.x + 2 * dx, h.z + 2 * dz) ?? 0);
    return Math.max(0, 1 - wear / 10);
}
