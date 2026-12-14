import { complete, edge } from "./sim.js";
// Keep rendering offsets out of path costs, gate occupancy and snapshots.
export function room(s, x, z) {
    if (z < -10)
        return Math.abs(x + 16) < 1.08 && z >= -34.8;
    if (Math.abs(x) > 22.4 || z > 22.4)
        return false;
    for (const h of s.sites) {
        if (!complete(h) && !h.repair && !h.work)
            continue;
        const u = Math.abs(h.x - x), v = Math.abs(h.z - z);
        if (u > 3.28 || v > 3.28)
            continue;
        if (!edge(h)) {
            if (Math.max(u, v) < 1.997)
                return false;
        }
        else if ((h.vertical ? u : v) < 0.79) {
            const along = h.vertical ? v : u;
            if (along <= 3.25 &&
                (along >= 1.29 || (h.hp && !(h.kind === "gate" && h.open))))
                return false;
        }
    }
    return true;
}
const slots = [{ x: 0, z: 0 }];
for (let ring = 1; ring <= 3; ring++) {
    const n = 6 * ring;
    for (let i = 0; i < n; i++) {
        const a = (2 * Math.PI * (i + 0.5 * (ring % 2))) / n;
        slots.push({ x: Math.sin(a) * 0.64 * ring, z: Math.cos(a) * 0.64 * ring });
    }
}
export function standing(s) {
    const placed = [];
    for (const w of s.workers) {
        const x = w.x / 5, z = w.z / 5;
        let best = { x, z }, clearance = 0;
        for (const delta of slots) {
            const u = x + delta.x, v = z + delta.z;
            // An endpoint across a wall is never a valid place to stand.
            if (delta !== slots[0] &&
                (!room(s, u, v) || !room(s, (x + u) / 2, (z + v) / 2)))
                continue;
            let d = 0.63;
            for (const q of placed)
                d = Math.min(d, Math.hypot(u - q.x, v - q.z));
            if (d > clearance) {
                best = { x: u, z: v };
                clearance = d;
                if (d >= 0.63)
                    break;
            }
        }
        placed.push(best);
    }
    return placed;
}
export class Crowd {
    world;
    tick = -1;
    poses = [];
    goals = [];
    update(s, elapsed) {
        if (s !== this.world || s.tick !== this.tick) {
            this.goals = standing(s);
            if (this.world !== s)
                this.poses = [];
            this.tick = s.tick;
            this.world = s;
        }
        const k = 1 - Math.exp(-elapsed * 0.018);
        this.goals.forEach((to, i) => {
            const p = this.poses[i];
            if (!p) {
                this.poses[i] = { ...to };
                return;
            }
            p.x += (to.x - p.x) * k;
            p.z += (to.z - p.z) * k;
        });
        return this.poses;
    }
}
// The same dyes identify villagers on the map and in the crew list.
export const dyes = [
    0x246361, 0xb64331, 0x344f89, 0x8c452e, 0x794070, 0x2f8180, 0x715599,
    0x487046, 0xb87629, 0x465b7e, 0xa45261, 0x597a91, 0x59642c, 0xa26339,
    0x813343, 0x326d85,
];
