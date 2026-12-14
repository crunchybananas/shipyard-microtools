export const hz = 20;
export function initial(seed = 935) {
    return {
        version: 1,
        tick: 0,
        seed,
        next: 2,
        homes: [{ id: 1, x: 8, z: -4, paint: 0, kind: "home", hp: 2 }],
        job: null,
        phase: "Idle",
        progress: 0,
        x: 0,
        z: 10,
        path: [],
    };
}
export const wall = (s) => s.homes.find((h) => h.kind === "wall");
export function reason(s, x, z, kind = "home") {
    if (s.phase !== "Idle")
        return "Worker busy";
    if (kind === "wall" && wall(s))
        return "One wall in this trial";
    if (!Number.isInteger(x / 4) ||
        !Number.isInteger(z / 4) ||
        Math.abs(x) > 12 ||
        z < -8 ||
        z > 8)
        return "Choose land inside the meadow";
    if ((x === -8 && z === -4) || s.homes.some((h) => h.x === x && h.z === z))
        return "Already occupied";
    return "";
}
// Search the meter grid. One step takes five fixed ticks.
export function route(s, x, z) {
    const start = { x: s.x / 5, z: s.z / 5 };
    const q = [start], prev = new Map(), seen = new Set([start.x + 64 * start.z]);
    for (const p of q) {
        if (p.x === x && p.z === z) {
            const path = [];
            for (let a = p; a !== start; a = prev.get(a))
                path.push(a);
            return path.reverse();
        }
        for (const [dx, dz] of [
            [0, 1],
            [0, -1],
            [1, 0],
            [-1, 0],
        ]) {
            const a = { x: p.x + dx, z: p.z + dz }, k = a.x + 64 * a.z;
            if (seen.has(k) || Math.abs(a.x) > 14 || Math.abs(a.z) > 10)
                continue;
            seen.add(k);
            if (Math.abs(a.x + 8) < 2 && Math.abs(a.z + 4) < 2)
                continue;
            if (s.homes.some((h) => h.kind === "home"
                ? Math.abs(a.x - h.x) < 2 && Math.abs(a.z - h.z) < 2
                : a.z === h.z &&
                    Math.abs(a.x - h.x) < 2 &&
                    (h.hp > 0 || a.x !== h.x)))
                continue;
            prev.set(a, p);
            q.push(a);
        }
    }
    throw Error("Unreachable");
}
export function step(s, cmd) {
    if (cmd) {
        if (cmd.tick !== s.tick || s.phase !== "Idle")
            throw Error("Invalid order");
        const w = wall(s);
        if ("x" in cmd && (cmd.type === "wall" || cmd.type === "home")) {
            if (reason(s, cmd.x, cmd.z, cmd.type))
                throw Error("Invalid lot");
            s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0;
            s.job = {
                id: s.next++,
                x: cmd.x,
                z: cmd.z,
                paint: s.seed >>> 30,
                kind: cmd.type,
                hp: 2,
            };
        }
        else if (w && cmd.type === "weather" && w.hp > 0) {
            w.hp--;
        }
        else if (w && cmd.type === "repair" && w.hp < 2) {
            s.job = { ...w, hp: 2 };
        }
        else if (w && cmd.type === "cross") {
            s.phase = "Approaching";
            s.path = route(s, w.x, w.z + 2);
        }
        else
            throw Error("Invalid order");
        if (s.job) {
            s.phase = "To the mill";
            s.path = route(s, -6, -2);
        }
    }
    s.tick++;
    if (s.path.length) {
        const a = s.path[0];
        s.x += Math.sign(a.x * 5 - s.x);
        s.z += Math.sign(a.z * 5 - s.z);
        if (s.x === a.x * 5 && s.z === a.z * 5)
            s.path.shift();
        return;
    }
    const w = wall(s);
    if (s.phase === "Approaching" && w) {
        s.phase = "Crossing";
        s.path = route(s, w.x, w.z - 2);
        return;
    }
    if (s.phase === "Crossing") {
        s.phase = "Idle";
        return;
    }
    const j = s.job;
    if (!j)
        return;
    function work(duration, next) {
        if (++s.progress === duration) {
            s.progress = 0;
            s.phase = next;
            return true;
        }
    }
    switch (s.phase) {
        case "To the mill":
            s.phase = "Gathering timber";
            break;
        case "Gathering timber":
            if (work(34, "Carrying timber"))
                s.path = route(s, j.x, j.z + 2);
            break;
        case "Carrying timber":
            s.phase = "Delivering";
            break;
        case "Delivering":
            work(15, "Building");
            break;
        case "Building":
            if (work(90, "Idle")) {
                s.homes = s.homes.filter((h) => h.id !== j.id);
                s.homes.push(j);
                s.job = null;
            }
    }
}
export function restore(raw) {
    const s = JSON.parse(raw);
    const integer = Number.isSafeInteger;
    const validSite = (h) => h &&
        integer(h.id) &&
        h.id > 0 &&
        integer(h.paint) &&
        h.paint >= 0 &&
        h.paint < 4 &&
        (h.kind === "home" || h.kind === "wall") &&
        integer(h.hp) &&
        h.hp >= 0 &&
        h.hp <= 2 &&
        !reason(initialEmpty(), h.x, h.z);
    function initialEmpty() {
        const world = initial();
        world.homes = [];
        return world;
    }
    const phases = [
        "Idle",
        "Approaching",
        "Crossing",
        "To the mill",
        "Gathering timber",
        "Carrying timber",
        "Delivering",
        "Building",
    ];
    const point = (p) => integer(p.x) && integer(p.z) && Math.abs(p.x) <= 14 && Math.abs(p.z) <= 10;
    if (s.version !== 1 ||
        !Array.isArray(s.homes) ||
        !integer(s.tick) ||
        s.tick < 0 ||
        !integer(s.seed) ||
        !integer(s.next) ||
        !integer(s.progress) ||
        s.progress < 0 ||
        s.progress >= 90 ||
        !integer(s.x) ||
        !integer(s.z) ||
        Math.abs(s.x) > 70 ||
        Math.abs(s.z) > 50 ||
        !Array.isArray(s.path) ||
        !s.path.every(point) ||
        !s.homes.every(validSite) ||
        !phases.includes(s.phase) ||
        (phases.indexOf(s.phase) >= 3
            ? !s.job || !validSite(s.job)
            : s.job !== null) ||
        (["Approaching", "Crossing"].includes(s.phase) && !wall(s)) ||
        (!s.path.length && (s.x % 5 !== 0 || s.z % 5 !== 0)))
        throw Error("Unsupported save");
    return s;
}
export class LocalTransport {
    pending;
    send(c) {
        this.pending = structuredClone(c);
    }
    advance(s) {
        step(s, this.pending);
        this.pending = undefined;
    }
}
