// Flood adjoining lots, treating *every* ordered section as a boundary.
// This retains the outline during repairs and building. A missing section
// leaks to the map edge. The edge of the playable meadow is never a wall.
export function ward(s, market) {
    const key = (x, z) => x + 64 * z;
    const walls = new Map(s.sites
        .filter((h) => h.kind === "wall" || h.kind === "gate")
        .map((h) => [key(h.x, h.z), h]));
    const lots = [{ x: market.x, z: market.z }];
    const inside = new Set([key(market.x, market.z)]);
    const rim = new Set();
    let enclosed = true;
    for (const a of lots) {
        for (const [dx, dz] of [
            [6, 0],
            [-6, 0],
            [0, 6],
            [0, -6],
        ]) {
            const x = a.x + dx, z = a.z + dz;
            const h = walls.get(key(a.x + dx / 2, a.z + dz / 2));
            if (h) {
                // An internal spur can be approached from both sides.
                if (rim.has(h))
                    rim.delete(h);
                else
                    rim.add(h);
            }
            else if (Math.abs(x) > 18 || z < -6 || z > 18)
                enclosed = false;
            else if (!inside.has(key(x, z))) {
                inside.add(key(x, z));
                lots.push({ x, z });
            }
        }
    }
    const buildings = s.sites.filter((h) => inside.has(key(h.x, h.z)));
    return { lots, rim: [...rim], enclosed, buildings };
}
