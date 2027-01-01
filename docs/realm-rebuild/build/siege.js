import { newTide, fare, crossing, validTide } from "./tide.js";
import { noon, kitchenOrder, postingCost, feedWatch, shotDelay, validKitchen, } from "./provisions.js";
import { cartOrder, releaseDriver, sendCart, checkConvoy, } from "./convoy.js";
import { initial, settleGates, site, mill, edge, complete, available, reachable, phase, onMap, approach, same, } from "./sim.js";
import { spawn, march, validateFoe } from "./assault.js";
export { noon };
export const night = noon + 345 * 20;
export const waves = [
    {
        name: "Toll bridge",
        at: noon + 70 * 20,
        entries: [{ x: -16, z: -34 }],
        count: 3,
        hp: 5,
        interval: 52,
    },
    {
        name: "South fields",
        at: noon + 177 * 20,
        entries: [{ x: -6, z: 22 }],
        count: 5,
        hp: 6,
        interval: 42,
    },
    {
        name: "Three fronts",
        at: noon + 286 * 20,
        entries: [
            { x: -16, z: -34 },
            { x: 22, z: 0 },
            { x: -6, z: 22 },
        ],
        count: 9,
        hp: 7,
        interval: 39,
    },
];
const raids = waves.flatMap((w, i) => Array.from({ length: w.count }, (_, n) => ({
    wave: i + 1,
    at: w.at + n * w.interval,
    entry: w.entries[n % w.entries.length],
    hp: w.hp,
})));
// An empty lane between spawns is still part of the current assault.
export function waveAt(s) {
    const d = s.siege;
    const wave = waves[d.wave - 1];
    return wave &&
        (d.foes.length || s.tick < wave.at + (wave.count - 1) * wave.interval)
        ? d.wave - 1
        : d.wave;
}
export function nextBridgeRaid(s) {
    return raids.find((r) => r.at > s.tick && r.entry.z < -10)?.at;
}
export function foundingVale(levy = "grain", seed = 935, convoy = false) {
    const s = initial(seed);
    // The abandoned toll stockade is open on the village side. The north
    // return prevents a one-step walk around the end of the west curtain.
    for (const [x, z, v] of [
        [-9, 0, 1],
        [-9, -6, 1],
        [-6, -9, 0],
        [0, -9, 0],
    ]) {
        const gate = s.next === 3;
        s.sites.push(site(s.next++, {
            x,
            z,
            vertical: !!v,
            kind: gate ? "gate" : "wall",
            ...(gate ? { belfry: true } : {}),
        }));
    }
    s.tick = noon;
    s.grain = levy === "grain" ? 16 : 8;
    s.stone = levy === "stone" ? 3 : 0;
    s.siege = {
        version: 1,
        kitchen: { plan: 2, served: 2, spent: 0, shortages: 0, bought: 0 },
        ...(convoy ? { convoy: { driver: 0, lost: 0 } } : {}),
        levy,
        wave: 0,
        millHP: 4,
        relief: 0,
        result: null,
        shots: [],
        guards: [],
        foes: [],
        volley: 0,
        repelled: 0,
        strikes: 0,
        breaches: 0,
        leaks: 0,
    };
    return s;
}
export function highWater(levy = "grain", seed = 935) {
    const s = foundingVale(levy, seed);
    s.siege.tide = newTide();
    for (const h of s.sites)
        if (h.z === -9) {
            h.kind = "gate";
            h.open = true;
        }
    return s;
}
export function raidReport(d) {
    const last = d.incursions;
    if (!last?.length)
        return "";
    const tally = [0, 0, 0];
    for (const id of last) {
        const p = raids[id - 1].entry;
        tally[p.z < -10 ? 0 : p.z > 10 ? 1 : 2]++;
    }
    return ("Mill hits by approach · " +
        tally
            .map((n, i) => (n ? ["Bridge", "South", "East"][i] + " " + n : ""))
            .filter(Boolean)
            .join(" · "));
}
export function leaveWatch(s) {
    releaseDriver(s);
    for (const w of s.workers)
        if (w.phase === "On watch" || w.phase === "To the watch")
            phase(w, "Returning");
    delete s.siege;
    settleGates(s);
}
export const range = (post) => !post.hp
    ? 0
    : post.id === 1 || post.open
        ? 5
        : post.masonry
            ? 11
            : post.kind === "gate"
                ? 9
                : 7;
const dist = (p, f) => (p.x * 5 - f.x) ** 2 + (p.z * 5 - f.z) ** 2;
function fire(s, d, from, f, n = 1) {
    f.hp -= n;
    d.shots.push({
        from,
        to: { x: f.x / 5, z: f.z / 5 },
        tick: s.tick,
        kill: f.hp <= 0,
    });
    if (f.hp <= 0) {
        d.repelled++;
        d.foes.splice(d.foes.indexOf(f), 1);
    }
}
export function actSiege(s, c) {
    const d = s.siege;
    if (!d || d.result)
        return "No active watch";
    if (c.type === "ferry") {
        const t = d.tide;
        if (!t || t.launched)
            return "No ferry waiting";
        if (s.tick + crossing > night)
            return "Too late to cross before dusk";
        if (s.coins < fare)
            return "Earn 18 crowns to bring the ferry home";
        t.launched = s.tick;
        s.coins -= fare;
        return "";
    }
    if (c.type === "rations" || c.type === "buyGrain")
        return kitchenOrder(s, d, c);
    if (c.type === "convoy")
        return cartOrder(s, d, c);
    if (c.type === "mendMill") {
        if (d.millHP === 4)
            return "Mill at full strength";
        if (d.relief < 18)
            return d.convoy
                ? "Finish the deliveries first"
                : "Fill the winter stores first";
        if (d.convoy?.driver)
            return "Wait for the last cart to return";
        if (waveAt(s) !== d.wave)
            return "Mend the mill between raids";
        if (s.grain < 6)
            return "Mending the mill takes 6 spare grain";
        s.grain -= 6;
        d.millHP++;
        return "";
    }
    if (c.type === "relief") {
        if (d.relief === 18)
            return "Winter stores are full";
        if (s.grain < 6)
            return "Harvest 6 grain at the mill";
        if (d.convoy)
            return sendCart(s, d);
        s.grain -= 6;
        d.relief += 6;
        d.millHP = Math.min(4, d.millHP + 1);
        return "";
    }
    if (c.type === "volley") {
        if (s.tick < d.volley)
            return "Archers reloading";
        if (s.coins < 3)
            return "Trade at a market for 3 crowns";
        const targets = d.foes.filter((f) => dist(mill, f) <= (14 * 5) ** 2);
        if (!targets.length)
            return "Wait until raiders are within 14 m";
        s.coins -= 3;
        d.volley = s.tick + 200;
        for (const f of targets)
            fire(s, d, mill, f, 3);
        return "";
    }
    const post = s.sites.find((h) => h.id === c.id);
    if (!post || (post.id !== 1 && !edge(post)))
        return "Choose the mill or a wall";
    const guard = d.guards.find((g) => g.site === post.id);
    if (guard) {
        const w = s.workers[guard.worker - 1];
        if (w.phase === "On watch" || w.phase === "To the watch")
            phase(w, "Returning");
        d.guards.splice(d.guards.indexOf(guard), 1);
        return "";
    }
    if (!complete(post) || !post.hp || !reachable(s, post))
        return "Finish and connect this section first";
    const cost = postingCost(d);
    if (s.grain < cost)
        return "Each watch needs " + cost + " grain";
    const crew = s.workers.filter((w) => !d.guards.some((g) => g.worker === w.id) &&
        !w.blocked &&
        w.id !== d.convoy?.driver);
    if (!crew.length || s.workers.length - d.guards.length < 2)
        return "Leave one worker for the town";
    const rank = (w) => (available(w) ? 0 : 1000000) +
        Math.abs(post.x * 5 - w.x) +
        Math.abs(post.z * 5 - w.z);
    crew.sort((a, b) => rank(a) - rank(b) || a.id - b.id);
    s.grain -= cost;
    d.guards.push({ site: post.id, worker: crew[0].id, ready: 0 });
    return "";
}
export function advanceSiege(s, d) {
    const tick = s.tick;
    d.shots = d.shots.filter((a) => tick - a.tick < 20);
    for (const [i, r] of raids.entries())
        if (r.at === tick) {
            if (d.wave !== r.wave)
                d.incursions = [];
            d.wave = r.wave;
            d.foes.push(spawn(i + 1, r.entry, r.hp));
        }
    feedWatch(s, d);
    // A defender finishes the current delivery and must walk to the post.
    // Site IDs anchor the watch even when its wall is repaired or upgraded.
    for (const guard of d.guards) {
        const w = s.workers[guard.worker - 1];
        if (!d.foes.length || w.phase !== "On watch" || tick < guard.ready)
            continue;
        const post = s.sites.find((a) => a.id === guard.site);
        if (!post.hp)
            continue;
        const at = { x: w.x / 5, z: w.z / 5 };
        let target, best = Infinity;
        for (const f of d.foes) {
            if (dist(at, f) > (range(post) * 5) ** 2)
                continue;
            const score = dist(mill, f);
            if (score < best) {
                best = score;
                target = f;
            }
        }
        if (target) {
            guard.ready = tick + shotDelay(d.kitchen?.served ?? 2, post.masonry);
            fire(s, d, at, target);
        }
    }
    for (const f of [...d.foes]) {
        const action = march(s, f);
        if (action === "mill") {
            d.foes.splice(d.foes.indexOf(f), 1);
            d.millHP = Math.max(0, d.millHP - 1);
            d.leaks++;
            d.incursions?.push(f.id);
            s.grain = Math.max(0, s.grain - 3);
        }
        else if (action === "strike" || action === "breach") {
            d.strikes++;
            if (action === "breach")
                d.breaches++;
        }
    }
}
export const sheltered = (s) => s.workers.filter((w) => w.home || w.id === 1).length;
export function siegeOutcome(s, d) {
    if (!d.millHP)
        return "lost";
    const safe = d.foes.length === 0 && s.tick >= raids.at(-1).at;
    if (safe &&
        d.relief === 18 &&
        (d.tide ? d.tide.passengers.length === 2 && sheltered(s) >= 9 : sheltered(s) >= 7))
        return "won";
    return s.tick >= night ? "lost" : null;
}
export function checkSiege(s) {
    const d = s.siege;
    checkConvoy(s);
    const posted = (w) => w.phase === "On watch" || w.phase === "To the watch";
    const fail = () => {
        throw Error("Invalid watch");
    };
    if (d === undefined) {
        if (s.workers.some(posted))
            fail();
        return;
    }
    const count = (v, max) => Number.isSafeInteger(v) && v >= 0 && v <= max;
    const fired = raids.filter((r) => r.at <= s.tick);
    if (!d ||
        d.version !== 1 ||
        !validKitchen(s, d) ||
        !validTide(s) ||
        (d.incursions !== undefined &&
            (!Array.isArray(d.incursions) ||
                d.incursions.length > d.leaks ||
                new Set(d.incursions).size !== d.incursions.length ||
                d.incursions.some((id) => !count(id, fired.length) || !id || raids[id - 1].wave !== d.wave))) ||
        !["grain", "stone"].includes(d.levy) ||
        s.tick < noon ||
        s.tick > night ||
        d.wave !== (fired.at(-1)?.wave ?? 0) ||
        !count(d.millHP, 4) ||
        ![0, 6, 12, 18].includes(d.relief) ||
        !count(d.strikes, s.tick) ||
        !count(d.breaches, d.strikes) ||
        !count(d.volley, s.tick + 200) ||
        !count(d.leaks, fired.length) ||
        !count(d.repelled, fired.length) ||
        !Array.isArray(d.foes) ||
        d.foes.length + d.repelled + d.leaks !== fired.length ||
        !Array.isArray(d.guards) ||
        d.guards.length >= s.workers.length ||
        !Array.isArray(d.shots) ||
        d.shots.length > 64)
        fail();
    let id = 0;
    for (const f of d.foes) {
        if (!f ||
            !validateFoe(s, f) ||
            f.id <= id ||
            f.id > fired.length ||
            f.hp > fired[f.id - 1].hp)
            fail();
        id = f.id;
    }
    for (const g of d.guards) {
        if (!g ||
            !count(g.worker, s.workers.length) ||
            !g.worker ||
            !count(g.ready, s.tick + shotDelay(d.kitchen ? 0 : 2)))
            fail();
        const h = s.sites.find((a) => a.id === g.site);
        if (!h ||
            !(h.id === 1 || (edge(h) && (h.repair || complete(h)))) ||
            d.guards.some((other) => other !== g && (other.worker === g.worker || other.site === g.site)))
            fail();
    }
    for (const w of s.workers.filter(posted)) {
        const post = s.sites.find((h) => h.id === d.guards.find((g) => g.worker === w.id)?.site);
        if (!post ||
            w.job ||
            w.cargo ||
            w.timber ||
            w.payment ||
            w.cart ||
            w.stone ||
            (w.phase === "On watch" &&
                (w.path.length ||
                    !(post.id === 1 ? [mill] : approach(post)).some((p) => same(p, { x: w.x / 5, z: w.z / 5 })))))
            fail();
    }
    for (const a of d.shots)
        if (!a ||
            !count(a.tick, s.tick) ||
            s.tick - a.tick >= 20 ||
            typeof a.kill !== "boolean" ||
            ![a.from, a.to].every((p) => p && onMap({ x: 5 * p.x, z: 5 * p.z }, 5)))
            fail();
    if (d.result !== siegeOutcome(s, d))
        fail();
}
