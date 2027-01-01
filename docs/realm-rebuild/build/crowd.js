import { passing } from "./avenue.js";
import { shaftReach, pullAngle } from "./cart.js";
import { avoidPanels, opening } from "./gate.js";
import { sawyer } from "./coppice.js";
import { harvestTicks, toll, mill, unloading, complete, residence, edge, } from "./sim.js";
// Keep rendering offsets out of path costs, gate occupancy and snapshots.
export function room(s, x, z) {
    if (z < -10 && z > -44 && x > -10)
        return !!s.crossings?.some((c) => Math.abs(c.x - x) < 1.04);
    if (z < -10 && z > -44)
        return (Math.abs(x - toll.x) < (z < toll.z + 0.55 ? 0.48 : 1.08) &&
            z >= toll.z - 0.19);
    if (z <= -44
        ? x < -10.4 || x > 28.4 || z < -70.4
        : Math.abs(x) > 22.4 || z > 22.4)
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
// Keep the axle on the apron while hitching and when turning around
// a building corner. Rotate the team together to preserve hand contact.
export function steer(s, x, z, angle, previous = angle) {
    const clear = (a) => room(s, x + Math.sin(a) * shaftReach, z - Math.cos(a) * shaftReach);
    if (clear(angle))
        return angle;
    const side = Math.sin(previous - angle) < 0 ? -1 : 1;
    for (let i = 1; i <= 24; i++) {
        const da = (side * i * Math.PI) / 24;
        if (clear(angle + da))
            return angle + da;
        if (clear(angle - da))
            return angle - da;
    }
    return angle;
}
const slots = [{ x: 0, z: 0 }];
// Only the last arrivals in a full mill queue need the outer arc.
const overflow = [];
for (let ring = 1; ring <= 4; ring++) {
    const n = 6 * ring;
    for (let i = 0; i < n; i++) {
        const a = (2 * Math.PI * (i + 0.5 * (ring % 2))) / n;
        (ring === 4 ? overflow : slots).push({
            x: Math.sin(a) * 0.64 * ring,
            z: Math.cos(a) * 0.64 * ring,
        });
    }
}
const overflowSlots = [...slots, ...overflow];
// Local animation within a reserved croft. The entry cell is always the
// endpoint for the return trip, so reloading needs no extra navigation state.
export function reaping(s, w, fraction = 0) {
    if (w.phase !== "Harvesting")
        return;
    const h = s.sites.find((p) => p.id === w.job && p.kind === "farm");
    if (!h)
        return;
    const u = (w.x / 5 - h.x) / 2, v = (w.z / 5 - h.z) / 2;
    const t = Math.min(harvestTicks, w.time + fraction);
    const lerp = (a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
    const depth = 2 -
        1.12 * lerp(0, 8) -
        1.76 * lerp(14, 25) +
        1.76 * lerp(39, 50) +
        1.12 * lerp(56, harvestTicks);
    const side = lerp(1, 7) - 2 * lerp(29, 35) + lerp(56, 63);
    const cut = [8, 50, 35, 23].map((start) => lerp(start, start + 6));
    const entry = Math.round((Math.atan2(-u, v) * 2) / Math.PI);
    return {
        x: h.x + u * depth,
        z: h.z + v * depth,
        angle: Math.atan2(-u, v) + Math.PI * (1 + 0.5 * side - lerp(56, 63)),
        cut: [0, 1, 2, 3].map((i) => cut[(i - entry + 4) % 4]),
    };
}
export function standing(s, previous) {
    const placed = [], beds = [];
    const order = s.workers.map((_, i) => i);
    // Keep the last step to a counter clear even when an earlier worker
    // happens to be resting on the same simulation cell.
    const arrivals = s.workers.flatMap((w) => {
        if (w.phase === "Trading")
            return [{ id: w.id, x: w.x / 5, z: w.z / 5 }];
        if (w.phase !== "Supplying market" || w.path.length > 2)
            return [];
        const end = w.path.at(-1) ?? { x: w.x / 5, z: w.z / 5 };
        return [{ id: w.id, ...end }];
    });
    const line = s.workers
        .filter((w) => w.phase === "Waiting for scales")
        .sort((a, b) => b.time - a.time || a.id - b.id);
    // Place fixed carts first, then teams, then pedestrians. Restore the
    // worker order at the end so that names and follow targets stay stable.
    if (s.workers.some((w) => w.cart)) {
        const rank = (i) => !s.workers[i].cart
            ? 2
            : unloading(s.workers[i])
                ? -1
                : s.workers[i].phase === "Harvesting"
                    ? 0
                    : 1;
        order.sort((a, b) => rank(a) - rank(b));
    }
    for (const index of order) {
        const w = s.workers[index];
        const bed = w.phase === "Baking"
            ? { x: w.x / 5, z: w.z / 5 }
            : (reaping(s, w) ?? sawyer(s, w));
        if (bed) {
            if (w.cart)
                beds.push({ x: w.x / 5, z: w.z / 5 });
            placed.push({ x: bed.x, z: bed.z });
            continue;
        }
        const lane = Math.max(0, Math.min(1, (-w.z / 5 - 10) * 0.5, w.z / 5 - toll.z));
        let x = w.x / 5 +
            lane *
                (w.phase === "Building bridge"
                    ? 0
                    : w.cargo ||
                        (w.x !== toll.x * 5 && w.z < (w.path[0]?.z ?? -100) * 5)
                        ? 0.39
                        : -0.39), z = w.z / 5 + Math.max(0, line.indexOf(w)) * 0.72;
        const offset = passing(s, w);
        if (offset && room(s, offset.x, offset.z)) {
            x = offset.x;
            z = offset.z;
        }
        // Stand back from the new wall face to give the mallet and the
        // delivery bundle room. Do not back through a neighboring boundary.
        if (w.phase === "Building" || w.phase === "Delivering") {
            const site = s.sites.find((h) => h.id === w.job);
            if (site?.kind === "home" || site?.kind === "hall") {
                for (const space of [0.39, 0.18]) {
                    const u = x + ((x - site.x) * space) / 2;
                    const v = z + ((z - site.z) * space) / 2;
                    if (room(s, u, v)) {
                        x = u;
                        z = v;
                        break;
                    }
                }
            }
        }
        // Give residents shoulder room in front of shutters and flower boxes.
        if (w.phase === "At home") {
            const home = residence(s, w);
            if (home?.kind === "home") {
                const a = ((home.facing ?? Number(home.vertical)) * Math.PI) / 2;
                const u = x - Math.sin(a) * 0.15, v = z + Math.cos(a) * 0.15;
                if (room(s, u, v)) {
                    x = u;
                    z = v;
                }
            }
        }
        // Step toward home along the front of the stall so the walk home
        // does not take the idle villager back through the delivery.
        if (w.phase === "Idle" || w.phase === "Going home")
            for (const a of arrivals) {
                if (a.id === w.id || Math.hypot(x - a.x, z - a.z) >= 1)
                    continue;
                const carrier = s.workers.find((p) => p.id === a.id);
                const stall = s.sites.find((p) => p.id === carrier?.job);
                if (!stall)
                    continue;
                const destination = w.path[0] ?? residence(s, w) ?? s.sites[0];
                const dx = (a.z - stall.z) / 2, dz = (stall.x - a.x) / 2;
                if (Math.abs((x - a.x) * dz - (z - a.z) * dx) > 0.05)
                    continue;
                const dir = (destination.x - a.x) * dx + (destination.z - a.z) * dz < 0 ? -1 : 1;
                for (const offset of [dir, -dir]) {
                    const u = a.x + dx * offset, v = a.z + dz * offset;
                    if (room(s, u, v) && room(s, (x + u) / 2, (z + v) / 2)) {
                        x = u;
                        z = v;
                        break;
                    }
                }
            }
        const aim = pullAngle(w);
        const heading = aim === undefined ? undefined : steer(s, x, z, aim);
        const dx = heading === undefined ? 0 : shaftReach * Math.sin(heading);
        const dz = heading === undefined ? 0 : -shaftReach * Math.cos(heading);
        let best = { x, z }, clearance = -Infinity;
        const prior = previous?.[index];
        for (const delta of placed.length >= 20 ? overflowSlots : slots) {
            const u = x + delta.x, v = z + delta.z;
            // An endpoint across a wall is never a valid place to stand.
            if (delta !== slots[0] &&
                (!room(s, u, v) || !room(s, (x + u) / 2, (z + v) / 2)))
                continue;
            let d = 0.63;
            for (const q of placed)
                d = Math.min(d, Math.hypot(u - q.x, v - q.z));
            for (const b of beds)
                d = Math.min(d, 0.81 * Math.hypot(u - b.x, v - b.z));
            if (heading !== undefined) {
                const bx = u + dx, bz = v + dz;
                if (delta !== slots[0] && !room(s, bx, bz))
                    continue;
                for (const b of beds)
                    d = Math.min(d, 0.62 * Math.hypot(bx - b.x, bz - b.z));
                for (const q of placed)
                    d = Math.min(d, 0.81 * Math.hypot(bx - q.x, bz - q.z));
            }
            for (const a of arrivals)
                if (a.id !== w.id)
                    d = Math.min(d, Math.hypot(u - a.x, v - a.z) * 0.75);
            // Prefer the same side of a passing neighbour until the lane clears.
            const score = prior
                ? d -
                    0.12 * Math.hypot(u - prior.x, v - prior.z) -
                    0.065 * Math.hypot(delta.x, delta.z)
                : d;
            if (score > clearance) {
                best = { x: u, z: v };
                clearance = score;
                if (d >= 0.63 && (!prior || delta === slots[0]))
                    break;
            }
        }
        if (heading !== undefined)
            beds.push({ x: best.x + dx, z: best.z + dz });
        placed.push(best);
    }
    const result = [];
    order.forEach((idx, i) => (result[idx] = placed[i]));
    return result;
}
// The tick chooses a free standing place, but interpolating two opposing
// paths can still move someone through a loaded cart. Resolve that final
// overlap in the receiving yard. Treat both shafts and driver as one team.
function passHoists(s, poses, elapsed) {
    const teams = [];
    for (const [i, p] of poses.entries()) {
        const w = s.workers[i];
        const aim = pullAngle(w);
        const last = p.bearing ?? aim;
        if (aim === undefined || last === undefined)
            delete p.bearing;
        else
            p.bearing = steer(s, p.x, p.z, last +
                (1 - Math.exp(-elapsed * 0.018)) *
                    Math.atan2(Math.sin(aim - last), Math.cos(aim - last)), last);
        if (Math.abs(p.x - mill.x) > 4.5 || Math.abs(p.z - mill.z) > 3.35)
            continue;
        if (reaping(s, w) || w.phase === "Baking" || sawyer(s, w))
            continue;
        const a = p.bearing;
        const bed = a === undefined
            ? undefined
            : {
                x: p.x + shaftReach * Math.sin(a),
                z: p.z - shaftReach * Math.cos(a),
            };
        const mobility = unloading(w) ? 0 : bed ? 0.38 : 1;
        const nudge = (x, z) => {
            if (!mobility)
                return;
            const ok = (u, v) => room(s, p.x + u, p.z + v) && (!bed || room(s, bed.x + u, bed.z + v));
            if (!ok(x, z)) {
                if (x && ok(x, 0))
                    z = 0;
                else if (z && ok(0, z))
                    x = 0;
                else
                    return;
            }
            if (Math.hypot(p.x + x - w.x / 5, p.z + z - w.z / 5) > 1.55)
                return;
            p.x += x;
            p.z += z;
            if (bed) {
                bed.x += x;
                bed.z += z;
            }
        };
        teams.push({ p, bed, mobility, nudge });
    }
    for (let pass = 0; pass < 2; pass++)
        for (let i = 0; i < teams.length; i++) {
            const a = teams[i];
            for (let j = 0; j < i; j++) {
                const b = teams[j];
                const total = a.mobility + b.mobility;
                if (!total ||
                    Math.abs(a.p.x - b.p.x) > 3.2 ||
                    Math.abs(a.p.z - b.p.z) > 3.2)
                    continue;
                const separate = (p, q, r) => {
                    const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz);
                    if (d >= r)
                        return;
                    const scale = Math.min(0.18, r - d) / total;
                    const x = d ? (dx * scale) / d : scale, z = d ? (dz * scale) / d : 0;
                    a.nudge(x * a.mobility, z * a.mobility);
                    b.nudge(-x * b.mobility, -z * b.mobility);
                };
                separate(a.p, b.p, 0.64);
                if (a.bed)
                    separate(a.bed, b.p, 0.81);
                if (b.bed)
                    separate(a.p, b.bed, 0.81);
                if (a.bed && b.bed)
                    separate(a.bed, b.bed, 1.04);
            }
        }
}
export class Crowd {
    world;
    tick = -1;
    poses = [];
    goals = [];
    update(s, elapsed, subtick = 0) {
        // At 6× the cart can already be through a turn between frames.
        // Keep the axle with the team instead of trailing several cells.
        const lag = s === this.world ? s.tick - this.tick : 0;
        if (s !== this.world || s.tick !== this.tick) {
            if (this.world !== s)
                this.poses = [];
            this.goals = standing(s, this.poses);
            this.tick = s.tick;
            this.world = s;
        }
        const k = 1 - Math.exp(-elapsed * (lag > 1 ? 0.058 : 0.018));
        this.goals.forEach((to, i) => {
            const p = this.poses[i];
            if (!p) {
                this.poses[i] = { ...to };
                return;
            }
            p.x += (to.x - p.x) * k;
            p.z += (to.z - p.z) * k;
        });
        passHoists(s, this.poses, elapsed);
        for (const gate of s.sites) {
            if (gate.swing === undefined)
                continue;
            const amount = opening(gate, subtick);
            this.poses.forEach((p, i) => {
                const w = s.workers[i];
                avoidPanels(gate, amount, p, { x: w.x / 5, z: w.z / 5 });
            });
        }
        return this.poses;
    }
}
// The same dyes identify villagers on the map and in the crew list.
export const dyes = [
    0x246361, 0xb64331, 0x344f89, 0x8c452e, 0x794070, 0x2f8180, 0x715599,
    0x487046, 0xb87629, 0x465b7e, 0xa45261, 0x597a91, 0x59642c, 0xa26339,
    0x813343, 0x326d85, 0x9c5024, 0x1c7562, 0x685593, 0xc09241, 0x256c91,
    0xa63256, 0x577939, 0x826097,
];
// One full cycle advances four half-strides. During the planted half,
// retreat at walking speed relative to the hips. Return on a raised arc.
export const strideLength = 0.248;
export function walkPose(cycle, pace, stride = 4 * strideLength, crouch = 0, plant) {
    const phase = cycle / (Math.PI * 2);
    function foot(side) {
        const t = (phase + (side < 0 ? 0.5 : 0)) % 1;
        // A runner spends less of each stride on the ground. The ankle still
        // travels the exact same distance as the body while the sole is planted.
        const stance = (2 * strideLength) / stride;
        const planted = t < stance;
        const u = planted ? t / stance : (t - stance) / (1 - stance);
        const z = strideLength *
            pace *
            (planted ? 1 - 2 * u : -1 + 2 * u - Math.sin(u * 2 * Math.PI) * 0.49);
        const flight = 1 - stance * 2;
        const high = planted
            ? 0
            : (0.095 + flight * 0.14) *
                Math.sin(u * Math.PI) *
                (1 + flight * 0.38 * Math.cos(u * Math.PI)) *
                pace;
        return plant ? plant(side, z, high) : { z, high, shift: 0 };
    }
    const left = foot(-1), right = foot(1);
    const upper = 0.266, lower = 0.224;
    const reach = (f) => Math.sqrt((upper + lower - 0.001) ** 2 - f.z * f.z) + f.high;
    const height = Math.min(reach(left), reach(right), upper + lower + 0.014) - crouch;
    function leg(f) {
        const y = height - f.high;
        const knee = Math.acos(Math.min(1, Math.max(-1, (y * y + f.z * f.z - upper * upper - lower * lower) /
            (2 * upper * lower))));
        const hip = Math.atan2(-f.z, y) -
            Math.atan2(lower * Math.sin(knee), upper + lower * Math.cos(knee));
        return { ...f, knee, hip };
    }
    return { lift: height - upper - lower, left: leg(left), right: leg(right) };
}
// Complexion and hair tints in the same stable order as the crew.
export const features = [
    [0xe3a578, 0x65331e],
    [0x9b5739, 0x30242a],
    [0xf1b589, 0xb45029],
    [0xb87552, 0x3d2821],
    [0xedb68d, 0x83452b],
    [0x88472f, 0x271e20],
    [0xefbe9f, 0x9b3f21],
    [0xc48557, 0x453128],
    [0xbe7851, 0x51241d],
    [0x91492e, 0x292532],
    [0xde9c71, 0x9c9b96],
    [0xf0b690, 0x492827],
    [0xf3be84, 0xb07a3b],
    [0xb36f48, 0x282129],
    [0xcf8659, 0x4c312a],
    [0xc4815b, 0x655752],
    [0x8f5235, 0x3b2222],
    [0xffce9c, 0x8b4e36],
    [0xb57647, 0x312727],
    [0xe2ab86, 0x463026],
    [0xb67848, 0x23252b],
    [0xf1c29d, 0x8d4527],
    [0x964d32, 0x351b22],
    [0xecab83, 0xd6b382],
];
