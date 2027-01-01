import { edge } from "./sim.js";
// At yaw zero each projected point has depth d - (z - centerZ) cos(pitch)
// - y sin(pitch). Solve the viewport constraints for the smallest distance
// which keeps all occupied corners between the HUD and the building palette.
export function townView(s, width, height, top, bottom, landmarks = [], routeOnly = false) {
    const pitch = 1.41, c = Math.cos(pitch), k = Math.sin(pitch), focal = 1.05 * height;
    let x0 = -9, x1 = 9;
    const points = [];
    const occupied = routeOnly
        ? landmarks
        : [...s.sites, ...s.plazas, ...landmarks];
    for (const h of occupied) {
        const section = "kind" in h && edge(h);
        const dx = section && h.vertical ? 1.35 : 3;
        const dz = section && !h.vertical ? 1.35 : 3;
        const tall = "kind" in h
            ? h.kind === "mill" || h.kind === "hall" || h.belfry
                ? 10
                : h.kind === "farm"
                    ? 2
                    : h.kind === "wall"
                        ? 3.6
                        : 6.4
            : 0;
        x0 = Math.min(x0, h.x - dx);
        x1 = Math.max(x1, h.x + dx);
        for (const i of [-1, 1])
            for (const j of [-1, 1]) {
                const x = h.x + i * dx, z = h.z + j * dz;
                points.push({ x, z, y: 0 }, { x, z, y: tall });
            }
    }
    const x = (x0 + x1) / 2;
    const lower = (Math.min(height, bottom) - height / 2 - 7) / focal;
    const upper = (Math.max(0, top) - height / 2 + 7) / focal;
    const half = Math.max(1, width / 2 - 12);
    let dist = 44, z = 6;
    // Keep the north shore and its bridge approaches inside the usable
    // strip on landscape phones, even while the palette is open.
    const limit = s.crossings?.length ? 255 : 124;
    let lo = dist, hi = limit;
    for (let t = 0; t < 14; t++) {
        const mid = (lo + hi) / 2;
        let near = -44, far = 34, side = -44;
        for (const p of points) {
            const depth = mid - p.y * k;
            near = Math.max(near, p.z - (lower * depth + p.y * c) / (k + lower * c));
            side = Math.max(side, p.z - (depth - (Math.abs(p.x - x) * focal) / half) / c);
            far = Math.min(far, p.z - (upper * depth + p.y * c) / (k + upper * c));
        }
        if (near > far || side > (near + far) * 0.5)
            lo = mid;
        else {
            hi = mid;
            z = (near + far) * 0.5;
            dist = mid;
        }
    }
    if (dist === 44) {
        dist = limit;
        z =
            (s.crossings?.length ? -18 : 6) +
                ((height - bottom - top) * dist) / (2 * focal);
    }
    return { x, z, pitch, yaw: 0, dist };
}
