import { staffPass } from "./refuge.js";
import { staffFlock, pasture } from "./flock.js";
import { deliverBasket, divertToMill, ovenFor } from "./bread.js";
import { sendPorters, dryLimit, staffLoft, workLoft, provisionTrip, winterBell, winterOrder, winterPhases, winterHold, recoveryTrade, canReap, summerCrops, cold, iceUnderfoot, checkWinter, } from "./frost.js";
import { banks, bankAt, bridgeFee, bridgeStone, spanLength, northCell, northernLand, roadCell, insidePlots, openBank, clearing, clearingWork, landCost, lodgeCost, expanded, villagePlots, spring, ledge, hasBridge, riverRoadZ, roadCrewX, roadLength, roadWork, } from "./crossings.js";
import { riverStep, docked } from "./tide.js";
import { setAside } from "./provisions.js";
import { assigned, callDriver, driveCart } from "./convoy.js";
import { actSiege, siegeOutcome, advanceSiege, checkSiege, } from "./siege.js";
import { overlapsFoe } from "./assault.js";
import { ward } from "./ward.js";
import { roll } from "./ruts.js";
import { counter, tradeTicks, marketRest, stowTicks } from "./exchange.js";
import { duration, workZone } from "./staging.js";
import { swingTicks } from "./gate.js";
export const hz = 20;
export const freightTicks = 66 * hz;
export const regrowTicks = 480;
export const harvestTicks = 64;
export const ripenTicks = 200;
export const arrivalTicks = 200;
export const arrivalGrain = 4;
export const ovenCost = 12;
export const bakeTicks = 88;
export const breadPrice = 6;
export const cartCost = 9;
export const cartLoad = 6;
export const unloadTicks = 16;
export const grainTargets = [0, 12, 24, 48, null];
export const breadExport = 11;
export const labels = {
    hall: "Guildhall",
    home: "Cottage",
    wood: "Woodyard",
    quarry: "Quarry",
    farm: "Croft",
    market: "Market",
    wall: "Wall",
    gate: "Gate",
    mill: "Mill",
};
export const grains = ["Wheat", "Millet", "Oats", "Barley"];
function validCrop(p) {
    return (p.crop === undefined ||
        (p.kind === "farm" &&
            Number.isInteger(p.crop) &&
            p.crop >= 0 &&
            p.crop < grains.length));
}
export const edge = (p) => p.kind === "wall" || p.kind === "gate";
export { duration };
export const strength = (h) => (h.masonry ? 3 : 2);
export const stoneTarget = 8;
export const toll = { x: -16, z: -34 };
export const mill = { x: -6, z: -4 };
export const bays = [
    { x: mill.x - 2, z: mill.z },
    mill,
    { x: mill.x + 2, z: mill.z },
];
const names = [
    "Brynne",
    "Ivor",
    "Petra",
    "Aldwin",
    "Liana",
    "Rowen",
    "Sibyl",
    "Juna",
    "Ferra",
    "Cedric",
    "Wren",
    "Hestia",
    "Quillan",
    "Merek",
    "Dahlia",
    "Lilian",
    "Elowen",
    "Caspian",
    "Arden",
    "Nessa",
    "Corin",
    "Esme",
    "Robin",
    "Morwen",
];
export const priorities = ["General", "Build", "Harvest", "Trade"];
export function worker(id, x, z) {
    return newWorker(id, x, z);
}
function newWorker(id, x, z) {
    return {
        id,
        name: names[id - 1],
        priority: "General",
        x: x * 5,
        z: z * 5,
        job: 0,
        home: id === 2 || id === 3 ? 2 : 0,
        cargo: 0,
        source: 0,
        timber: 0,
        stone: 0,
        payment: 0,
        bread: false,
        phase: "Idle",
        time: 0,
        path: [],
        revision: -1,
        blocked: false,
    };
}
export function site(id, p, paint = 0, work = duration) {
    return {
        x: p.x,
        z: p.z,
        kind: p.kind,
        vertical: p.vertical,
        ...(p.crop !== undefined ? { crop: p.crop } : {}),
        ...(p.belfry ? { belfry: true } : {}),
        ...(p.facing === undefined ? {} : { facing: p.facing }),
        id,
        paint,
        work,
        open: p.kind === "gate",
        hp: 2,
        repair: false,
        ready: 0,
        stock: 0,
        output: 0,
    };
}
export function initial(seed = 935) {
    return {
        version: 2,
        ...{},
        tick: 0,
        seed,
        next: 3,
        revision: 0,
        grain: 8,
        reserveGrain: false,
        grainTarget: null,
        stone: 0,
        coins: 0,
        freight: [],
        ruts: {},
        tracks: {},
        plazas: [],
        trackVersion: 0,
        sites: [
            site(1, { kind: "mill", x: -6, z: -6, vertical: false }),
            site(2, { kind: "home", x: 6, z: 0, vertical: false }),
        ],
        workers: [worker(1, 0, 1), worker(2, -2, 2), worker(3, 2, 2)],
    };
}
export const schedules = ["Normal", "Next", "Hold"];
export const complete = (h) => h.work === duration;
export const same = (a, b) => a.x === b.x && a.z === b.z;
export const center = (n) => Math.round(n / 6) * 6;
export function snap(p, kind, vertical = false) {
    const dx = edge({ ...p, kind, vertical }) && vertical ? 3 : 0, dz = edge({ ...p, kind, vertical }) && !vertical ? 3 : 0;
    const plan = {
        x: center(p.x - dx) + dx,
        z: center(p.z - dz) + dz,
        kind,
        vertical,
    };
    if ((kind === "wood" || kind === "quarry") && same(plan, hinterland[kind]))
        plan.vertical = hinterland[kind].vertical;
    return plan;
}
export function line(p, n) {
    return Array.from({ length: n }, (_, i) => ({
        ...p,
        x: p.x + (p.vertical ? 0 : i * 6),
        z: p.z + (p.vertical ? i * 6 : 0),
    }));
}
// The selected plots are inside the new boundary. Traverse clockwise and
// keep shared walls when adjacent districts reuse an edge.
export function perimeter(a, b) {
    const west = Math.min(a.x, b.x), east = Math.max(a.x, b.x);
    const north = Math.min(a.z, b.z), south = Math.max(a.z, b.z);
    if (!!bankAt(a) !== !!bankAt(b) ||
        [a, b].some((p) => !Number.isInteger(p.x / 6) ||
            !Number.isInteger(p.z / 6) ||
            !((Math.abs(p.x) <= 18 && p.z >= -6 && p.z <= 18) || bankAt(p))))
        return [];
    const across = 1 + (east - west) / 6, down = 1 + (south - north) / 6;
    return [
        ...line({ kind: "wall", vertical: false, x: west, z: north - 3 }, across),
        ...line({ kind: "wall", vertical: true, x: east + 3, z: north }, down),
        ...line({ kind: "wall", vertical: false, x: west, z: south + 3 }, across).reverse(),
        ...line({ kind: "wall", vertical: true, x: west - 3, z: north }, down).reverse(),
    ];
}
export function enclosure(s, a, b, entrance) {
    const sides = perimeter(a, b);
    const existing = s.sites.filter((h) => edge(h) && sides.some((p) => same(h, p)));
    const vacant = sides.filter((p) => !existing.some((h) => same(h, p)));
    const south = { x: (a.x + b.x) / 2, z: Math.max(a.z, b.z) + 3 };
    const goal = entrance ?? south;
    const distance = (p) => (p.x - goal.x) ** 2 + (p.z - goal.z) ** 2;
    const gate = !entrance && existing.some((h) => h.kind === "gate" || h.fittingGate)
        ? undefined
        : vacant.slice().sort((l, r) => distance(l) - distance(r))[0];
    // Commission the gate first. Its arch remains passable as the ring closes.
    const plans = gate
        ? [{ ...gate, kind: "gate" }, ...vacant.filter((p) => p !== gate)]
        : vacant;
    return { plans, existing, gate, valid: sides.length > 0 };
}
export const canopies = ["Madder", "Jade", "Sunburst", "Plum"];
export const designs = ["Hearth", "Slate loft", "Gallery", "Porch"];
export const nextSeed = (seed) => (Math.imul(seed, 1664525) + 1013904223) >>> 0;
// These two sites sit beyond the meadow, with the working face on its
// existing path network. Only the indicated industry fits each shelf.
export const hinterland = {
    wood: { x: -24, z: 6, vertical: false, kind: "wood", name: "West grove" },
    quarry: {
        x: 12,
        z: -12,
        vertical: true,
        kind: "quarry",
        name: "North ridge",
    },
};
export function outpost(h) {
    if (h.kind !== "wood" && h.kind !== "quarry")
        return;
    const place = hinterland[h.kind];
    if (same(h, place) && h.vertical === place.vertical)
        return place;
}
// Each thaw exposes a new layer at a quarry. The limit belongs to the
// stone beneath the lot, so changing owners or rebuilding cannot reset it.
// A defeated settlement may rebuild without rationing stone.
export const seasonalYield = (h) => same(h, ledge) ? 4 : same(h, hinterland.quarry) ? 3 : 2;
export function cropWait(s, h) {
    return cold(s) && !same(h, spring) ? 2 * ripenTicks : ripenTicks;
}
export function cutsLeft(s, h) {
    const f = s.frost;
    if (!f || f.summer === "rebuild")
        return Infinity;
    const seam = f.seams?.find((p) => same(p, h));
    return seasonalYield(h) - (seam?.cuts ?? 0);
}
function takeStone(s, h) {
    const f = s.frost;
    if (!f || f.summer === "rebuild")
        return;
    const rock = (f.seams ??= []).find((q) => same(q, h));
    if (rock)
        rock.cuts++;
    else
        f.seams.push({ x: h.x, z: h.z, cuts: 1 });
}
export function recoveryTicks(h, s) {
    const wait = h.kind === "wood"
        ? regrowTicks
        : h.kind === "quarry" && s?.frost && !s.frost.summer
            ? 90 * hz
            : ripenTicks;
    if (h.kind === "quarry" && same(h, ledge))
        return s?.frost && !s.frost.summer ? 30 * hz : ripenTicks / 2;
    return wait / (outpost(h) ? 2 : 1);
}
function onLand(s, p) {
    return ((Math.abs(p.x) <= 21 && p.z >= -9 && p.z <= 21) ||
        !!outpost(p) ||
        northernLand(s, p));
}
export function reason(s, p) {
    if (!validCrop(p) ||
        !Object.hasOwn(labels, p.kind) ||
        p.kind === "mill" ||
        typeof p.vertical !== "boolean" ||
        (p.belfry !== undefined && (p.kind !== "gate" || p.belfry !== true)) ||
        (p.paint !== undefined && p.kind !== "home" && p.kind !== "market") ||
        (p.facing !== undefined && p.kind !== "home" && p.kind !== "market") ||
        [p.paint, p.facing].some((n) => n !== undefined && (!Number.isInteger(n) || n < 0 || n > 3)) ||
        !same(p, snap(p, p.kind, p.vertical)))
        return "Invalid plan";
    if (!onLand(s, p)) {
        const bank = bankAt(p);
        if (bank)
            return openBank(s, bank)
                ? "Choose More land in " + bank.name + " first"
                : "Open a route to " + bank.name + " first";
        if (same(p, hinterland.wood))
            return "West grove · Woodyard only";
        if (same(p, hinterland.quarry))
            return "North ridge · Quarry only";
        return s.crossings?.length
            ? "Choose an open plot in town or a river village"
            : "Too far out · Stay on the meadow";
    }
    if (p.kind === "hall" && s.sites.some((h) => h.kind === "hall"))
        return "A guildhall is already planned";
    if (s.sites.some((h) => same(h, p)))
        return "Something is already here";
    return "";
}
export const key = (x, z) => x + 64 * z;
const offset = (h, a, b) => ({
    x: h.x + (h.vertical ? b : a),
    z: h.z + (h.vertical ? a : b),
});
export function yardPoint(h, u, v) {
    switch (h.facing ?? Number(h.vertical)) {
        case 1:
            return { x: h.x - v, z: h.z + u };
        case 2:
            return { x: h.x - u, z: h.z - v };
        case 3:
            return { x: h.x + v, z: h.z - u };
        default:
            return { x: h.x + u, z: h.z + v };
    }
}
export function footprint(h) {
    const cells = new Set();
    if (edge(h)) {
        for (let i = -3; i <= 3; i++) {
            if (Math.abs(i) <= 1 && (h.hp === 0 || (h.kind === "gate" && h.open)))
                continue;
            const p = offset(h, i, 0);
            cells.add(key(p.x, p.z));
        }
    }
    else
        for (let a = -1; a <= 1; a++)
            for (let b = -1; b <= 1; b++)
                cells.add(key(h.x + a, h.z + b));
    return cells;
}
export function approach(h) {
    if (h.bakery === "ready" || h.bakery === "building")
        return [yardPoint(h, 0, 2)];
    if (h.kind === "quarry" && complete(h))
        return [yardPoint(h, 2, 1)];
    if (outpost(h))
        return [yardPoint(h, 2, 0)];
    if (edge(h))
        return [offset(h, 0, 1), offset(h, 0, -1)];
    return [offset(h, 0, 2), offset(h, 2, 0), offset(h, -2, 0), offset(h, 0, -2)];
}
export const paved = 255;
export const trackAt = (s, x, z) => s.tracks[key(x, z)];
function clearRoad(s, p, k) {
    return s.tracks[k] === paved && (!s.frost || !iceUnderfoot(s, p.x, p.z));
}
function stepCost(s, p, k) {
    return clearRoad(s, p, k) ? 3 : s.frost && cold(s) ? 8 : 5;
}
// A small integer-weight Dijkstra search. Buckets are FIFO within each
// accumulated cost so ties retain a stable direction order across browsers.
export function search(s, from, goals, seen, work, axis) {
    const blocked = new Set();
    for (const h of s.sites)
        if (complete(h) || h.repair)
            for (const k of footprint(h))
                blocked.add(k);
    // On streets leading into a plaza, prefer gently curving approaches
    // among equal-time paths. Keep costs, footprints and movement cardinal.
    const drift = axis ? new Map([[key(from.x, from.z), 0]]) : undefined;
    const dxLine = axis ? axis.x - from.x : 0, dzLine = axis ? axis.z - from.z : 0;
    const length2 = dxLine * dxLine + dzLine * dzLine;
    const q = [[from]], prev = new Map(), cost = new Map([[key(from.x, from.z), 0]]);
    for (let time = 0; time < q.length; time++) {
        const bucket = q[time];
        if (!bucket)
            continue;
        for (const p of bucket) {
            const at = key(p.x, p.z);
            if (seen.has(at))
                continue;
            seen.add(at);
            if (goals.some((g) => same(g, p))) {
                const path = [];
                for (let a = p; a !== from; a = prev.get(key(a.x, a.z)))
                    path.push(a);
                return path.reverse();
            }
            for (const [dx, dz] of [
                [0, 1],
                [0, -1],
                [1, 0],
                [-1, 0],
            ]) {
                const a = { x: p.x + dx, z: p.z + dz }, k = key(a.x, a.z);
                if (!(roadCell(s, a.x, a.z) ||
                    (a.x === toll.x && a.z >= toll.z && a.z < -10)) ||
                    seen.has(k) ||
                    blocked.has(k))
                    continue;
                const arrival = time + stepCost(s, a, k) + (work?.get(k) ?? 0);
                const last = cost.get(k) ?? Infinity;
                if (last < arrival)
                    continue;
                if (drift && length2) {
                    const u = a.x - from.x, v = a.z - from.z;
                    const t = Math.max(0, Math.min(1, (u * dxLine + v * dzLine) / length2));
                    const bend = Math.sign(dxLine * dzLine) *
                        Math.min(46, length2 / 16) *
                        4 *
                        t *
                        (1 - t);
                    const bias = drift.get(at) + Math.abs(u * dzLine - v * dxLine - bend);
                    if (last === arrival && drift.get(k) <= bias)
                        continue;
                    drift.set(k, bias);
                }
                else if (last === arrival)
                    continue;
                cost.set(k, arrival);
                prev.set(k, p);
                if (last !== arrival)
                    (q[arrival] ??= []).push(a);
            }
        }
    }
    return null;
}
export function route(s, from, goals) {
    return search(s, from, goals, new Set());
}
// The mill anchors the town supply network. Flood its component
// once per topology change, keeping the derived index out of save files.
const networks = new WeakMap();
export function connected(s, p) {
    let network = networks.get(s);
    if (network?.revision !== s.revision) {
        network = { revision: s.revision, seen: new Set() };
        search(s, mill, [], network.seen);
        networks.set(s, network);
    }
    return network.seen.has(key(p.x, p.z));
}
// Each quadrant contains one walkable cell between the shared post and a lot.
export function lookoutLit(s, p) {
    for (const x of [p.x - 1, p.x + 1])
        for (const z of [p.z - 1, p.z + 1])
            if (!connected(s, { x, z }))
                return false;
    return true;
}
export function bridgeOpen(s) {
    return connected(s, toll);
}
export function reachable(s, h) {
    return approach(h).some((p) => connected(s, p));
}
const nearestCell = (w) => ({
    x: Math.round(w.x / 5),
    z: Math.round(w.z / 5),
});
export function isolated(s, w) {
    if (w.phase === "Clearing land")
        return !connected(s, { x: w.x / 5, z: -58 });
    if (w.phase === "Laying road" && s.riverRoad)
        return !connected(s, { x: s.riverRoad.from, z: riverRoadZ });
    if (w.phase === "Building bridge")
        return !connected(s, { x: w.x / 5, z: -10 });
    return !connected(s, nearestCell(w));
}
function destinations(s, target) {
    if ("worker" in target) {
        const w = s.workers.find((w) => w.id === target.worker);
        return w ? [nearestCell(w)] : [];
    }
    if ("site" in target) {
        const h = s.sites.find((h) => h.id === target.site);
        return h ? approach(h) : [];
    }
    return target.bridge ? [toll] : [];
}
// Each open area is a node. A closed gate connects the areas on its two sides.
// Prefer an existing passage, then the fewest conversions and gate openings.
// A preview never changes collision, worker assignments or the saved route.
export function accessPlan(s, target) {
    const goals = destinations(s, target);
    if (!goals.length || goals.some((p) => connected(s, p)))
        return;
    const zones = new Map();
    let count = 0;
    function zone(p) {
        const cell = key(p.x, p.z);
        if (!zones.has(cell)) {
            const area = new Set();
            search(s, p, [], area);
            count++;
            for (const k of area)
                zones.set(k, count);
        }
        return zones.get(cell);
    }
    const start = zone(mill);
    const ends = new Set(goals.map(zone));
    const doors = s.sites
        .filter((h) => edge(h) &&
        complete(h) &&
        h.hp &&
        !h.open &&
        (h.kind === "gate" || (!h.request && !claimed(s, h))))
        .map((h) => ({ h, a: zone(approach(h)[0]), b: zone(approach(h)[1]) }))
        .filter(({ a, b }) => a !== b);
    const frontier = [{ at: start, weight: 0, steps: [] }];
    const done = new Set();
    while (frontier.length) {
        frontier.sort((a, b) => a.weight - b.weight);
        const { at, weight, steps } = frontier.shift();
        if (done.has(at))
            continue;
        done.add(at);
        if (ends.has(at)) {
            const changed = new Set(steps.map((h) => h.id));
            const preview = {
                ...s,
                sites: s.sites.map((h) => changed.has(h.id) ? { ...h, kind: "gate", open: true } : h),
            };
            const path = route(preview, mill, goals);
            if (!path)
                return;
            return {
                steps,
                path: [mill, ...path],
                conversion: steps.find((h) => h.kind === "wall"),
            };
        }
        for (const { h, a, b } of doors) {
            if (a !== at && b !== at)
                continue;
            const to = a === at ? b : a;
            if (!done.has(to))
                frontier.push({
                    at: to,
                    weight: weight + (h.kind === "wall" ? doors.length + 1 : 1),
                    steps: [...steps, h],
                });
        }
    }
}
// Compare the actual network on the two sides of one gate order. A
// queued wall isn't solid yet. Rebuild this preview on topology or plan
// changes, but measure worker positions live without flooding the map again.
export function previewGate(s, h) {
    if (h.kind !== "gate" || !complete(h) || !h.hp)
        return;
    // Account for doors waiting on traffic in every gate preview. A queued
    // closing has no revision until the last person leaves the arch.
    if (s.sites.some((a) => a !== h && a.closing)) {
        s = {
            ...s,
            sites: s.sites.map((a) => a !== h && a.closing ? { ...a, open: false } : a),
        };
    }
    const other = {
        ...s,
        sites: s.sites.map((a) => (a === h ? { ...a, open: !h.open } : a)),
    };
    const opened = h.open ? s : other, shut = h.open ? other : s;
    const [a, b] = approach(h);
    const path = route(shut, a, [b]);
    const sites = s.sites.filter((p) => p !== h &&
        p.kind !== "mill" &&
        (!edge(p) || projectDue(p)) &&
        reachable(opened, p) &&
        !reachable(shut, p));
    const bridge = bridgeOpen(opened) && !bridgeOpen(shut);
    const closed = { ...h, open: false };
    return {
        closing: h.open,
        sites,
        bridge,
        detour: path ? [a, ...path] : null,
        busy: () => h.open && occupied(s, closed),
        workers: () => s.workers.filter((w) => {
            let p = { x: Math.round(w.x / 5), z: Math.round(w.z / 5) };
            // The gate cannot close under a worker. Test their exit rather
            // than asking whether a cell inside the closed door is walkable.
            if (h.open && inLane(h, w.x / 5, w.z / 5)) {
                const exit = w.path.find((q) => !inLane(h, q.x, q.z));
                if (!exit)
                    return (!connected(shut, a) && !connected(shut, b) && connected(opened, p));
                p = exit;
            }
            return connected(opened, p) && !connected(shut, p);
        }),
    };
}
// Forecast completed projects without advancing ticks or modifying the town.
export function forecastTown(s, plans = []) {
    const before = {
        ...s,
        sites: s.sites.map((h) => !projectDue(h)
            ? h
            : {
                ...h,
                work: duration,
                ...(h.bakery ? { bakery: "ready" } : {}),
                hp: h.upgrade || h.request === "Stone" ? 3 : strength(h),
                ...(h.fittingGate ? { kind: "gate", open: true } : {}),
            }),
    };
    return plans.length
        ? {
            ...before,
            sites: [...before.sites, ...plans.map((p, i) => site(s.next + i, p))],
        }
        : before;
}
// Count only connections lost because of this proposed wall order.
export function accessLoss(s, plans) {
    const before = forecastTown(s);
    return lostRoutes(before, forecastTown(before, plans));
}
export function restorationLoss(s, targets) {
    const gaps = new Set(targets
        .filter((h) => !h.hp && !(h.kind === "gate" && h.open))
        .map((h) => h.id));
    if (!gaps.size)
        return { lots: 0, bridge: false };
    const before = forecastTown(s);
    return lostRoutes(before, {
        ...before,
        sites: before.sites.map((h) => gaps.has(h.id) ? { ...h, hp: strength(h) } : h),
    });
}
function lostRoutes(before, after) {
    let lots = 0;
    for (let z = -6; z <= 18; z += 6)
        for (let x = -18; x <= 18; x += 6) {
            const lot = site(0, { kind: "home", x, z, vertical: false });
            if (reachable(before, lot) && !reachable(after, lot))
                lots++;
        }
    for (const b of banks)
        if (openBank(before, b))
            for (const p of villagePlots(before, b)) {
                const lot = site(0, { kind: "home", ...p, vertical: false });
                if (reachable(before, lot) && !reachable(after, lot))
                    lots++;
            }
    return { lots, bridge: bridgeOpen(before) && !bridgeOpen(after) };
}
// Quote and commit the same route. Existing shared sections are free.
export function road(s, h) {
    if (!complete(h) || h.kind === "mill")
        return null;
    const path = route(s, mill, approach(h));
    if (!path)
        return null;
    const cells = [mill, ...path].filter((a) => s.tracks[key(a.x, a.z)] !== paved);
    return { path, cells, cost: Math.ceil(cells.length / 3) };
}
export const banners = ["Sheaf", "Heron", "Sun"];
export const charterCost = 18;
export function charterReport(s, h) {
    const area = ward(s, h);
    // Before a wall defines a district, report the local candidates.
    // The open footpath between towns must not count a distant family.
    const within = area.enclosed
        ? area.buildings
        : area.buildings.filter((a) => bankAt(a) === bankAt(h));
    const homes = within.filter((a) => a.kind === "home" && complete(a));
    const people = s.workers.filter((w) => homes.some((a) => a.id === w.home));
    const farms = within.filter((a) => a.kind === "farm" && complete(a));
    const croft = farms.find((a) => a.output > 0 && reachable(s, a));
    const home = homes.find((a) => people.some((w) => w.home === a.id) && reachable(s, a));
    const gap = area.rim.find((a) => !a.hp) ||
        area.rim.find((a) => !complete(a) && !a.repair);
    const sealed = area.enclosed && !gap;
    const gates = area.rim.filter((a) => a.kind === "gate" && complete(a) && a.hp > 0);
    const gate = gates.find((a) => a.open && !a.closing && reachable(s, a));
    const street = road(s, h);
    const active = h.kind === "market" &&
        complete(h) &&
        sealed &&
        !!gate &&
        !!croft &&
        !!home &&
        street?.cost === 0;
    return {
        ...area,
        people,
        farms,
        homes,
        home,
        croft,
        gap,
        sealed,
        gates,
        gate,
        street,
        active,
    };
}
export function premium(s, h) {
    return h.charter !== undefined && charterReport(s, h).active ? 1 : 0;
}
// The sixteen walkable cells around a 3 by 3 foundation. A square
// survives demolition in the same way as any other piece of street.
export function square(s, h) {
    if (edge(h) || !complete(h) || outpost(h))
        return null;
    const cells = [];
    for (let i = -2; i <= 2; i++)
        for (let j = -2; j <= 2; j++) {
            if (Math.max(Math.abs(i), Math.abs(j)) !== 2)
                continue;
            const x = h.x + i, z = h.z + j;
            if (s.tracks[key(x, z)] !== paved)
                cells.push({ x, z });
        }
    return { cells, cost: Math.ceil(cells.length / 3) };
}
export function plazaCells(p) {
    const cells = [];
    for (let dx = -2; dx <= 2; dx++)
        for (let dz = -2; dz <= 2; dz++)
            if (dx * dx + dz * dz <= 5)
                cells.push({ x: p.x + dx, z: p.z + dz });
    return cells;
}
function plotCenter(s, p) {
    return (Number.isInteger(p.x / 6) && Number.isInteger(p.z / 6) && insidePlots(s, p));
}
export function activePlazas(s) {
    return s.plazas.filter((p) => !s.sites.some((h) => same(p, h)));
}
// Draw successive legs against the finished district. Returning to an
// earlier point starts a branch there, without buying a shortcut back.
export function streetPlan(s, pins, wide = false) {
    // Route the original pins first. Shoulders must not turn a later stop
    // into a junction, change the route being reviewed or charge twice.
    const spans = new Map();
    const narrow = new Map();
    // Keep the centreline separate from plaza tiles and optional shoulders.
    // A return street may leave a square, but must use a different crossing.
    const spine = new Set();
    const returns = [];
    function returnStreet(start) {
        const avoid = new Set(spine), margin = new Map();
        for (const k of spine)
            for (const d of [1, -1, 64, -64])
                margin.set(k + d, 4);
        for (const h of town.sites.filter(edge)) {
            const lanes = [-1, 0, 1]
                .map((i) => offset(h, i, 0))
                .map((p) => key(p.x, p.z));
            if (lanes.some((k) => spine.has(k)))
                for (const k of lanes)
                    avoid.add(k);
        }
        avoid.delete(key(start.x, start.z));
        avoid.delete(key(mill.x, mill.z));
        return search(town, start, [mill], avoid, margin);
    }
    const town = forecastTown(s);
    town.tracks = { ...s.tracks };
    const plazas = [];
    const stops = [mill], cells = [], network = new Map();
    let error = "";
    function add(p) {
        const k = key(p.x, p.z);
        network.set(k, p);
        if (town.tracks[k] !== paved) {
            town.tracks[k] = paved;
            cells.push(p);
        }
    }
    if (typeof wide !== "boolean")
        error = "Choose a valid street width";
    else if (!Array.isArray(pins) || pins.length > 48)
        error = "Limit of 48 street stops";
    else
        for (const p of pins) {
            if (!p ||
                !Number.isInteger(p.x) ||
                !Number.isInteger(p.z) ||
                (!roadCell(s, p.x, p.z) &&
                    !town.sites.some((a) => same(p, a) && outpost(a)))) {
                error =
                    p?.z < -10
                        ? "No passage here · Map → Cross river for new land"
                        : "Choose a stop on open land";
                break;
            }
            const site = town.sites.find((h) => !edge(h) && Math.abs(h.x - p.x) <= 1 && Math.abs(h.z - p.z) <= 1);
            if (p.plaza !== undefined &&
                (p.plaza !== true || !plotCenter(s, p) || site)) {
                error = "Choose an empty plot for the plaza";
                break;
            }
            if (p.plaza && [...s.plazas, ...plazas].some((a) => same(a, p))) {
                error = "Plaza already here";
                break;
            }
            const goals = site
                ? site.kind === "mill"
                    ? [mill]
                    : approach(site)
                : [p];
            const start = stops.at(-1);
            if (p.loop !== undefined &&
                (p.loop !== true || p.plaza || !same(p, mill) || same(start, mill))) {
                error = "Choose a stop away from the mill";
                break;
            }
            const junction = p.loop
                ? undefined
                : goals.find((g) => network.has(key(g.x, g.z)));
            if (junction) {
                if (!p.plaza && same(start, junction)) {
                    error = "Choose another stop";
                    break;
                }
                if (!p.plaza) {
                    stops.push(junction);
                    continue;
                }
            }
            let leg = p.loop
                ? returnStreet(start)
                : junction
                    ? []
                    : route(town, start, goals);
            if (!leg || (p.loop && leg.length < 2)) {
                error = p.loop
                    ? "No separate return · try another gate or stop"
                    : "No passage · try an open gate";
                break;
            }
            if (!leg.length && !p.plaza) {
                error = "Choose another stop";
                break;
            }
            const end = leg.at(-1) ?? { x: p.x, z: p.z };
            if (!junction) {
                if (!p.loop &&
                    (p.plaza || [...plazas, ...s.plazas].some((a) => same(a, start)))) {
                    leg = search(town, start, [end], new Set(), undefined, end) ?? leg;
                }
                if (p.loop)
                    returns.push([start, ...leg]);
                spine.add(key(start.x, start.z));
                add(start);
                let previous = start;
                for (const point of leg) {
                    spine.add(key(point.x, point.z));
                    add(point);
                    if (wide) {
                        const dx = Math.abs(point.z - previous.z), dz = Math.abs(point.x - previous.x);
                        for (const p of [previous, point])
                            spans.set(key(p.x, p.z) * 2 + dx, { p, dx, dz });
                    }
                    previous = point;
                }
            }
            if (p.plaza) {
                plazas.push({ x: p.x, z: p.z });
                for (const cell of plazaCells(p))
                    add(cell);
            }
            stops.push(end);
        }
    const extra = [];
    if (wide && !error && spans.size) {
        const blocked = new Set();
        for (const h of town.sites)
            for (const k of footprint(h))
                blocked.add(k);
        function shoulder(x, z) {
            const k = key(x, z);
            if (!roadCell(s, x, z) || blocked.has(k))
                return false;
            if (!network.has(k)) {
                const p = { x, z };
                extra.push(p);
                add(p);
            }
            return true;
        }
        for (const { p, dx, dz } of spans.values()) {
            const side = (n) => shoulder(p.x + n * dx, p.z + n * dz);
            const left = side(-1), right = side(1);
            if (left && right)
                continue;
            // A gate approached off centre still has three walkable cells.
            // Shift the cross section only along a contiguous open shoulder.
            if ((left && side(-2)) || (right && side(2)))
                continue;
            narrow.set(key(p.x, p.z), p);
        }
    }
    const shared = Array.from(network.values()).filter((p) => s.tracks[key(p.x, p.z)] === paved);
    return {
        stops,
        spine,
        returns,
        shared,
        cells,
        extra,
        narrow: [...narrow.values()],
        plazas,
        error,
        cost: Math.ceil(cells.length / 3) + plazas.length,
        revision: s.revision,
        next: s.next,
    };
}
function buyRoad(s, quote) {
    if (!quote.cost)
        return "Road complete";
    if (s.coins < quote.cost)
        return "Earn crowns at a market first";
    s.coins -= quote.cost;
    for (const a of quote.cells)
        s.tracks[key(a.x, a.z)] = paved;
    s.trackVersion++;
    s.revision++;
    return "";
}
export function position(w) {
    return { x: w.x / 5, z: w.z / 5 };
}
function occupied(s, h) {
    const cells = footprint(h);
    if (s.siege?.foes.some((f) => overlapsFoe(f, h)))
        return true;
    return s.workers.some((w) => {
        const inside = ({ x, z }) => [Math.floor(x / 5), Math.ceil(x / 5)].some((i) => [Math.floor(z / 5), Math.ceil(z / 5)].some((j) => cells.has(key(i, j))));
        return inside(w) || w.cart?.trail.some(inside);
    });
}
export function phase(w, p) {
    if (p !== "At the plaza")
        delete w.visit;
    w.phase = p;
    w.time = 0;
    w.path = [];
    w.revision = -1;
    w.blocked = false;
    if (p === "Idle" || p === "Returning") {
        w.source = 0;
        delete w.oven;
    }
    if (p === "Idle")
        w.job = 0;
}
export const projectDue = (h) => !!h.request || h.bakery === "ordered" || !complete(h);
// Follow shared posts, including corners and both branches of a junction.
// A breach still belongs to its wall. An empty construction plot does not.
export function linkedWalls(s, id) {
    const links = new Map();
    function ends(h) {
        return [-3, 3].map((k) => {
            const p = offset(h, k, 0);
            return key(p.x, p.z);
        });
    }
    const root = s.sites.find((h) => h.id === id && edge(h) && (complete(h) || h.repair));
    if (!root)
        return [];
    for (const h of s.sites)
        if (edge(h) && (complete(h) || h.repair)) {
            for (const k of ends(h)) {
                if (!links.has(k))
                    links.set(k, []);
                links.get(k).push(h);
            }
        }
    const seen = new Set([root]);
    for (const h of seen)
        for (const k of ends(h))
            for (const part of links.get(k))
                seen.add(part);
    return [...seen];
}
export function wallTargets(s, parts, action) {
    return parts.filter((h) => {
        if (action === "Cancel")
            return !!h.request;
        if (!complete(h) || h.request || claimed(s, h))
            return false;
        return action === "Stone"
            ? !h.masonry
            : action === "Repair" && h.hp < strength(h);
    });
}
// A winter repair reuses the ordinary stone haul. When a village has
// run out, timber can restore a breach to the strength of a palisade.
export function stoneNeeded(s, h) {
    return h.request === "Stone" || !!(s.frost && h.masonry && h.hp >= 2);
}
export function canBrace(s, h) {
    return (!!s.frost &&
        edge(h) &&
        !!h.masonry &&
        complete(h) &&
        h.hp < 2 &&
        !h.closing &&
        !h.request &&
        !claimed(s, h));
}
function beginWork(s, h, stone, timberOnly = false) {
    if (s.frost && h.masonry && !stone) {
        if (s.stone && !timberOnly)
            stone = true;
        else
            h.bracing = true;
    }
    if (stone) {
        s.stone--;
        h.upgrade = "reserved";
    }
    delete h.request;
    h.repair = true;
    h.work = 0;
}
// A linked layout retrofits one shared section in the same order as its
// new perimeter. Validate both sides before allocating any IDs or timber.
export function linkError(s, id) {
    const h = s.sites.find((a) => a.id === id);
    if (!h || h.kind !== "wall" || !h.hp || h.request || !complete(h))
        return "Choose a finished wall for the link";
    if (s.workers.some((w) => w.job === id))
        return "Wait for the crossing to finish";
    return "";
}
export function crossingQuote(s, b) {
    const end = { x: b.x, z: -10 };
    const road = streetPlan(s, [end]);
    const project = s.crossings?.find((c) => c.x === b.x);
    const connectedEnd = connected(s, end);
    return { road, project, connectedEnd };
}
// Use the same current quote on the river and in the winter council.
// Future route times should not imply the player must pave twice.
export function approachLabel({ road, connectedEnd, }) {
    return road.error || !connectedEnd
        ? "Road blocked · Open a gate to the mill."
        : (road.cost ? "Road " + road.cost + " crowns" : "Road paved") +
            " · Bridge " +
            bridgeFee +
            " crowns + " +
            bridgeStone +
            " stone";
}
// Each hamlet earns its speciality by housing a family. Count a bonus
// only on delivery, so a broken supply line cannot credit phantom goods.
export function residents(s, b) {
    const homes = new Set(s.sites
        .filter((h) => h.kind === "home" &&
        complete(h) &&
        bankAt(h) === b &&
        reachable(s, h))
        .map((h) => h.id));
    return s.workers.filter((w) => homes.has(w.home));
}
export function northernBonus(s, h) {
    const b = bankAt(h);
    return b && b.trade === h.kind && residents(s, b).length && reachable(s, h)
        ? 3
        : 0;
}
export function receiptPrice(h) {
    return 3 + (h.premium ? 1 : 0) + (h.eastmere ? 3 : 0);
}
export function localPrice(s, h) {
    return (h.bakery === "ready" ? breadPrice : 3) + northernBonus(s, h);
}
// A settled village can open the next terrace overland. A separate
// bridge remains an option later, shortening the trip back to the mill.
export function riverRoadQuote(s, from) {
    const x = from.x;
    const cells = Array.from({ length: roadLength + 1 }, (_, i) => ({
        x: banks[0].x + i,
        z: riverRoadZ,
    })).filter((a) => trackAt(s, a.x, a.z) !== paved);
    const cost = Math.ceil(cells.length / 3);
    const error = s.siege || !hasBridge(s, from)
        ? "Finish the first bridge"
        : s.riverRoad
            ? "The north road is already commissioned"
            : s.crossings?.length !== 1
                ? "Use Streets to link both crossings"
                : !connected(s, { x, z: riverRoadZ })
                    ? "Open a route from the mill"
                    : !residents(s, from).length
                        ? "Settle a cottage in " + from.name
                        : cost > s.coins
                            ? "Need " + (cost - s.coins) + " more crowns"
                            : "";
    return { cost, cells, error };
}
function orderRiverRoad(s, c) {
    const from = banks.find((b) => b.x === c.from);
    if (!from || c.revision !== s.revision || c.next !== s.next)
        return "Route changed · Review the road";
    const { cost, error } = riverRoadQuote(s, from);
    if (error)
        return error;
    s.coins -= cost;
    s.riverRoad = { from: from.x, work: 0 };
    s.revision++;
    return "";
}
function crossingOrder(s, c) {
    const b = banks.find((b) => b.x === c.x);
    if (s.siege || !b)
        return "Choose a crossing in free build";
    if (s.riverRoad && s.riverRoad.work < roadWork)
        return "Finish the north road first";
    if (s.next !== c.next || s.revision !== c.revision)
        return "Route changed · Review the crossing";
    const { road, project, connectedEnd } = crossingQuote(s, b);
    if (project)
        return "Bridge already ordered";
    if (road.error || !connectedEnd)
        return "Open a route from the mill";
    if (c.part === "road")
        return buyRoad(s, road);
    if (c.part !== "bridge" || road.cost)
        return "Pave the approach first";
    if (s.coins < bridgeFee || s.stone < bridgeStone)
        return "Bridge needs 12 crowns and 2 stone";
    s.coins -= bridgeFee;
    s.stone -= bridgeStone;
    (s.crossings ??= []).push({ x: b.x, work: 0 });
    s.revision++;
    return "";
}
export function landQuote(s, b) {
    if (s.siege || !openBank(s, b))
        return "Reach " + b.name + " first";
    if (clearing(s, b))
        return "Land already claimed";
    if (!residents(s, b).length)
        return "Settle a cottage first";
    if (!s.sites.some((h) => h.kind === b.trade && bankAt(h) === b && complete(h) && reachable(s, h)))
        return "Connect a " + (b.trade === "market" ? "market" : "croft") + " here";
    if (!connected(s, { x: b.center, z: -58 }))
        return "Reopen the north edge to the mill";
    const needs = [];
    if (s.coins < landCost.crowns)
        needs.push(landCost.crowns - s.coins + " crowns");
    if (saleGrain(s) < landCost.grain)
        needs.push(landCost.grain - saleGrain(s) + " spare grain");
    if (s.stone < landCost.stone)
        needs.push(landCost.stone - s.stone + " stone");
    return needs.length ? "Need " + needs.join(" · ") : "";
}
export function lodgeAt(s, b) {
    return s.sites.find((h) => h.lodge && bankAt(h) === b);
}
export function lodgeLots(s, b) {
    if (!expanded(s, b) || lodgeAt(s, b))
        return [];
    return villagePlots(s, b)
        .sort((a, d) => a.z - d.z)
        .map((p) => ({
        ...snap(p, "home"),
        paint: b === banks[0] ? 1 : 2,
        facing: 0,
    }))
        .filter((p) => !reason(s, p) &&
        approach(site(0, p)).some((cell) => connected(s, cell)));
}
export function lodgeNeed(s, b) {
    if (s.siege || !expanded(s, b))
        return "Clear the woodland first";
    if (lodgeAt(s, b))
        return "One lodge per village";
    if (!guild(s))
        return "Connect a guildhall first";
    if (!residents(s, b).length)
        return "Settle a cottage here first";
    const missing = [];
    if (s.coins < lodgeCost.crowns)
        missing.push(lodgeCost.crowns - s.coins + " crowns");
    if (saleGrain(s) < lodgeCost.grain)
        missing.push(lodgeCost.grain - saleGrain(s) + " spare grain");
    return missing.length ? "Need " + missing.join(" and ") : "";
}
function orderLodge(s, c) {
    const b = banks.find((b) => b.center === c.center);
    if (!b || !c.lot || c.next !== s.next || c.revision !== s.revision)
        return "Review the lodge site";
    const error = lodgeNeed(s, b);
    if (error)
        return error;
    const lot = lodgeLots(s, b).find((p) => same(p, c.lot));
    if (!lot)
        return "Choose a free, connected plot";
    s.coins -= lodgeCost.crowns;
    s.grain -= lodgeCost.grain;
    s.seed = nextSeed(s.seed);
    s.sites.push({ ...site(s.next++, lot, lot.paint, 0), lodge: true });
    return "";
}
function orderClearing(s, c) {
    const b = banks.find((b) => b.center === c.center);
    if (!b || s.next !== c.next || s.revision !== c.revision)
        return "Plan changed · Review the land";
    const error = landQuote(s, b);
    if (error)
        return error;
    s.coins -= landCost.crowns;
    s.grain -= landCost.grain;
    s.stone -= landCost.stone;
    (s.clearings ??= []).push({ center: b.center, work: 0 });
    s.revision++;
    return "";
}
function startOf(c) {
    if ("center" in c)
        return { x: c.center, z: -58 };
    if ("from" in c)
        return { x: c.from, z: riverRoadZ };
    return { x: "span" in c ? c.span : c.x, z: -10 };
}
function taskOf(c) {
    return "center" in c
        ? "Clearing land"
        : "from" in c
            ? "Laying road"
            : "span" in c
                ? "Roofing bridge"
                : "Building bridge";
}
function workPoint(c) {
    if ("center" in c)
        return { x: c.center * 5, z: -290 - Math.floor(c.work / 4) };
    if ("from" in c)
        return { x: roadCrewX(c), z: riverRoadZ * 5 };
    return { x: ("span" in c ? c.span : c.x) * 5, z: -50 - c.work };
}
function assignWorks(s) {
    // Construction starts with a mill load. Woodcutters go straight to
    // the grove and return with a load for the next construction job.
    function assign(c) {
        if (c.builder || !connected(s, startOf(c)))
            return;
        const w = s.workers.find((w) => !w.job &&
            available(w) &&
            !w.cargo &&
            !w.timber &&
            !w.stone &&
            !w.cart &&
            !w.payment &&
            !(w.x % 5 || w.z % 5) &&
            connected(s, position(w)));
        if (!w)
            return;
        c.builder = w.id;
        w.job = 1;
        phase(w, "center" in c ? "To the woodland" : "To the mill");
    }
    for (const c of s.crossings ?? [])
        if (c.work < spanLength)
            assign(c);
    for (const c of s.frost?.roofs ?? [])
        if (c.work < spanLength)
            assign(c);
    const road = s.riverRoad;
    if (road && road.work < roadWork)
        assign(road);
    for (const c of s.clearings ?? [])
        if (c.work < clearingWork)
            assign(c);
}
function workOnRoute(s, w, c) {
    if (w.phase === "To the woodland") {
        if (walk(s, w, [startOf(c)]))
            phase(w, taskOf(c));
    }
    else if (w.phase === "Carrying timber") {
        if (walk(s, w, [startOf(c)]))
            phase(w, "Delivering");
    }
    else if (w.phase === "Delivering") {
        if (++w.time >= 12) {
            w.timber = 0;
            phase(w, taskOf(c));
        }
    }
    else if (w.phase === taskOf(c)) {
        c.work++;
        w.time++;
        const p = workPoint(c);
        w.x = p.x;
        w.z = p.z;
        if ("center" in c) {
            if (c.work < clearingWork)
                return true;
        }
        else if ("from" in c) {
            if (c.work < roadWork)
                return true;
            for (let x = banks[0].x; x <= banks[1].x; x++)
                s.tracks[key(x, riverRoadZ)] = paved;
            s.trackVersion++;
        }
        else if ("span" in c) {
            if (c.work < spanLength)
                return true;
        }
        else {
            if (c.work < spanLength)
                return true;
            for (let z = -10; z >= riverRoadZ; z--)
                s.tracks[key(c.x, z)] = paved;
            s.trackVersion++;
        }
        s.revision++;
        delete c.builder;
        phase(w, "Idle");
        if ("center" in c) {
            w.timber = 1;
            phase(w, "Returning timber");
        }
    }
    else
        return false;
    return true;
}
function command(s, c) {
    if (c.tick !== s.tick)
        throw Error("Out of sequence");
    if (c.type === "refuge" ||
        c.type === "flock" ||
        c.type === "pony" ||
        c.type === "barge" ||
        c.type === "bridgeRoof" ||
        c.type === "winterFair" ||
        c.type === "winterPriority" ||
        c.type === "porters" ||
        c.type === "winterShare" ||
        c.type === "winterTrade" ||
        c.type === "villageOven" ||
        c.type === "summer" ||
        c.type === "anotherWinter")
        return winterOrder(s, c);
    if (c.type === "ferry" ||
        c.type === "rations" ||
        c.type === "buyGrain" ||
        c.type === "watch" ||
        c.type === "mendMill" ||
        c.type === "relief" ||
        c.type === "volley" ||
        c.type === "convoy")
        return actSiege(s, c);
    if (c.type === "lodge")
        return orderLodge(s, c);
    if (c.type === "clearLand")
        return orderClearing(s, c);
    if (c.type === "riverRoad")
        return orderRiverRoad(s, c);
    if (c.type === "crossing")
        return crossingOrder(s, c);
    if (c.type === "reconnect") {
        if (!c.target || typeof c.target !== "object")
            return "Select a route";
        const plan = accessPlan(s, c.target);
        if (!plan ||
            plan.conversion ||
            !Array.isArray(c.ids) ||
            plan.steps.length !== c.ids.length ||
            plan.steps.some((h, i) => c.ids[i] !== h.id))
            return "Access changed · review the route";
        for (const gate of plan.steps)
            moveDoors(gate, true);
        s.revision++;
        return "";
    }
    if (c.type === "street") {
        if (c.revision !== s.revision || c.next !== s.next)
            return "Town changed · review your street";
        const quote = streetPlan(s, c.pins, c.wide);
        const error = quote.error || buyRoad(s, quote);
        if (!error) {
            s.plazas.push(...quote.plazas);
            for (const p of quote.plazas)
                gather(s, p);
        }
        return error;
    }
    if (c.type === "divert") {
        const w = s.workers.find((a) => a.id === c.worker);
        const choice = w && otherGate(s, w);
        if (!w ||
            w.job !== c.job ||
            !choice ||
            choice.avoid !== c.avoid ||
            choice.via !== c.via)
            return "Route changed · check the next gate";
        w.path = choice.path;
        return "";
    }
    if (c.type === "staff") {
        const site = s.sites.find((h) => h.id === c.id);
        const villager = s.workers.find((w) => w.id === c.worker);
        if (!site || !workplace(site) || !complete(site))
            return "Choose a finished workplace";
        if (!guild(s))
            return "Connect a finished guildhall to the mill";
        if (c.worker !== 0 && !villager)
            return "Unknown villager";
        for (const w of s.workers)
            if (w.post === c.id)
                delete w.post;
        if (villager)
            villager.post = c.id;
        return "";
    }
    if (c.type === "assign") {
        const w = s.workers.find((a) => a.id === c.worker);
        if (!w || !priorities.includes(c.priority))
            return "Unknown assignment";
        if (!guild(s))
            return "Connect a finished guildhall to the mill";
        w.priority = c.priority;
        return "";
    }
    if (c.type === "build") {
        if (!c.plans.length ||
            c.plans.filter((p) => p.kind === "hall").length > 1 ||
            c.plans.some((p, i) => reason(s, p) || c.plans.slice(0, i).some((q) => same(q, p))))
            return s.crossings?.length
                ? "Choose vacant plots in town or a river village"
                : "Choose vacant plots inside the meadow";
        if (c.link !== undefined) {
            const error = linkError(s, c.link);
            if (error)
                return error;
            const wall = s.sites.find((h) => h.id === c.link);
            if (!c.plans.some((p) => !edge(p) && Math.abs(p.x - wall.x) + Math.abs(p.z - wall.z) === 3))
                return "Choose a wall beside a new plot";
            wall.fittingGate = true;
            beginWork(s, wall, false);
            s.revision++;
        }
        for (const p of c.plans) {
            s.seed = nextSeed(s.seed);
            s.sites.push(site(s.next++, p, p.paint ?? s.seed >>> 30, 0));
        }
        return "";
    }
    const h = s.sites.find((a) => a.id === c.id);
    if (c.type === "resettle") {
        const resident = h && newResident(s, h);
        if (!resident || resident.id !== c.worker)
            return "Choose a vacant, connected cottage";
        resident.home = c.id;
        // A courier keeps the current job and cargo. At rest the new
        // doorstep becomes the worker's destination immediately.
        if (resident.phase === "At home")
            phase(resident, "Going home");
        else if (heading(resident))
            resident.revision = -1;
        return "";
    }
    if (c.type === "square") {
        const q = h && square(s, h);
        if (!q)
            return "Choose a finished building";
        if (!q.cost)
            return "Square already paved";
        if (!reachable(s, h))
            return "Open a route to the mill";
        return buyRoad(s, q);
    }
    if (c.type === "grainTarget") {
        if (h?.kind !== "mill" || !grainTargets.includes(c.target))
            return "Choose a mill harvest target";
        workLoft(s, c.target === 48);
        s.grainTarget = c.target;
        return "";
    }
    if (c.type === "reserveGrain") {
        if (h?.kind !== "mill")
            return "Choose the mill";
        s.reserveGrain = !s.reserveGrain;
        return "";
    }
    if (!h || h.kind === "mill")
        return "Select a structure";
    if (c.type === "walls") {
        const targets = wallTargets(s, linkedWalls(s, c.id), c.action);
        if (!targets.length ||
            !Array.isArray(c.ids) ||
            targets.length !== c.ids.length ||
            targets.some((v, i) => v.id !== c.ids[i]))
            return "Wall changed · review the sections";
        if (targets.some((h) => !h.hp))
            s.revision++;
        for (const part of targets) {
            if (c.action === "Cancel") {
                delete part.request;
                delete part.schedule;
            }
            else
                part.request = c.action;
        }
        return "";
    }
    if (c.type === "growth") {
        if (h !== guild(s))
            return "Connect a finished guildhall to the mill";
        if (h.growth)
            delete h.growth;
        else
            h.growth = true;
        return "";
    }
    if (c.type === "schedule") {
        if (!schedules.includes(c.schedule))
            return "Unknown work order";
        if (!projectDue(h))
            return "Already complete";
        if (claimed(s, h))
            return "Crew already assigned";
        if (c.schedule === "Next")
            for (const job of s.sites)
                if (job.schedule === "Next")
                    delete job.schedule;
        if (c.schedule === "Normal")
            delete h.schedule;
        else
            h.schedule = c.schedule;
        return "";
    }
    if (c.type === "banner") {
        if (h.kind !== "market" ||
            !complete(h) ||
            h.charter === undefined ||
            !banners.includes(c.banner))
            return "Choose a banner for a chartered market";
        h.banner = c.banner;
        return "";
    }
    if (c.type === "charter") {
        if (h.kind !== "market" || !complete(h) || h.charter !== undefined)
            return "Choose a finished market without a charter";
        if (!charterReport(s, h).active)
            return "District changed · check the charter";
        if (s.coins < charterCost)
            return "Earn " + charterCost + " crowns first";
        s.coins -= charterCost;
        h.banner =
            banners[s.sites.filter((a) => a.charter !== undefined).length % banners.length];
        h.charter = 0;
        return "";
    }
    if ((c.type === "cart" || c.type === "remove") && pasture(s, h))
        return "Release the sheep in Crofts first";
    if (c.type === "cart") {
        if (h.kind !== "farm" || !complete(h) || h.cart)
            return "Choose a finished croft without a cart";
        if (s.coins < cartCost)
            return "Earn " + cartCost + " crowns first";
        h.cart = true;
        s.coins -= cartCost;
        return "";
    }
    if (c.type === "bakehouse") {
        if (h.kind !== "market" || h.bakery || !complete(h))
            return "Select a finished market";
        if (s.coins < ovenCost)
            return "Earn " + ovenCost + " crowns first";
        s.coins -= ovenCost;
        h.bakery = "ordered";
        return "";
    }
    if (c.type === "tradeRoute") {
        if (h.kind !== "market" || !complete(h))
            return "Choose a finished market";
        h.exporting = !h.exporting;
        return "";
    }
    if (c.type === "pave") {
        const quote = road(s, h);
        return quote ? buyRoad(s, quote) : "No route to the mill";
    }
    if (c.type === "remove") {
        if (s.siege?.guards.some((g) => g.site === h.id))
            return "Recall the watch before dismantling";
        for (const w of s.workers) {
            if (w.post === h.id)
                delete w.post;
            if (w.oven === h.id)
                divertToMill(w);
        }
        if (h.lodge && !complete(h)) {
            s.coins += lodgeCost.crowns;
            s.grain += lodgeCost.grain;
        }
        if (h.bakery === "ordered")
            s.coins += ovenCost;
        if (h.upgrade === "reserved")
            s.stone++;
        for (const w of s.workers)
            if (w.job === h.id || w.source === h.id) {
                w.job = 0;
                phase(w, "Returning");
            }
        if (h.kind === "home")
            for (const w of s.workers)
                if (w.home === h.id) {
                    w.home = 0;
                    if (heading(w))
                        phase(w, "Returning");
                }
        s.sites.splice(s.sites.indexOf(h), 1);
        s.revision++;
        return "";
    }
    if (!edge(h) || !complete(h))
        return "Finish construction first";
    if (h.request &&
        !["weather", "toggle", "cross", "closeWhenClear", "keepOpen"].includes(c.type))
        return "Already queued · use Wall crew";
    if (h.closing && !["keepOpen", "weather"].includes(c.type))
        return "Gate waiting to close";
    switch (c.type) {
        case "keepOpen":
            if (!h.closing)
                return "No pending closure";
            delete h.closing;
            return "";
        case "closeWhenClear":
            if (h.kind !== "gate" || !h.open || !h.hp)
                return "Select an open gate";
            if (gateCrew(s, h).length || hostileCrossing(s, h)) {
                h.closing = true;
                return "";
            }
            moveDoors(h, false);
            break;
        case "masonry":
            if (h.masonry)
                return "Already built in stone";
            if (!s.stone)
                return "Deliver stone from a quarry first";
            if (!reachable(s, h))
                return "Open a route to the mill";
            if (claimed(s, h))
                return "Wait for the crossing to finish";
            beginWork(s, h, true);
            break;
        case "fitGate":
            if (h.kind !== "wall")
                return "Choose a wall";
            if (s.workers.some((w) => w.job === h.id))
                return "Wait for the crossing to finish";
            h.fittingGate = true;
            h.repair = true;
            h.work = 0;
            break;
        case "toggle":
            if (h.kind !== "gate" || !h.hp)
                return "Repair this gate first";
            if (h.open && occupied(s, { ...h, open: false }))
                return "Wait for the crossing to clear";
            moveDoors(h, !h.open);
            break;
        case "weather":
            if (!h.hp)
                return "Already breached";
            h.hp--;
            if (!h.hp) {
                delete h.closing;
                delete h.swing;
            }
            break;
        case "brace":
            if (!canBrace(s, h))
                return "Choose a damaged stone wall below 2/3";
            beginWork(s, h, false, true);
            break;
        case "repair":
            if (h.hp === strength(h))
                return "Already sound";
            if (s.workers.some((w) => w.job === h.id))
                return "Wait for the crossing to finish";
            if (stoneNeeded(s, h) && !s.stone)
                return "One stone needed for a full repair";
            beginWork(s, h, false);
            break;
        case "cross": {
            const free = s.workers.filter((w) => !w.job &&
                !w.cargo &&
                !w.stone &&
                !w.timber &&
                !w.payment &&
                available(w));
            if (!free.length)
                return "All workers busy";
            const sides = approach(h);
            if (!route(s, sides[0], [sides[1]]))
                return "No passage · open a gate";
            // Sealed districts can strand an otherwise idle worker. Compare actual
            // walking time to either side, breaking ties in stable crew order.
            let w, best = Infinity;
            for (const candidate of free) {
                const from = position(candidate);
                const midway = !!(candidate.x % 5 || candidate.z % 5);
                const origin = midway ? candidate.path[0] : from;
                if (!origin)
                    continue;
                const path = crewRoute(s, origin, sides);
                if (!path)
                    continue;
                const ticks = path.reduce((n, p) => n +
                    (s.tracks[key(p.x, p.z)] === paved
                        ? 3
                        : s.frost && cold(s)
                            ? 8
                            : 5), Math.ceil(Math.round(5 * (Math.abs(from.x - origin.x) + Math.abs(from.z - origin.z))) / (s.tracks[key(origin.x, origin.z)] === paved ? 2 : 1)));
                if (ticks < best) {
                    w = candidate;
                    best = ticks;
                }
                if (!best)
                    break;
            }
            if (!w)
                return "No passage · no idle worker can reach this section";
            const finish = w.x % 5 || w.z % 5 ? w.path[0] : undefined;
            w.job = h.id;
            phase(w, "Approaching");
            if (finish)
                w.path.push(finish);
            break;
        }
    }
    s.revision++;
    return "";
}
function moveDoors(h, open) {
    h.swing ??= h.open ? swingTicks : 0;
    h.open = open;
}
function advanceDoors(s) {
    for (const h of s.sites)
        if (h.swing !== undefined) {
            h.swing += h.open ? 1 : -1;
            if (h.open ? h.swing >= swingTicks : h.swing <= 0)
                delete h.swing;
        }
}
// A closing order leaves the passage physically open. Stop new traffic
// at the threshold while the last steps and any ordered Cross finish.
function inLane(h, x, z) {
    const u = Math.abs(x - h.x), v = Math.abs(z - h.z);
    return h.vertical ? u < 1 && v < 2 : v < 1 && u < 2;
}
export function gateCrew(s, h) {
    return s.workers.filter((w) => w.job === h.id ||
        inLane(h, w.x / 5, w.z / 5) ||
        w.cart?.trail.some((p) => inLane(h, p.x / 5, p.z / 5)));
}
function hostileCrossing(s, h) {
    return s.siege?.foes.some((f) => inLane(h, f.x / 5, f.z / 5));
}
export function settleGates(s) {
    for (const h of s.sites) {
        if (!h.closing)
            continue;
        const crew = gateCrew(s, h);
        if (!crew.length && !hostileCrossing(s, h)) {
            delete h.closing;
            moveDoors(h, false);
            s.revision++;
            continue;
        }
        // A cancelled order can leave an idle villager in the doorway.
        // Walk to a safe side, preserving all active loads and destinations.
        for (const w of crew) {
            if (w.blocked && inLane(h, w.x / 5, w.z / 5) && !(w.x % 5 || w.z % 5)) {
                // A second closure can strand a load here. Move one cell onto
                // the apron without discarding its job, cargo or return phase.
                const p = position(w);
                const exits = [1, -1].map((side) => offset({ ...p, vertical: h.vertical }, 0, side));
                w.path = [exits.find((a) => connected(s, a)) ?? exits[0]];
                w.revision = s.revision;
                w.blocked = false;
            }
            if (!w.job &&
                !w.timber &&
                !w.stone &&
                !w.payment &&
                !w.cargo &&
                w.phase === "Idle" &&
                !(w.x % 5 || w.z % 5)) {
                w.job = h.id;
                phase(w, "Clearing");
            }
        }
    }
}
function delivery(s, w, h) {
    phase(w, "Delivering");
    // A path chosen before the scaffolding arrived may now cross the deck.
    // Reconsider it at the next whole cell, without interrupting a step.
    for (const a of s.workers)
        if (a.path.some((p) => Math.abs(p.x - h.x) <= 3 && Math.abs(p.z - h.z) <= 3))
            a.revision = -1;
}
export function crewRoute(s, from, goals) {
    let work;
    for (const w of s.workers) {
        if (w.phase !== "Delivering" && w.phase !== "Building")
            continue;
        const h = s.sites.find((h) => h.id === w.job);
        if (!h)
            continue;
        const weights = (work ??= new Map());
        workZone(h, w, (x, z, cost) => {
            const k = key(x, z);
            weights.set(k, Math.max(cost, weights.get(k) ?? 0));
        });
    }
    return search(s, from, goals, new Set(), work);
}
// Only divert an existing load. Keep the current step and delivery point,
// leaving every other worker's network and the doors themselves alone.
export function otherGate(s, w) {
    if (!(w.cargo || w.timber || w.stone || w.payment) ||
        w.revision !== s.revision ||
        w.path.length < 3)
        return;
    const gates = s.sites.filter((h) => h.kind === "gate" && complete(h) && h.open && h.hp && !h.closing);
    if (gates.length < 2)
        return;
    function first(line) {
        for (const p of line) {
            const h = gates.find((h) => inLane(h, p.x, p.z));
            if (h)
                return h;
        }
    }
    const avoid = first(w.path);
    if (!avoid || gateCrew(s, avoid).includes(w))
        return;
    const mid = !!(w.x % 5 || w.z % 5);
    const start = mid ? w.path[0] : position(w);
    if (inLane(avoid, start.x, start.z))
        return;
    const closed = {
        ...s,
        sites: s.sites.map((h) => (h === avoid ? { ...h, open: false } : h)),
    };
    const path = crewRoute(closed, start, [w.path.at(-1)]);
    if (!path)
        return;
    if (mid)
        path.unshift(start);
    const via = first(path);
    if (!via || via === avoid)
        return;
    const x = via.x - avoid.x, z = via.z - avoid.z;
    const direction = Math.abs(x) >= Math.abs(z)
        ? x > 0
            ? "East"
            : "West"
        : z > 0
            ? "South"
            : "North";
    return {
        avoid: avoid.id,
        via: via.id,
        path,
        direction,
        extra: path.length - w.path.length,
    };
}
// Preserve the last metre of a cart's route in fifths, even on paving.
// Gate occupancy and the visible axle use the same trail.
function moveBy(w, dx, dz) {
    if (w.cart) {
        const { trail } = w.cart;
        for (let i = 0; i < Math.abs(dx) + Math.abs(dz); i++) {
            trail.push({ x: w.x + i * Math.sign(dx), z: w.z + i * Math.sign(dz) });
            if (trail.length > 5)
                trail.shift();
            w.cart.travel++;
        }
    }
    w.x += dx;
    w.z += dz;
}
// The axle crosses the previous node as the puller reaches the next one.
function rollCart(s, w) {
    const cart = w.cart;
    const p = cart?.trail[0];
    if (!cart ||
        !p ||
        p.x % 5 ||
        p.z % 5 ||
        Math.abs(w.x - p.x) + Math.abs(w.z - p.z) !== 5)
        return;
    const out = w.x > p.x ? 1 : w.x < p.x ? 3 : w.z > p.z ? 2 : 0;
    const k = key(p.x / 5, p.z / 5);
    if (cart.entry !== undefined && s.tracks[k] && s.tracks[k] !== paved) {
        const before = s.ruts[k] ?? 0, after = roll(before, cart.entry, out, !!w.cargo);
        if (before !== after) {
            s.ruts[k] = after;
            s.trackVersion++;
        }
    }
    cart.entry = (out + 2) % 4;
}
export function walk(s, w, goals) {
    const p = position(w);
    if (Number.isInteger(p.x) && Number.isInteger(p.z)) {
        if (goals.some((a) => same(a, p)))
            return true;
        if (w.revision !== s.revision || !w.path.length) {
            if (w.blocked && w.revision === s.revision)
                return false;
            const result = crewRoute(s, p, goals);
            w.path = result || [];
            w.blocked = !result;
            w.revision = s.revision;
        }
    }
    const a = w.path[0];
    if (a) {
        if (!(w.x % 5 || w.z % 5)) {
            for (const h of s.sites)
                if (((h.open && h.swing !== undefined) ||
                    (h.closing && h.id !== w.job)) &&
                    inLane(h, a.x, a.z) &&
                    !inLane(h, p.x, p.z))
                    return false;
        }
        const k = key(a.x, a.z);
        const clear = clearRoad(s, a, k);
        // After first snow, dirt takes seven or eight ticks per metre.
        // Keep the courier on the same path during the missed footfall.
        if (s.frost && !clear && (s.tick + w.id) % 3 === 0 && cold(s))
            return false;
        const speed = clear ? 2 : 1;
        const move = (d) => Math.sign(d) * Math.min(Math.abs(d), speed);
        moveBy(w, move(a.x * 5 - w.x), move(a.z * 5 - w.z));
        if (same(position(w), a)) {
            w.path.shift();
            if (w.cart)
                rollCart(s, w);
            if ((a.z >= -10 || a.z <= -44) && (s.tracks[k] ?? 0) < 12) {
                s.tracks[k] = (s.tracks[k] ?? 0) + 1;
                s.trackVersion++;
            }
        }
    }
    return false;
}
export function guild(s) {
    return s.sites.find((h) => h.kind === "hall" && complete(h) && reachable(s, h));
}
// Leave a resident in the old home so relocating never closes a market.
export function newResident(s, h) {
    if (h.kind !== "home" ||
        !complete(h) ||
        s.workers.some((w) => w.home === h.id) ||
        !reachable(s, h))
        return;
    return s.workers.find((w, i) => w.home &&
        s.workers.slice(0, i).some((mate) => mate.home === w.home) &&
        !isolated(s, w) &&
        reachable(s, residence(s, w)));
}
export function guildLimit(s) {
    return (16 +
        2 *
            s.sites.filter((h) => (h.lodge || outpost(h)) && complete(h) && reachable(s, h)).length);
}
export function connectedBeds(s) {
    const homes = s.sites.filter((h) => h.kind === "home" && complete(h) && reachable(s, h)).length;
    return 1 + 2 * homes;
}
export function capacity(s) {
    return Math.min(guild(s) ? guildLimit(s) : 10, connectedBeds(s));
}
// Home addresses are stable site IDs. Closing a gate cuts the journey,
// not the family's claim on a bed. Refill vacancies in crew order.
export function residence(s, w) {
    return s.sites.find((h) => h.id === (w.id === 1 ? s.sites[0].id : w.home));
}
function house(s) {
    const homes = s.sites.filter((h) => h.kind === "home" && complete(h) && reachable(s, h));
    for (const w of s.workers) {
        if (w.id === 1 || w.home)
            continue;
        const h = homes.find((h) => s.workers.filter((a) => a.home === h.id).length < 2);
        if (!h)
            break;
        w.home = h.id;
        for (const mate of s.workers)
            if (mate.home === h.id && mate !== w && heading(mate)) {
                if (mate.phase === "At home" &&
                    !same(doorstep(s, mate), position(mate)))
                    phase(mate, "Idle");
                else
                    mate.revision = -1;
            }
    }
}
export function doorstep(s, w) {
    const h = residence(s, w);
    if (!h)
        return;
    if (h.kind === "mill")
        return { x: mill.x + 1, z: mill.z };
    const side = s.workers.find((a) => a.home === h.id) === w ? -1 : 1;
    const [u, v] = [
        [side, 2],
        [-2, side],
        [-side, -2],
        [2, -side],
    ][h.facing ?? Number(h.vertical)];
    return { x: h.x + u, z: h.z + v };
}
function heading(w) {
    return w.phase === "Going home" || w.phase === "At home";
}
export function available(w) {
    return w.phase === "Idle" || heading(w) || !!w.visit;
}
// Invite neighbours on opening day and after a local sale. Leave both
// axes clear for through traffic. A job can recall a visitor at any cell.
function gather(s, p) {
    if (!connected(s, p) ||
        s.workers.some((w) => w.visit && center(w.visit.x) === p.x && center(w.visit.z) === p.z))
        return;
    const distance = (w) => Math.abs(w.x / 5 - p.x) + Math.abs(w.z / 5 - p.z);
    const free = s.workers
        .filter((w) => (w.phase === "Idle" || w.phase === "At home") &&
        !w.job &&
        !w.cargo &&
        !w.payment &&
        !w.timber &&
        !w.stone &&
        !(w.x % 5 || w.z % 5) &&
        distance(w) <= 16 &&
        connected(s, position(w)))
        .sort((a, b) => distance(a) - distance(b) || a.id - b.id);
    if (free.length < 2)
        return;
    const spots = [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
    ].map(([x, z]) => ({ x: p.x + x, z: p.z + z }));
    for (const w of free.slice(0, 3)) {
        const walkTo = (a) => Math.abs(w.x / 5 - a.x) + Math.abs(w.z / 5 - a.z);
        spots.sort((a, b) => walkTo(a) - walkTo(b));
        phase(w, "To the plaza");
        w.visit = spots.shift();
    }
}
function visit(s, w, goal) {
    const x = center(goal.x), z = center(goal.z);
    if (!connected(s, goal) ||
        s.sites.some((h) => h.x === x && h.z === z) ||
        ++w.time >= (w.phase === "At the plaza" ? 88 : 160)) {
        phase(w, "Idle");
        w.time = 160;
    }
    else if (w.phase === "To the plaza" && walk(s, w, [goal]))
        phase(w, "At the plaza");
}
function homeward(s, w) {
    if (w.phase === "At home") {
        w.time = Math.min(w.time + 1, 86400 * hz);
        return;
    }
    if (w.phase === "Idle") {
        if (w.time < 120 + (w.id % 5) * 7) {
            w.time++;
            return;
        }
        const h = residence(s, w);
        if (!h || !reachable(s, h))
            return;
        phase(w, "Going home");
    }
    const goal = doorstep(s, w);
    if (!goal || !connected(s, goal))
        phase(w, "Idle");
    else if (walk(s, w, [goal]))
        phase(w, "At home");
}
export function claimed(s, h) {
    return !!h.closing || s.workers.some((a) => a.job === h.id);
}
// Never rearrange sites or interrupt a trip. A marked job keeps its
// place while cut off and leaves other reachable projects free to start.
function project(s, onlyNext = false) {
    let normal;
    for (const h of s.sites) {
        if (!projectDue(h) ||
            (!!h.request && stoneNeeded(s, h) && !s.stone) ||
            h.schedule === "Hold" ||
            ((onlyNext || normal) && h.schedule !== "Next") ||
            claimed(s, h) ||
            !reachable(s, h))
            continue;
        if (h.schedule === "Next")
            return h;
        normal = h;
    }
    return normal;
}
// Check again at pickup. An arrival or a policy change may spend or
// protect stock after a courier has already started walking to the mill.
export function saleGrain(s) {
    return Math.max(0, s.grain - Math.max(setAside(s), s.reserveGrain ? arrivalGrain : 0));
}
// Committed harvests count for dispatch only. Workers finish complete
// loads and the mill never spends anything until a delivery lands.
function cropLoad(w) {
    if (!w.job || w.blocked || w.oven)
        return 0;
    switch (w.phase) {
        case "Fetching cart":
            return cartLoad;
        case "To the croft":
        case "Harvesting":
        case "Hauling grain":
            return w.cart ? cartLoad : 3;
        default:
            return 0;
    }
}
export function incomingGrain(s) {
    return s.workers.reduce((n, w) => n +
        cropLoad(w) +
        (!w.job &&
            !w.blocked &&
            !w.bread &&
            !assigned(w) &&
            w.phase !== "Supplying the pass" &&
            w.phase !== "Delivering provisions"
            ? w.cargo
            : 0), 0);
}
export function harvestOpen(s) {
    const target = Math.min(s.grainTarget ?? Infinity, dryLimit(s));
    return target === Infinity || s.grain + incomingGrain(s) < target;
}
export function workplace(h) {
    return (h.kind === "market" ||
        h.kind === "farm" ||
        h.kind === "wood" ||
        h.kind === "quarry");
}
export function marketGrain(s) {
    return Math.min(saleGrain(s), Math.max(0, s.grain - winterHold(s)), 2 * recoveryTrade(s));
}
function service(s, kind, post) {
    const harvest = harvestOpen(s);
    const quarryRoom = s.stone +
        s.workers.filter((w) => (w.stone && !w.job) ||
            ["To the quarry", "Cutting stone", "Hauling stone"].includes(w.phase)).length <
        stoneTarget;
    const available = marketGrain(s) -
        2 * s.workers.filter((w) => w.phase === "Collecting grain").length;
    return s.sites
        .filter((h) => complete(h) &&
        h.bakery !== "ordered" &&
        (!post || post === h.id) &&
        h.ready <= s.tick &&
        (!kind ||
            h.kind === kind ||
            (kind === "farm" && (h.kind === "wood" || h.kind === "quarry"))) &&
        ((h.kind === "quarry" &&
            quarryRoom &&
            !cold(s) &&
            cutsLeft(s, h) > 0) ||
            (h.kind === "wood" && h.stock <= 1) ||
            (h.kind === "farm" && (harvest || ovenFor(s, h)) && canReap(s, h)) ||
            (h.kind === "market" &&
                !h.villageOven &&
                !s.workers.some((w) => w.oven === h.id) &&
                available >= 2 &&
                (!h.exporting || bridgeOpen(s)))) &&
        !claimed(s, h) &&
        reachable(s, h))
        .sort((a, b) => a.ready - b.ready || a.id - b.id)[0];
}
// Reserve a bundle at dispatch. The nearest pickup face is also the one
// walk() will use. Compare both legs at actual road speeds plus loading.
export function reserved(s, h) {
    return s.workers.filter((w) => w.source === h.id).length;
}
function supplier(s, w, h) {
    const yards = s.sites.filter((a) => a.kind === "wood" &&
        complete(a) &&
        a.stock > reserved(s, a) &&
        reachable(s, a));
    if (!yards.length)
        return 0;
    const start = position(w);
    const travel = (path) => path.reduce((cost, p) => cost + stepCost(s, p, key(p.x, p.z)), 0);
    function trip(goals, loading) {
        const pickup = crewRoute(s, start, goals);
        if (!pickup)
            return Infinity;
        const delivery = crewRoute(s, pickup.at(-1) ?? start, approach(h));
        return delivery ? travel(pickup) + loading + travel(delivery) : Infinity;
    }
    let best = trip([mill], s.sites[0].stock ? 6 : 20), source = 0;
    for (const a of yards) {
        const ticks = trip(approach(a), 6);
        if (ticks < best) {
            best = ticks;
            source = a.id;
        }
    }
    return source;
}
function take(s, w, h) {
    w.job = h.id;
    if (h.bakery === "ordered") {
        h.bakery = "building";
        beginWork(s, h, false);
        s.revision++;
    }
    if (h.request)
        beginWork(s, h, h.request === "Stone");
    if (s.frost && complete(h)) {
        const oven = ovenFor(s, h);
        if (oven)
            w.oven = oven.id;
    }
    if (!complete(h)) {
        delete h.schedule;
        if (h.upgrade) {
            phase(w, "Collecting stone");
            return;
        }
        w.source = supplier(s, w, h);
        phase(w, w.source ? "To the stack" : "To the mill");
    }
    else
        phase(w, h.kind === "quarry"
            ? "To the quarry"
            : h.kind === "wood"
                ? "To the grove"
                : h.kind === "farm"
                    ? h.cart && !w.oven
                        ? "Fetching cart"
                        : "To the croft"
                    : "Collecting grain");
}
// Forecast just the next two arrivals. A ripe field already assigned to
// a worker counts toward that target, but the mill gets grain only on delivery.
export function growthNeeds(s) {
    const jobs = s.workers.filter((w) => w.job && !w.blocked);
    const harvests = jobs.filter(cropLoad);
    const crops = harvests.length;
    const building = (kind) => s.sites.filter((h) => h.kind === kind && !complete(h) && jobs.some((w) => w.job === h.id)).length;
    const homes = capacity(s) + 2 * building("home");
    const target = Math.max(s.workers.length, Math.min(guildLimit(s), s.workers.length + 2));
    const grain = s.grain + harvests.reduce((n, w) => n + cropLoad(w), 0);
    return {
        target,
        homes,
        grain,
        crops,
        needBed: homes < target,
        needGrain: grain <
            Math.min(target - s.workers.length, Math.max(0, homes - s.workers.length)) *
                arrivalGrain,
    };
}
function grow(s) {
    if (!s.sites.some(projectDue) || s.workers.length >= guildLimit(s))
        return;
    const free = s.workers.filter((w) => w.priority === "General" &&
        !w.job &&
        available(w) &&
        !w.cargo &&
        !w.stone &&
        !w.payment &&
        !w.timber &&
        !(w.x % 5 || w.z % 5) &&
        connected(s, position(w)));
    if (!free.length)
        return;
    const urgent = project(s, true);
    if (urgent)
        take(s, free.shift(), urgent);
    // Each candidate contributes its legal delivery faces. A single
    // cheapest-path search from the mill resolves the closest planned site.
    const normal = (kind) => {
        const options = s.sites.filter((h) => h.kind === kind &&
            !complete(h) &&
            !claimed(s, h) &&
            h.schedule !== "Hold" &&
            reachable(s, h));
        if (options.length < 2)
            return options[0];
        const path = crewRoute(s, mill, options.flatMap(approach));
        if (!path)
            return;
        const end = path.at(-1) ?? mill;
        return options.find((h) => approach(h).some((a) => same(a, end)));
    };
    while (free.length) {
        const need = growthNeeds(s);
        const home = need.needBed && normal("home");
        if (home) {
            take(s, free.shift(), home);
            continue;
        }
        if (!need.needGrain || need.crops >= 2 || !harvestOpen(s))
            break;
        const fields = s.sites.filter((h) => h.kind === "farm" && complete(h) && reachable(s, h) && canReap(s, h));
        if (fields.length < 2) {
            const pending = s.sites.filter((h) => h.kind === "farm" && !complete(h) && claimed(s, h)).length;
            const farm = fields.length + pending < 2 && normal("farm");
            if (farm) {
                take(s, free.shift(), farm);
                continue;
            }
        }
        // Retain the usual oldest-ready order among crops. Choose the shortest
        // walk to its edge, including paved shortcuts, with stable crew ties.
        const field = fields
            .filter((h) => h.ready <= s.tick && !claimed(s, h))
            .sort((a, b) => a.ready - b.ready || a.id - b.id)[0];
        if (!field)
            break;
        let shortest = Infinity, index = -1;
        for (const [i, w] of free.entries()) {
            const walk = crewRoute(s, position(w), approach(field));
            if (!walk)
                continue;
            const ticks = walk.reduce((n, p) => n + stepCost(s, p, key(p.x, p.z)), 0);
            if (ticks < shortest) {
                shortest = ticks;
                index = i;
            }
        }
        if (index < 0)
            break;
        take(s, free.splice(index, 1)[0], field);
    }
}
// Specialists claim a matching job before general dispatch. Idle specialists
// help on other tasks, and no assignment interrupts a load already in transit.
function dispatch(s) {
    const hall = guild(s);
    if (!hall)
        return;
    // A post is first refusal on one ready site. Never leave it reserved
    // while its regular worker is busy, walking between cells or cut off.
    for (const w of s.workers) {
        if (!w.post ||
            w.job ||
            w.cargo ||
            w.payment ||
            w.timber ||
            w.stone ||
            w.cart ||
            w.x % 5 ||
            w.z % 5 ||
            !available(w) ||
            !connected(s, position(w)))
            continue;
        const h = project(s, true) ?? service(s, undefined, w.post);
        if (h)
            take(s, w, h);
    }
    for (const w of s.workers) {
        if (w.priority === "General" ||
            !available(w) ||
            w.job ||
            w.cargo ||
            w.stone ||
            w.timber ||
            w.payment ||
            !connected(s, position(w)))
            continue;
        const h = w.priority === "Build"
            ? project(s)
            : (project(s, true) ??
                service(s, w.priority === "Harvest" ? "farm" : "market"));
        if (h)
            take(s, w, h);
    }
    if (hall.growth)
        grow(s);
    // When someone has spent an in-game hour at home, give the guild
    // a chance to match routine jobs by distance and time off. Keep the
    // existing specialist, growth and construction priorities above.
    const shift = 60 * hz;
    if (!s.workers.some((w) => w.phase === "At home" && w.time >= shift && !isolated(s, w)) ||
        project(s))
        return;
    const free = s.workers.filter((w) => available(w) &&
        !(w.x % 5 || w.z % 5) &&
        !w.job &&
        !w.cargo &&
        !w.cart &&
        !w.payment &&
        !w.timber &&
        !w.stone &&
        !isolated(s, w));
    while (free.length) {
        const h = service(s);
        if (!h)
            break;
        // Pickups for market orders and handcarts start at the mill.
        // Estimate cardinal distance cheaply and let walk() find the
        // route. Each 25 extra ticks at home offsets a metre of travel.
        const stop = (h.cart && !ovenFor(s, h)) || h.kind === "market" ? mill : h;
        const score = (w) => 25 * (Math.abs(w.x / 5 - stop.x) + Math.abs(w.z / 5 - stop.z)) -
            (w.phase === "At home" ? Math.max(0, w.time - shift) : 0);
        free.sort((a, b) => score(a) - score(b) || a.id - b.id);
        take(s, free.shift(), h);
    }
}
// The final metre belongs to one courier from approach through payment.
// Grant it before movement so simultaneous arrivals cannot both claim it.
function admitCourier(s) {
    const end = 5 * (toll.z + 1);
    const queue = s.workers.filter((w) => w.phase === "Waiting for scales" ||
        (w.phase === "Crossing river" && w.z === end));
    if (!queue.length)
        return;
    const busy = s.workers.some((w) => w.phase === "At the tollhouse" ||
        (w.phase === "Crossing river" && w.z < end));
    queue.sort((a, b) => b.time - a.time || a.id - b.id);
    for (const w of queue) {
        const next = !busy && w === queue[0] ? "Crossing river" : "Waiting for scales";
        if (w.phase !== next)
            phase(w, next);
    }
}
export const unloading = (w) => !!w.cart && w.phase === "Hauling grain" && w.time > 0;
function approachBay(s, w) {
    const open = bays.filter((p) => !s.workers.some((other) => unloading(other) && same(position(other), p)));
    // Three busy hoists should only hold drivers at the yard, never freeze
    // an unrelated trip mid-step, especially while passing through a gate.
    if (!open.length) {
        if (bays.some((b) => same(position(w), b)))
            return false;
        return walk(s, w, bays);
    }
    const end = w.path.at(-1);
    if (end && !(w.x % 5 || w.z % 5) && !open.some((p) => same(p, end)))
        w.path = [];
    return walk(s, w, open);
}
function deliverGrain(s, w) {
    if (!w.cart)
        return walk(s, w, [mill]);
    if (!w.time) {
        if (!approachBay(s, w))
            return false;
        // An earlier bay on the path may have freed up since dispatch.
        // Once the hoist takes the load there is no remaining journey.
        if (w.path.length)
            w.path = [];
    }
    return ++w.time >= unloadTicks;
}
function update(s, w) {
    if (s.frost && provisionTrip(s, w))
        return;
    if (assigned(w))
        return driveCart(s, w);
    const span = s.riverRoad?.builder === w.id
        ? s.riverRoad
        : (s.frost?.roofs?.find((c) => c.builder === w.id) ??
            s.crossings?.find((c) => c.builder === w.id) ??
            s.clearings?.find((c) => c.builder === w.id));
    if (span && workOnRoute(s, w, span))
        return;
    if (w.phase === "Returning") {
        // A cancelled trip can end between two nodes. Retreat to the nearest node.
        if (w.x % 5 || w.z % 5) {
            moveBy(w, Math.sign(Math.round(w.x / 5) * 5 - w.x), Math.sign(Math.round(w.z / 5) * 5 - w.z));
            return;
        }
        phase(w, "Idle");
    }
    if (w.blocked &&
        w.revision === s.revision &&
        (w.phase === "To the stack" ||
            w.phase === "To the mill" ||
            w.phase === "Carrying timber")) {
        // A closed gate must not reserve a job indefinitely.
        if (span)
            delete span.builder;
        phase(w, "Idle");
    }
    if (w.blocked &&
        w.revision === s.revision &&
        !w.cargo &&
        [
            "To the quarry",
            "Fetching cart",
            "Collecting stone",
            "To the grove",
            "To the croft",
            "Collecting grain",
        ].includes(w.phase))
        phase(w, "Idle");
    // When an outward market trip is cut off, send the load back to the mill
    // if it is on this side of the closure. A changed network gets a fresh
    // path attempt first. A stranded carrier keeps its cargo until connected.
    if (w.blocked &&
        w.revision === s.revision &&
        (w.phase === "Supplying market" ||
            w.phase === "Crossing river" ||
            w.phase === "Bringing crowns") &&
        connected(s, position(w))) {
        w.job = 0;
        phase(w, "Idle");
    }
    if (w.blocked &&
        w.phase === "Carrying stone" &&
        w.revision === s.revision &&
        connected(s, position(w)))
        phase(w, "Restocking stone");
    if (!w.job) {
        if (w.stone || w.timber || w.cargo || w.payment || w.cart) {
            if (w.phase === "Idle")
                phase(w, w.cart && !w.cargo
                    ? "Returning cart"
                    : w.stone
                        ? "Returning stone"
                        : w.timber
                            ? "Returning timber"
                            : w.payment
                                ? "Returning crowns"
                                : w.bread
                                    ? "Returning bread"
                                    : "Returning grain");
            if (walk(s, w, [mill])) {
                s.stone += w.stone;
                w.stone = 0;
                s.sites[0].stock += w.timber;
                w.timber = 0;
                if (w.bread) {
                    s.coins += breadPrice;
                    w.bread = false;
                }
                else
                    s.grain += w.cargo;
                s.coins += w.payment;
                w.payment = 0;
                w.cargo = 0;
                delete w.cart;
                phase(w, "Idle");
            }
            return;
        }
        // Finish the current fractional metre before rerouting. An ordinary
        // walk never leaves a worker between cells without a path.
        if ((w.phase === "Going home" || w.visit) && (w.x % 5 || w.z % 5)) {
            walk(s, w, [w.path[0]]);
            return;
        }
        if (s.siege) {
            const duty = s.siege.guards.find((g) => g.worker === w.id);
            if (duty) {
                const post = s.sites.find((h) => h.id === duty.site);
                if (post) {
                    if (w.phase !== "To the watch" && w.phase !== "On watch")
                        phase(w, "To the watch");
                    if (w.phase === "To the watch" &&
                        walk(s, w, post.id === 1 ? [mill] : approach(post)))
                        phase(w, "On watch");
                    return;
                }
            }
        }
        if (!connected(s, position(w))) {
            if (w.phase === "Going home" || w.visit)
                phase(w, "Idle");
            return;
        }
        const next = project(s) ?? service(s);
        if (!next)
            return w.visit ? visit(s, w, w.visit) : homeward(s, w);
        take(s, w, next);
    }
    const h = s.sites.find((h) => h.id === w.job);
    switch (w.phase) {
        case "To the quarry":
            if (walk(s, w, approach(h)))
                phase(w, "Cutting stone");
            break;
        case "Cutting stone":
            if (++w.time >= 50) {
                takeStone(s, h);
                h.ready = s.tick + recoveryTicks(h, s);
                w.stone = 1;
                phase(w, "Hauling stone");
            }
            break;
        case "Hauling stone":
            if (walk(s, w, [mill])) {
                s.stone += w.stone;
                h.output += w.stone;
                w.stone = 0;
                phase(w, "Idle");
            }
            break;
        case "Collecting stone":
            if (walk(s, w, [mill]))
                phase(w, "Loading stone");
            break;
        case "Loading stone":
            if (++w.time >= 8) {
                w.stone = 1;
                h.upgrade = "carried";
                phase(w, "Carrying stone");
            }
            break;
        case "Restocking stone":
            if (walk(s, w, [mill])) {
                w.stone = 0;
                h.upgrade = "reserved";
                phase(w, "Idle");
            }
            break;
        case "Carrying stone":
            if (walk(s, w, approach(h)))
                delivery(s, w, h);
            break;
        case "Fetching cart":
            if (approachBay(s, w)) {
                w.cart = { trail: [], travel: 0 };
                phase(w, "To the croft");
            }
            break;
        case "To the croft":
            if (walk(s, w, approach(h))) {
                if (w.cart) {
                    w.cart.trail = [];
                    delete w.cart.entry;
                }
                phase(w, "Harvesting");
            }
            break;
        case "Harvesting":
            if (++w.time >= harvestTicks) {
                h.ready = s.tick + cropWait(s, h);
                if (s.frost?.summer === "peace") {
                    const plots = (s.frost.stubble ??= []);
                    const cut = plots.find((p) => same(p, h));
                    if (cut)
                        cut.cuts++;
                    else
                        plots.push({ x: h.x, z: h.z, cuts: 1 });
                }
                w.cargo = w.cart ? cartLoad : 3;
                phase(w, "Hauling grain");
            }
            break;
        case "Hauling grain":
            if (w.oven)
                deliverBasket(s, w, h);
            else if (deliverGrain(s, w)) {
                const harvest = w.cargo + northernBonus(s, h);
                s.grain += harvest;
                h.output += harvest;
                w.cargo = 0;
                delete w.cart;
                phase(w, "Idle");
            }
            break;
        case "Collecting grain":
            if (walk(s, w, [mill])) {
                if (marketGrain(s) < 2) {
                    phase(w, "Idle");
                    break;
                }
                if (s.frost?.summer === "rebuild")
                    s.frost.recoveryLoads = recoveryTrade(s) - 1;
                s.grain -= 2;
                w.cargo = 2;
                phase(w, "Supplying market");
            }
            break;
        case "Supplying market":
            if (walk(s, w, approach(h))) {
                if (!reachable(s, h)) {
                    w.job = 0;
                    phase(w, "Returning");
                    break;
                }
                if (h.exporting && !bridgeOpen(s)) {
                    w.job = 0;
                    phase(w, "Returning");
                }
                else
                    phase(w, h.bakery === "ready"
                        ? "Baking"
                        : h.exporting
                            ? "Crossing river"
                            : "Trading");
            }
            break;
        case "Baking":
            if (++w.time >= bakeTicks) {
                w.bread = true;
                // Keep the batch intact. A closed bridge stops exports, but a baker
                // who can still reach town can sell at the local counter.
                phase(w, h.exporting && bridgeOpen(s) && reachable(s, h)
                    ? "Crossing river"
                    : "Trading");
            }
            break;
        case "Waiting for scales":
            w.time++;
            break;
        case "Crossing river":
            if (walk(s, w, [toll]))
                phase(w, "At the tollhouse");
            break;
        case "At the tollhouse":
            if (++w.time >= 36) {
                w.cargo = 0;
                // The buyer takes custody here. Only the returning courier can
                // deposit crowns, even if the market disappears on the way back.
                s.freight.push({ tick: s.tick, bread: !!w.bread });
                w.payment = w.bread ? breadExport : 7;
                w.bread = false;
                phase(w, "Bringing crowns");
            }
            break;
        case "Bringing crowns":
            if (walk(s, w, approach(h))) {
                h.output += w.payment;
                s.coins += w.payment;
                w.payment = 0;
                h.ready = s.tick + marketRest;
                phase(w, "Idle");
            }
            break;
        case "Trading":
            if (++w.time >= tradeTicks) {
                if (!reachable(s, h)) {
                    w.job = 0;
                    phase(w, "Returning");
                    break;
                }
                h.ready = s.tick + marketRest;
                if (!w.bread && h.bakery !== "ready" && h.bakery !== "building")
                    h.receipt = counter(h, position(w));
                const extra = premium(s, h);
                if (extra) {
                    h.charter++;
                    if (h.receipt !== undefined)
                        h.premium = true;
                }
                const regional = northernBonus(s, h);
                if (regional && h.receipt !== undefined)
                    h.eastmere = true;
                const amount = (w.bread ? breadPrice : 3) + extra + regional;
                h.output += amount;
                s.coins += amount;
                w.bread = false;
                w.cargo = 0;
                phase(w, "Idle");
                if (s.plazas.length) {
                    const p = activePlazas(s).find((p) => Math.abs(h.x - p.x) + Math.abs(h.z - p.z) === 6);
                    if (p)
                        gather(s, p);
                }
            }
            break;
        case "To the grove":
            if (walk(s, w, [yardPoint(h, 2, -1)]))
                phase(w, "Cutting poles");
            break;
        case "Cutting poles":
            if (++w.time >= 50) {
                h.stock += 3;
                h.output += 3;
                h.ready = s.tick + recoveryTicks(h);
                phase(w, "Idle");
            }
            break;
        case "To the stack":
            if (walk(s, w, approach(s.sites.find((a) => a.id === w.source))))
                phase(w, "Loading timber");
            break;
        case "Loading timber":
            if (++w.time >= 6) {
                const yard = s.sites.find((a) => a.id === w.source);
                yard.stock--;
                w.source = 0;
                w.timber = 1;
                phase(w, "Carrying timber");
            }
            break;
        case "To the mill":
            if (walk(s, w, [mill]))
                phase(w, "Gathering timber");
            break;
        case "Gathering timber":
            if (++w.time >= (s.sites[0].stock ? 6 : 20)) {
                if (s.sites[0].stock)
                    s.sites[0].stock--;
                w.timber = 1;
                phase(w, "Carrying timber");
            }
            break;
        case "Carrying timber":
            if (walk(s, w, approach(h)))
                delivery(s, w, h);
            break;
        case "Delivering":
            if (++w.time >= 12) {
                if (w.stone) {
                    h.upgrade = "fitting";
                    w.stone = 0;
                }
                w.timber = 0;
                phase(w, "Building");
            }
            break;
        case "Building":
            if (h.work === duration - 1 && occupied(s, { ...h, hp: 2 })) {
                for (const a of s.workers)
                    if (!a.job &&
                        !a.cargo &&
                        !a.payment &&
                        !a.stone &&
                        !a.timber &&
                        available(a) &&
                        !(a.x % 5 || a.z % 5) &&
                        footprint({ ...h, hp: 2 }).has(key(a.x / 5, a.z / 5))) {
                        a.job = h.id;
                        phase(a, "Clearing");
                    }
                return;
            }
            if (++h.work === duration) {
                if (h.bakery === "building")
                    h.bakery = "ready";
                if (h.fittingGate) {
                    h.kind = "gate";
                    if (h.hp)
                        moveDoors(h, true);
                    else
                        h.open = true;
                    delete h.fittingGate;
                }
                if (h.upgrade) {
                    h.masonry = true;
                    delete h.upgrade;
                }
                h.hp = h.bracing ? 2 : strength(h);
                delete h.bracing;
                h.ready = s.tick + (h.kind === "farm" ? ripenTicks : 0);
                h.repair = false;
                s.revision++;
                phase(w, "Idle");
            }
            break;
        case "Clearing":
            if (walk(s, w, approach(h)))
                phase(w, "Idle");
            break;
        case "Approaching":
            if (w.blocked) {
                phase(w, "Idle");
                break;
            }
            if (walk(s, w, approach(h)))
                phase(w, same(position(w), offset(h, 0, 1)) ? "Crossing" : "Crossing out");
            break;
        case "Crossing out":
        case "Crossing":
            if (w.blocked) {
                phase(w, "Idle");
                break;
            }
            if (walk(s, w, [offset(h, 0, w.phase === "Crossing" ? -1 : 1)]))
                phase(w, "Idle");
            break;
    }
}
export function step(s, c) {
    if (s.siege?.result)
        return "The watch is over";
    if (s.frost?.outcome &&
        c?.type !== "summer" &&
        !(s.frost.outcome === "spring" && c?.type === "anotherWinter"))
        return "The season is over";
    const revision = s.revision;
    const error = c ? command(s, c) : "";
    s.tick++;
    while (s.freight.length && s.tick - s.freight[0].tick >= freightTicks)
        s.freight.shift();
    for (const h of s.sites)
        if (h.receipt !== undefined && s.tick + marketRest - h.ready >= stowTicks) {
            delete h.receipt;
            delete h.premium;
            delete h.eastmere;
        }
    advanceDoors(s);
    const tide = s.siege?.tide;
    if (tide)
        riverStep(s, tide);
    if (s.siege?.convoy)
        callDriver(s);
    if (s.siege)
        for (const g of s.siege.guards) {
            const w = s.workers[g.worker - 1];
            if (available(w) &&
                !(w.x % 5 || w.z % 5) &&
                !w.job &&
                !w.cargo &&
                !w.cart &&
                !w.timber &&
                !w.stone &&
                !w.payment)
                phase(w, "To the watch");
        }
    if (s.frost?.refuge)
        staffPass(s);
    if (s.frost?.flock)
        staffFlock(s);
    if (s.frost?.loft)
        staffLoft(s);
    if (s.frost && (!s.frost.summer || s.frost.slate))
        sendPorters(s);
    if (s.crossings)
        assignWorks(s);
    dispatch(s);
    admitCourier(s);
    for (const w of s.workers) {
        const was = w.cart?.travel;
        update(s, w);
        // At a stop on an apron the driver can pull the shafts alongside,
        // clearing the threshold even when a second gate blocks the next step.
        if (w.cart &&
            w.cart.travel === was &&
            !unloading(w) &&
            w.cart.trail.length &&
            !(w.x % 5 || w.z % 5))
            w.cart.trail.shift();
    }
    // Raiders can leave a doorway or fall to a shot on this tick. Resolve
    // closures against final occupancy before exposing a saveable state.
    if (s.siege)
        advanceSiege(s, s.siege);
    settleGates(s);
    if (revision !== s.revision)
        house(s);
    // Leave the last two places for the ferry family. They join on arrival
    // or when the village finally has beds, without eating an arrival ration.
    if (tide && tide.passengers.length < 2 && docked(tide, s.tick)) {
        // The ferry ties up alongside the south span. A sealed town must
        // reopen a route before either traveller can join the workforce.
        if (bridgeOpen(s)) {
            const beds = capacity(s);
            while (tide.passengers.length < 2 && s.workers.length < beds) {
                const id = s.workers.length + 1;
                const traveller = worker(id, toll.x, -18 - tide.passengers.length);
                s.workers.push(traveller);
                tide.passengers.push(id);
                house(s);
                if (traveller.home)
                    phase(traveller, "Going home");
            }
        }
    }
    else if (s.tick % arrivalTicks === 0) {
        const limit = tide && tide.passengers.length < 2
            ? Math.min(7, capacity(s))
            : capacity(s);
        if (s.grain >= arrivalGrain && s.workers.length < limit) {
            s.grain -= arrivalGrain;
            s.workers.push(worker(s.workers.length + 1, mill.x, mill.z));
            house(s);
        }
    }
    // A family arriving on the deadline counts toward shelter before scoring.
    if (s.siege)
        s.siege.result = siegeOutcome(s, s.siege);
    if (s.frost && !s.frost.summer)
        winterBell(s);
    return error;
}
// Read seasonal phases at restore time. The simulator and winter orders
// can each be the first module in a replay or save reader.
const phases = new Set([
    "To the woodland",
    "Clearing land",
    "Laying road",
    "Roofing bridge",
    "Building bridge",
    "Fetching relief",
    "Winter convoy",
    "Returning from the pass",
    "On watch",
    "To the watch",
    "Idle",
    "Returning",
    "Returning timber",
    "Returning grain",
    "Returning bread",
    "Baking",
    "Returning stone",
    "Returning crowns",
    "To the plaza",
    "At the plaza",
    "Going home",
    "At home",
    "Approaching",
    "Crossing",
    "Crossing out",
    "Clearing",
    "To the stack",
    "Loading timber",
    "To the mill",
    "Gathering timber",
    "Carrying timber",
    "Delivering",
    "Building",
    "Fetching cart",
    "Returning cart",
    "To the croft",
    "Harvesting",
    "Hauling grain",
    "To the grove",
    "Cutting poles",
    "To the quarry",
    "Cutting stone",
    "Hauling stone",
    "Collecting stone",
    "Loading stone",
    "Restocking stone",
    "Carrying stone",
    "Collecting grain",
    "Supplying market",
    "Trading",
    "Crossing river",
    "Waiting for scales",
    "At the tollhouse",
    "Bringing crowns",
]);
const count = (n) => Number.isSafeInteger(n) && n >= 0;
export function onMap(p, scale = 1) {
    return (Number.isSafeInteger(p.x) &&
        Number.isSafeInteger(p.z) &&
        Math.abs(p.x) <= 22 * scale &&
        p.z <= 22 * scale &&
        (p.z >= -10 * scale || (p.x === toll.x * scale && p.z >= toll.z * scale)));
}
export function restore(raw) {
    const s = JSON.parse(raw);
    if (s.crossings !== undefined &&
        (s.siege ||
            !Array.isArray(s.crossings) ||
            s.crossings.length > 2 ||
            s.crossings.some((c, i) => !c ||
                !banks.some((b) => b.x === c.x) ||
                s
                    .crossings.slice(0, i)
                    .some((a) => a.x === c.x ||
                    (c.builder !== undefined && a.builder === c.builder)) ||
                !count(c.work) ||
                c.work > spanLength ||
                (c.work === spanLength && c.builder !== undefined) ||
                (c.work > 0 && c.work < spanLength && !c.builder) ||
                (c.builder !== undefined && (!count(c.builder) || !c.builder)))))
        throw Error("Invalid crossing");
    if (s.riverRoad !== undefined) {
        const r = s.riverRoad;
        if (!r ||
            !s.crossings?.some((c) => c.x === r.from && c.work === spanLength) ||
            !count(r.work) ||
            r.work > roadWork ||
            (r.work < roadWork && s.crossings.length !== 1) ||
            (r.work === roadWork && r.builder !== undefined) ||
            (r.work > 0 && r.work < roadWork && !r.builder) ||
            (r.builder !== undefined && (!count(r.builder) || !r.builder)))
            throw Error("Invalid north road");
    }
    if (s.clearings !== undefined &&
        (!Array.isArray(s.clearings) ||
            s.clearings.length > 2 ||
            s.clearings.some((c, i) => !c ||
                !banks.some((b) => c.center === b.center && openBank(s, b)) ||
                s.clearings.slice(0, i).some((a) => a.center === c.center) ||
                !count(c.work) ||
                c.work > clearingWork ||
                (c.work === clearingWork && c.builder !== undefined) ||
                (c.work > 0 && c.work < clearingWork && !c.builder) ||
                (c.builder !== undefined && (!count(c.builder) || !c.builder)))))
        throw Error("Invalid clearing");
    const validPosition = (p, k = 1) => onMap(p, k) ||
        (Number.isSafeInteger(p.x) &&
            Number.isSafeInteger(p.z) &&
            northCell(s, p.x, p.z, k));
    // Pre-road version 2 settlements have no surface history.
    if (s.freight === undefined)
        s.freight = [];
    s.stone ??= 0;
    if (s.grainTarget === undefined)
        s.grainTarget = null;
    if (s.reserveGrain === undefined)
        s.reserveGrain = false;
    s.tracks ??= {};
    if (s.ruts === undefined)
        s.ruts = {};
    if (s.plazas === undefined)
        s.plazas = [];
    s.trackVersion ??= 0;
    if (s.version !== 2 ||
        !Array.isArray(s.freight) ||
        s.freight.length > Math.ceil(freightTicks / 36) ||
        s.freight.some((f, i) => !f ||
            !count(f.tick) ||
            f.tick > s.tick ||
            s.tick - f.tick >= freightTicks ||
            (i > 0 && f.tick - s.freight[i - 1].tick < 36) ||
            typeof f.bread !== "boolean") ||
        typeof s.reserveGrain !== "boolean" ||
        !grainTargets.includes(s.grainTarget) ||
        !Number.isSafeInteger(s.grain) ||
        s.grain < 0 ||
        !Number.isSafeInteger(s.stone) ||
        s.stone < 0 ||
        typeof s.tracks !== "object" ||
        Array.isArray(s.tracks) ||
        !s.ruts ||
        typeof s.ruts !== "object" ||
        Array.isArray(s.ruts) ||
        Object.entries(s.ruts).some(([k, v]) => String(+k) !== k ||
            !s.tracks[+k] ||
            !Number.isInteger(v) ||
            v < 1 ||
            v >= 1 << 18) ||
        !Number.isSafeInteger(s.trackVersion) ||
        Object.entries(s.tracks).some(([k, v]) => {
            const x = Number(k) - 64 * Math.round(Number(k) / 64);
            return (!Number.isSafeInteger(+k) ||
                !roadCell(s, x, Math.round(+k / 64)) ||
                !Number.isInteger(v) ||
                (v !== paved && (v < 1 || v > 12)));
        }) ||
        !Array.isArray(s.sites) ||
        !Array.isArray(s.workers) ||
        !count(s.tick) ||
        !count(s.coins) ||
        !count(s.revision) ||
        !Number.isSafeInteger(s.seed) ||
        !count(s.next) ||
        s.sites[0]?.kind !== "mill" ||
        s.sites[0].id !== 1 ||
        s.sites[0].x !== -6 ||
        s.sites[0].z !== -6 ||
        !s.workers.length ||
        s.workers.length > names.length ||
        s.workers.some((w, index) => w.id !== index + 1 ||
            typeof w.name !== "string" ||
            (!phases.has(w.phase) && !winterPhases.includes(w.phase)) ||
            !count(w.time) ||
            !count(w.job) ||
            (!validPosition(w, 5) &&
                w.phase !== "Building bridge" &&
                w.phase !== "Laying road" &&
                w.phase !== "Clearing land") ||
            !Array.isArray(w.path) ||
            w.path.some((p) => !validPosition(p)) ||
            (w.job && !s.sites.some((h) => h.id === w.job))))
        throw Error("Unsupported save");
    if (!Array.isArray(s.plazas) ||
        s.plazas.length > 59 ||
        s.plazas.some((p, i) => !p ||
            !plotCenter(s, p) ||
            s.plazas.slice(0, i).some((a) => same(a, p)) ||
            plazaCells(p).some((a) => trackAt(s, a.x, a.z) !== paved)))
        throw Error("Invalid plaza");
    for (const w of s.workers) {
        w.cargo ??= 0;
        w.payment ??= 0;
        w.bread ??= false;
        w.source ??= 0;
        w.stone ??= 0;
        w.timber ??= Number(["Carrying timber", "Delivering"].includes(w.phase));
        w.priority ??= "General";
        if (w.cart !== undefined) {
            const a = w.cart;
            if (!a ||
                !count(a.travel) ||
                (a.entry !== undefined && (!count(a.entry) || a.entry > 3)) ||
                !Array.isArray(a.trail) ||
                a.trail.length > Math.min(5, a.travel) ||
                a.trail.some((p, j) => {
                    const q = a.trail[j + 1] ?? w;
                    return (!p ||
                        !validPosition(p, 5) ||
                        Math.abs(p.x - q.x) + Math.abs(p.z - q.z) !== 1);
                }))
                throw Error("Invalid cart trail");
        }
        if (w.post !== undefined &&
            (!s.sites.some((h) => h.id === w.post && workplace(h)) ||
                s.workers.some((other) => other !== w && w.post === other.post)))
            throw Error("Invalid workplace");
        if (!priorities.includes(w.priority))
            throw Error("Unknown priority");
    }
    let nextJobs = 0, halls = 0;
    const ids = new Set(), plots = new Set();
    for (const h of s.sites) {
        const cell = key(h.x, h.z);
        if (!count(h.id) ||
            !h.id ||
            h.id >= s.next ||
            ids.has(h.id) ||
            plots.has(cell) ||
            !Object.hasOwn(labels, h.kind) ||
            (h.kind === "mill" && h.id !== 1) ||
            (h.kind === "hall" && ++halls > 1) ||
            (h.lodge !== undefined &&
                (h.lodge !== true ||
                    h.kind !== "home" ||
                    !bankAt(h) ||
                    !expanded(s, bankAt(h)) ||
                    lodgeAt(s, bankAt(h)) !== h)) ||
            !same(snap(h, h.kind, h.vertical), h) ||
            !onLand(s, h) ||
            typeof h.vertical !== "boolean" ||
            typeof h.open !== "boolean" ||
            typeof h.repair !== "boolean" ||
            (h.belfry !== undefined && (h.kind !== "gate" || h.belfry !== true)) ||
            !validCrop(h) ||
            !count(h.paint) ||
            h.paint > 3 ||
            (h.facing !== undefined && (!count(h.facing) || h.facing > 3)) ||
            !count(h.work) ||
            h.work > duration)
            throw Error("Invalid site");
        if (h.cart !== undefined &&
            (h.cart !== true || h.kind !== "farm" || !complete(h)))
            throw Error("Invalid farm cart");
        if (h.closing !== undefined &&
            (h.closing !== true ||
                h.kind !== "gate" ||
                !complete(h) ||
                !h.hp ||
                !h.open ||
                (!gateCrew(s, h).length && !hostileCrossing(s, h))))
            throw Error("Invalid closing gate");
        if (h.swing !== undefined &&
            (h.kind !== "gate" || !h.hp || !count(h.swing) || h.swing > swingTicks))
            throw Error("Invalid gate swing");
        if (h.growth !== undefined &&
            (h.growth !== true || h.kind !== "hall" || !complete(h)))
            throw Error("Invalid growth policy");
        ids.add(h.id);
        plots.add(cell);
        if (h.schedule !== undefined &&
            ((h.schedule !== "Next" && h.schedule !== "Hold") ||
                !projectDue(h) ||
                (!h.request && claimed(s, h)) ||
                (h.schedule === "Next" && ++nextJobs > 1)))
            throw Error("Invalid work order");
        if (h.request !== undefined &&
            (!["Repair", "Stone"].includes(h.request) ||
                !edge(h) ||
                !complete(h) ||
                h.repair ||
                h.fittingGate ||
                (h.request === "Repair" ? h.hp === strength(h) : h.masonry)))
            throw Error("Invalid wall request");
        if (h.bakery !== undefined &&
            (h.kind !== "market" ||
                !["ordered", "building", "ready"].includes(h.bakery) ||
                (h.bakery === "building"
                    ? complete(h) || !h.repair
                    : !complete(h) || h.repair)))
            throw Error("Invalid bakehouse");
        h.ready ??= s.tick;
        h.output ??= 0;
        h.stock ??= 0;
        if (h.charter !== undefined &&
            (h.kind !== "market" ||
                (!complete(h) && h.bakery !== "building") ||
                !count(h.charter) ||
                h.charter * 4 > h.output))
            throw Error("Invalid charter");
        if (h.banner !== undefined &&
            (h.charter === undefined || !banners.includes(h.banner)))
            throw Error("Invalid banner");
        if (h.premium !== undefined &&
            (h.premium !== true || !h.charter || h.receipt === undefined))
            throw Error("Invalid premium");
        if (h.eastmere !== undefined &&
            (h.eastmere !== true ||
                h.receipt === undefined ||
                bankAt(h)?.trade !== "market" ||
                h.output < receiptPrice(h)))
            throw Error("Invalid Eastmere receipt");
        if (!count(h.ready) || !count(h.output))
            throw Error("Invalid production");
        if (h.receipt !== undefined &&
            (h.kind !== "market" ||
                !count(h.receipt) ||
                h.receipt > 3 ||
                h.ready > s.tick + marketRest ||
                s.tick + marketRest - h.ready >= stowTicks))
            throw Error("Invalid market receipt");
        if ((h.masonry !== undefined && typeof h.masonry !== "boolean") ||
            ((h.masonry || h.upgrade) && !edge(h)) ||
            !Number.isInteger(h.hp) ||
            h.hp < 0 ||
            h.hp > strength(h))
            throw Error("Invalid structure");
        if (h.bracing !== undefined &&
            (h.bracing !== true ||
                !s.frost ||
                !h.masonry ||
                h.hp >= 2 ||
                !h.repair ||
                complete(h) ||
                h.upgrade ||
                h.fittingGate))
            throw Error("Invalid timber brace");
        if (h.upgrade &&
            (!["reserved", "carried", "fitting"].includes(h.upgrade) ||
                (h.masonry && (!s.frost || h.hp >= strength(h))) ||
                complete(h) ||
                !h.repair ||
                Number(h.upgrade === "carried") !==
                    s.workers.filter((w) => w.job === h.id && w.stone).length ||
                (h.upgrade === "fitting" &&
                    !s.workers.some((w) => w.job === h.id && w.phase === "Building"))))
            throw Error("Invalid masonry job");
    }
    for (const h of s.sites) {
        if (!Number.isSafeInteger(h.stock) ||
            h.stock < reserved(s, h) ||
            (h.kind === "wood" && h.stock > 4))
            throw Error("Invalid stock");
    }
    for (const w of s.workers) {
        const job = s.sites.find((h) => h.id === w.job);
        if ((w.phase === "Building" && (!job || complete(job))) ||
            typeof w.bread !== "boolean" ||
            (w.phase === "Baking" &&
                (w.bread ||
                    w.cargo !== 2 ||
                    job?.bakery !== "ready" ||
                    w.time >= bakeTicks)) ||
            (w.phase === "Returning bread" && !w.bread) ||
            (w.bread &&
                (w.cargo !== 2 ||
                    w.timber ||
                    w.payment ||
                    w.stone ||
                    (w.job
                        ? job?.bakery !== "ready" ||
                            ![
                                "Trading",
                                "Crossing river",
                                "At the tollhouse",
                                "Waiting for scales",
                            ].includes(w.phase)
                        : !["Returning bread", "Returning"].includes(w.phase)))))
            throw Error("Invalid bread delivery");
        // Old saves can contain the unused end of an approach to another
        // bay. Only discard a continuous route from a stopped cart to a
        // different hoist. The checks below still validate the whole transfer.
        if (unloading(w) && w.path.length) {
            const here = position(w), goal = w.path.at(-1);
            if (bays.some((b) => same(b, goal)) &&
                !same(here, goal) &&
                w.path.every((p, i) => {
                    const prev = i ? w.path[i - 1] : here;
                    return Math.abs(p.x - prev.x) + Math.abs(p.z - prev.z) === 1;
                }))
                w.path = [];
        }
        if (![0, 2, 3, cartLoad].includes(w.cargo) ||
            (w.cargo === cartLoad &&
                !w.cart &&
                !s.frost?.runs.some((r) => r.worker === w.id && r.pony)) ||
            (unloading(w) &&
                (w.time >= unloadTicks ||
                    w.path.length ||
                    !bays.some((b) => same(b, position(w))) ||
                    s.workers.some((other) => other !== w &&
                        unloading(other) &&
                        same(position(w), position(other))))) ||
            (w.phase === "Fetching cart" && (!job?.cart || w.cart || w.cargo)) ||
            (w.phase === "Returning cart" && (!w.cart || w.cargo)) ||
            (w.cart &&
                (w.timber ||
                    w.stone ||
                    w.payment ||
                    w.bread ||
                    (w.job
                        ? !job?.cart ||
                            !["To the croft", "Harvesting", "Hauling grain"].includes(w.phase) ||
                            w.cargo !== (w.phase === "Hauling grain" ? cartLoad : 0)
                        : ![
                            "Returning",
                            "Returning cart",
                            "Returning grain",
                            "Winter convoy",
                            "Returning from the pass",
                        ].includes(w.phase) || ![0, cartLoad].includes(w.cargo)))))
            throw Error("Invalid cart trip");
        const stoneTrip = w.phase === "Hauling stone"
            ? job?.kind === "quarry"
            : ["Carrying stone", "Delivering", "Restocking stone"].includes(w.phase)
                ? job?.upgrade === "carried"
                : !w.job &&
                    ["Returning", "Returning stone", "Bringing slate"].includes(w.phase);
        if (![0, 1].includes(w.stone) ||
            (w.stone && (!stoneTrip || w.timber || w.payment || w.cargo)) ||
            (!w.stone &&
                [
                    "Hauling stone",
                    "Carrying stone",
                    "Restocking stone",
                    "Returning stone",
                    "Bringing slate",
                ].includes(w.phase)))
            throw Error("Invalid stone trip");
        if (![0, 1].includes(w.timber) ||
            (w.source &&
                !s.sites.some((h) => h.id === w.source && h.kind === "wood" && complete(h))) ||
            !!w.source !== ["To the stack", "Loading timber"].includes(w.phase))
            throw Error("Invalid timber trip");
    }
    if (s.riverRoad?.work === roadWork) {
        for (let x = banks[0].x; x <= banks[1].x; x++)
            if (trackAt(s, x, riverRoadZ) !== paved)
                throw Error("Invalid north road surface");
    }
    const roofs = s.frost?.roofs;
    if (roofs !== undefined &&
        (!Array.isArray(roofs) ||
            !roofs.length ||
            roofs.length > 2 ||
            roofs.some((r, i) => !r ||
                !s.crossings?.some((c) => c.x === r.span && c.work === spanLength) ||
                roofs.slice(0, i).some((b) => b.span === r.span) ||
                !count(r.work) ||
                r.work > spanLength ||
                (r.work === spanLength && r.builder !== undefined) ||
                (r.work > 0 && r.work < spanLength && !r.builder) ||
                (r.builder !== undefined && (!count(r.builder) || !r.builder)) ||
                "x" in r ||
                "center" in r ||
                "from" in r)))
        throw Error("Invalid bridge roof");
    const works = [
        ...(s.crossings ?? []),
        ...(s.clearings ?? []),
        ...(roofs ?? []),
    ];
    if (s.riverRoad)
        works.push(s.riverRoad);
    for (const c of works) {
        const job = taskOf(c);
        if ("x" in c && c.work === spanLength) {
            for (let z = -10; z >= -44; z--)
                if (trackAt(s, c.x, z) !== paved)
                    throw Error("Invalid bridge deck");
        }
        if (c.builder !== undefined) {
            const w = s.workers[c.builder - 1];
            if (!w ||
                w.job !== 1 ||
                works.some((other) => other !== c && other.builder === c.builder) ||
                !("center" in c
                    ? ["To the woodland", job]
                    : [
                        "To the mill",
                        "Gathering timber",
                        "Carrying timber",
                        "Delivering",
                        job,
                    ]).includes(w.phase) ||
                (c.work > 0 && w.phase !== job) ||
                (w.phase === job && w.time !== c.work) ||
                w.timber !==
                    Number(["Carrying timber", "Delivering"].includes(w.phase)) ||
                w.cargo ||
                w.stone ||
                w.payment ||
                w.cart ||
                ([job, "Delivering"].includes(w.phase) &&
                    (!same(w, workPoint(c)) || w.path.length)))
                throw Error("Invalid bridge crew");
        }
    }
    for (const w of s.workers)
        if ((w.phase === "Roofing bridge" ||
            w.phase === "Building bridge" ||
            w.phase === "Laying road" ||
            w.phase === "Clearing land" ||
            w.phase === "To the woodland" ||
            w.job === 1) &&
            !works.some((c) => c.builder === w.id))
            throw Error("Missing bridge project");
    let migrate = false;
    for (const w of s.workers) {
        if (w.home === undefined) {
            w.home = 0;
            migrate = true;
        }
        if (!Number.isSafeInteger(w.home) ||
            w.home < 0 ||
            (w.home &&
                (w.id === 1 ||
                    !s.sites.some((h) => h.id === w.home && h.kind === "home" && complete(h)) ||
                    s.workers.filter((a) => a.home === w.home).length > 2)))
            throw Error("Invalid residence");
        if ((w.phase === "At the plaza" || w.phase === "To the plaza") !==
            (w.visit !== undefined) ||
            (w.visit !== undefined &&
                (!w.visit ||
                    !s.plazas.some((p) => Math.abs(w.visit.x - p.x) === 1 &&
                        Math.abs(w.visit.z - p.z) === 1) ||
                    !Number.isInteger(w.visit.x) ||
                    !Number.isInteger(w.visit.z) ||
                    w.job ||
                    w.cargo ||
                    w.payment ||
                    w.timber ||
                    w.stone ||
                    (w.phase === "At the plaza" && !same(position(w), w.visit)) ||
                    ((w.x % 5 || w.z % 5) && !w.path.length) ||
                    s.workers.some((a) => a !== w && a.visit && same(a.visit, w.visit)))))
            throw Error("Invalid plaza visit");
        if (heading(w) &&
            (w.job ||
                w.timber ||
                w.cargo ||
                w.payment ||
                w.stone ||
                !residence(s, w) ||
                (w.phase === "At home" && !same(doorstep(s, w), position(w))) ||
                ((w.x % 5 || w.z % 5) && !w.path.length)))
            throw Error("Invalid home trip");
    }
    if (migrate)
        house(s);
    checkSiege(s);
    checkWinter(s);
    const stubble = s.frost?.stubble;
    if (stubble !== undefined) {
        if (!Array.isArray(stubble) ||
            s.frost?.summer !== "peace" ||
            !stubble.length)
            throw Error("Invalid summer fields");
        const seen = new Set();
        for (const lot of stubble) {
            if (!lot ||
                !Number.isSafeInteger(lot.x) ||
                !Number.isSafeInteger(lot.z) ||
                !Number.isSafeInteger(lot.cuts) ||
                lot.cuts < 1)
                throw Error("Invalid summer harvest");
            const h = snap(lot, "farm");
            const k = key(lot.x, lot.z);
            if (seen.has(k) ||
                !same(h, lot) ||
                !onLand(s, h) ||
                summerCrops(s, lot) < 0)
                throw Error("Invalid summer field");
            seen.add(k);
        }
    }
    const cuts = s.frost?.seams;
    if (cuts !== undefined) {
        if (!Array.isArray(cuts) || s.frost?.summer === "rebuild" || !cuts.length)
            throw Error("Invalid quarry seams");
        const seen = new Set();
        for (const lot of cuts) {
            if (!lot ||
                !Number.isSafeInteger(lot.x) ||
                !Number.isSafeInteger(lot.z) ||
                !Number.isSafeInteger(lot.cuts) ||
                lot.cuts < 1 ||
                lot.cuts > seasonalYield(lot))
                throw Error("Invalid stone yield");
            const h = snap(lot, "quarry");
            const k = key(lot.x, lot.z);
            if (seen.has(k) ||
                !same(h, lot) ||
                !onLand(s, h) ||
                same(lot, hinterland.wood))
                throw Error("Invalid quarry lot");
            seen.add(k);
        }
        for (const w of s.workers)
            if (w.phase === "To the quarry" || w.phase === "Cutting stone") {
                const q = s.sites.find((h) => h.id === w.job);
                if (!q || q.kind !== "quarry" || !cutsLeft(s, q))
                    throw Error("No quarry cut left");
            }
    }
    return s;
}
export class LocalTransport {
    queue = [];
    get pending() {
        return this.queue[0];
    }
    // Local input timestamps refer to the next unsimulated tick. Spread bursts
    // over consecutive ticks so each accepted command can replay independently.
    send(c) {
        if (this.pending && c.tick !== this.pending.tick)
            throw Error("Out of sequence");
        this.queue.push(structuredClone({ ...c, tick: c.tick + this.queue.length }));
    }
    advance(s) {
        const error = step(s, this.pending);
        if (this.pending)
            this.queue.shift();
        return error;
    }
}
