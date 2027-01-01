// A bakehouse can sell at the market or feed its own village. The farmer
// carries one basket to the oven instead of fetching a cart from Oakmoot.
// Existing jobs finish under their original contract after a policy change.
import { approach, bakeTicks, claimed, complete, northernBonus, ovenCost, phase, reachable, walk, } from "./sim.js";
import { district, provisionArrived, villageCapacity, villageDoor, winterDue, } from "./frost.js";
export function setOven(s, c) {
    if (!s.frost || typeof c.local !== "boolean")
        return "Choose a village oven";
    const h = s.sites.find((h) => h.id === c.id);
    if (!h || h.kind !== "market" || !district(h))
        return "Choose a river market";
    if (!c.local) {
        if (!h.villageOven)
            return "Already selling bread";
        delete h.villageOven;
        return "";
    }
    if (s.sites.some((a) => a.villageOven && district(a) === district(h)))
        return "One village oven per settlement";
    if (!h.bakery) {
        if (!complete(h))
            return "Finish the market first";
        if (s.coins < ovenCost)
            return "Need " + ovenCost + " crowns for a bakehouse";
        s.coins -= ovenCost;
        h.bakery = "ordered";
    }
    h.villageOven = true;
    return "";
}
export function townOven(s, to) {
    const local = s.sites.filter((h) => h.kind === "market" && district(h) === to);
    return (local.find((h) => h.villageOven) ??
        local.find((h) => h.bakery === "ready" && reachable(s, h)) ??
        local.find((h) => h.bakery) ??
        local.find((h) => complete(h) && reachable(s, h)) ??
        local[0]);
}
// Reserve the maximum yield, including the river bonus. This also keeps
// incoming porters from filling the same shelf while a batch is in progress.
export const batchSize = (to) => (to === 1 ? 6 : 3);
export function bakerIn(s, to) {
    if (!to)
        return;
    return s.workers.find((w) => w.oven && s.sites.some((h) => h.id === w.oven && district(h) === to));
}
export function breadDue(s, to) {
    return bakerIn(s, to) ? batchSize(to) : 0;
}
export function ovenFor(s, h) {
    if (!s.frost || h.kind !== "farm")
        return;
    const to = district(h);
    if (!to)
        return;
    const oven = s.sites.find((h) => h.villageOven && district(h) === to);
    if (!oven || oven.bakery !== "ready" || claimed(s, oven) || breadDue(s, to))
        return;
    if (s.frost.homes[to].store + winterDue(s, to) + batchSize(to) >
        villageCapacity(s, to))
        return;
    if (!reachable(s, oven) || !villageDoor(s, to))
        return;
    return oven;
}
export function divertToMill(w) {
    delete w.oven;
    if (w.phase === "Hauling grain")
        w.time = 0;
    // Never erase a fractional step. walk() will replan at the next cell.
    w.revision = -1;
}
export function deliverBasket(s, w, farm) {
    const oven = s.sites.find((h) => h.id === w.oven);
    const to = district(farm);
    if (!oven ||
        (!(w.x % 5 || w.z % 5) && (!reachable(s, oven) || !villageDoor(s, to)))) {
        divertToMill(w);
        return;
    }
    if (!walk(s, w, approach(oven)))
        return;
    if (++w.time < bakeTicks)
        return;
    const home = s.frost.homes[to];
    const harvest = w.cargo + northernBonus(s, farm);
    provisionArrived(s, to, "oven", harvest);
    home.baked = (home.baked ?? 0) + harvest;
    farm.output += harvest;
    w.cargo = 0;
    phase(w, "Idle");
}
export function validateOvens(s) {
    const chosen = new Set();
    for (const h of s.sites) {
        if (h.villageOven === undefined)
            continue;
        const to = district(h);
        if (!s.frost ||
            !to ||
            !h.bakery ||
            h.villageOven !== true ||
            chosen.has(to))
            throw Error("Invalid village oven");
        chosen.add(to);
    }
    const baking = new Set();
    for (const w of s.workers) {
        if (w.oven === undefined)
            continue;
        const oven = s.sites.find((h) => h.id === w.oven);
        const farm = s.sites.find((h) => h.id === w.job);
        const to = oven && district(oven);
        if (!s.frost ||
            !oven ||
            oven.bakery !== "ready" ||
            !to ||
            !farm ||
            farm.kind !== "farm" ||
            !complete(farm) ||
            district(farm) !== to ||
            !["To the croft", "Harvesting", "Hauling grain"].includes(w.phase) ||
            w.cart ||
            w.timber ||
            w.stone ||
            w.payment ||
            w.bread ||
            w.source ||
            w.cargo !== (w.phase === "Hauling grain" ? 3 : 0) ||
            (w.phase === "Hauling grain" &&
                w.time > 0 &&
                (w.time >= bakeTicks ||
                    !approach(oven).some((p) => p.x * 5 === w.x && p.z * 5 === w.z))) ||
            baking.has(to))
            throw Error("Invalid local delivery");
        baking.add(to);
    }
}
