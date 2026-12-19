import { complete, edge, footprint, key, mill, onMap, same, search, } from "./sim.js";
const hitTicks = 40;
export function spawn(id, entry, hp) {
    return {
        id,
        hp,
        x: entry.x * 5,
        z: entry.z * 5,
        path: [],
        revision: -1,
        halfStep: false,
        target: 0,
        windup: 0,
    };
}
// A raider between cells occupies both endpoints until the step finishes.
// The caller supplies the proposed footprint, e.g. the *closed* gate.
export function overlapsFoe(f, h) {
    const cells = footprint(h);
    for (const x of [Math.floor(f.x / 5), Math.ceil(f.x / 5)])
        for (const z of [Math.floor(f.z / 5), Math.ceil(f.z / 5)])
            if (cells.has(key(x, z)))
                return true;
    return false;
}
function solid(h) {
    return ((complete(h) || h.repair) &&
        edge(h) &&
        h.hp > 0 &&
        !(h.kind === "gate" && h.open));
}
function passage(h, p) {
    return h.vertical
        ? p.x === h.x && Math.abs(p.z - h.z) <= 1
        : p.z === h.z && Math.abs(p.x - h.x) <= 1;
}
// Search the real terrain with just the three breakable cells per wall
// exposed. Posts stay impassable. With roads ignored, each 5-cost step is
// ten ticks, so one 40-tick blow costs as much as four extra steps.
function approach(s, from, f) {
    const work = new Map();
    const sites = s.sites.map((h) => {
        if (!solid(h))
            return h;
        const progress = h.id === f?.target ? f.windup : 0;
        const cost = Math.ceil((h.hp * hitTicks - progress) / 2);
        for (let i = -1; i <= 1; i++)
            work.set(key(h.x + (h.vertical ? 0 : i), h.z + (h.vertical ? i : 0)), cost);
        return { ...h, hp: 0 };
    });
    return (search({ ...s, sites, tracks: {} }, from, [mill], new Set(), work) ?? []);
}
export function forecastApproach(s, entry) {
    return [entry, ...approach(s, entry)];
}
export function march(s, f) {
    if (!(f.x % 5 || f.z % 5)) {
        const here = { x: f.x / 5, z: f.z / 5 };
        if (same(here, mill))
            return "mill";
        if (s.revision !== f.revision || !f.path.length) {
            f.path = approach(s, here, f);
            f.revision = s.revision;
        }
        const next = f.path[0];
        const wall = next && s.sites.find((h) => solid(h) && passage(h, next));
        if (wall) {
            if (wall.id !== f.target)
                f.windup = 0;
            f.halfStep = false;
            f.target = wall.id;
            if (++f.windup < hitTicks)
                return "move";
            f.windup = 0;
            s.revision++;
            if (--wall.hp)
                return "strike";
            delete wall.closing;
            delete wall.swing;
            return "breach";
        }
        f.target = f.windup = 0;
    }
    const next = f.path[0];
    if (!next)
        return "move";
    f.halfStep = !f.halfStep;
    if (f.halfStep)
        return "move";
    f.x += Math.sign(next.x * 5 - f.x);
    f.z += Math.sign(next.z * 5 - f.z);
    if (next.x * 5 === f.x && next.z * 5 === f.z) {
        f.path.shift();
        if (same(next, mill))
            return "mill";
    }
    return "move";
}
export function validateFoe(s, f) {
    if (!f ||
        !onMap(f, 5) ||
        (f.x % 5 && f.z % 5) ||
        (f.x === mill.x * 5 && f.z === mill.z * 5) ||
        !Number.isInteger(f.id) ||
        f.id < 1 ||
        f.id > 32 ||
        !Number.isInteger(f.hp) ||
        f.hp < 1 ||
        f.hp > 12 ||
        typeof f.halfStep !== "boolean" ||
        !Number.isSafeInteger(f.revision) ||
        f.revision < -1 ||
        f.revision > s.revision ||
        !Number.isInteger(f.windup) ||
        f.windup < 0 ||
        f.windup >= hitTicks ||
        !Number.isSafeInteger(f.target) ||
        f.target < 0 ||
        !Array.isArray(f.path) ||
        f.path.length > 45 * 33 + 24 ||
        s.sites.some((h) => (complete(h) || h.repair) && overlapsFoe(f, h)))
        return false;
    if (f.revision === -1)
        return !(f.x % 5 ||
            f.z % 5 ||
            f.path.length ||
            f.halfStep ||
            f.target ||
            f.windup);
    if (!f.path.length)
        return false;
    // Another raider can open the gap later in this same tick. Keep the
    // previous target until the next march, even if its HP is already zero.
    if (f.target) {
        const h = s.sites.find((h) => h.id === f.target);
        if (!h ||
            !edge(h) ||
            !f.path[0] ||
            !passage(h, f.path[0]) ||
            (f.revision === s.revision && (!solid(h) || !f.windup)) ||
            f.halfStep ||
            f.x % 5 ||
            f.z % 5)
            return false;
    }
    else if (f.windup)
        return false;
    const seen = new Set();
    // A completed building or a gate order can invalidate the route while
    // its owner is between cells. Only the current step is still committed
    // in that case. A current route must avoid houses and solid posts.
    if (f.revision === s.revision)
        for (const h of s.sites)
            if (complete(h) || h.repair)
                for (const k of footprint(solid(h) ? { ...h, hp: 0 } : h))
                    seen.add(k);
    if (!(f.x % 5 || f.z % 5))
        seen.add(key(f.x / 5, f.z / 5));
    let at = f;
    for (const p of f.path) {
        if (!p || !onMap(p) || seen.has(key(p.x, p.z)))
            return false;
        seen.add(key(p.x, p.z));
        const dx = Math.abs(p.x * 5 - at.x), dz = Math.abs(p.z * 5 - at.z);
        if ((dx && dz) || !(dx + dz) || dx + dz > 5)
            return false;
        at = { x: p.x * 5, z: p.z * 5 };
    }
    return same(f.path[f.path.length - 1], mill);
}
