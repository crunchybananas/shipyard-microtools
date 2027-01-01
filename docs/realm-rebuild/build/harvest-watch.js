import { summerCrops } from "./frost.js";
import { ovenFor } from "./bread.js";
import { bankAt } from "./crossings.js";
import { cartLoad, northernBonus, complete, edge, grains, harvestOpen, hz, reachable, unloading, } from "./sim.js";
export function harvestWait(s, h) {
    if (!complete(h))
        return "Waiting for construction";
    if (!reachable(s, h))
        return "Open a route to the mill";
    const assigned = s.workers.find((w) => w.job === h.id);
    if (assigned)
        return (assigned.name + " · " + (assigned.blocked ? "No route" : assigned.phase));
    if (!summerCrops(s, h))
        return "Summer crop cut · Start harvest to grow more";
    if (!harvestOpen(s) && !ovenFor(s, h))
        return "Harvest paused at mill";
    if (h.ready > s.tick)
        return "Ripe in " + Math.ceil((h.ready - s.tick) / hz) + " s";
    return "Waiting for a harvester";
}
export class Harvest {
    worker;
    farm;
    load;
    bonus = 0;
    local = false;
    initial;
    crop;
    crossings = [];
    trail = [];
    previous;
    entry;
    constructor(h, w) {
        this.local = !!w.oven;
        this.worker = w.id;
        this.farm = h.id;
        this.load = w.cart ? cartLoad : 3;
        this.initial = h.output;
        this.crop = grains[h.crop ?? 0];
        this.previous = { x: w.x, z: w.z };
        this.trail.push({ x: w.x / 5, z: w.z / 5 });
    }
    get head() {
        return { x: this.previous.x / 5, z: this.previous.z / 5 };
    }
    // Observe live grid steps. A driver who reaches an arch and turns back
    // has not crossed it. Ignore the outward journey and predicted routes.
    observe(s) {
        const w = s.workers.find((w) => w.id === this.worker);
        if (!w || w.job !== this.farm || w.phase !== "Hauling grain")
            return;
        this.local = !!w.oven;
        if (this.previous.x === w.x && this.previous.z === w.z)
            return;
        for (const h of s.sites) {
            if (!edge(h))
                continue;
            const axis = h.vertical ? "x" : "z", across = h.vertical ? "z" : "x";
            const a = this.previous[axis] - h[axis] * 5, b = w[axis] - h[axis] * 5;
            if (this.entry?.id === h.id && b !== 0) {
                if (this.entry.from * b < 0)
                    this.crossings.push(h.id);
                this.entry = undefined;
            }
            if (b === 0 && a !== 0 && Math.abs(w[across] - h[across] * 5) <= 5)
                this.entry = { id: h.id, from: a };
        }
        this.previous = { x: w.x, z: w.z };
        if (w.x % 5 === 0 && w.z % 5 === 0) {
            this.trail.push(this.head);
            if (this.trail.length > 320)
                this.trail.shift();
        }
    }
    outcome(s) {
        const h = s.sites.find((h) => h.id === this.farm);
        if (!h)
            return "lost";
        const amount = h.output - this.initial;
        if (amount === this.load ||
            (bankAt(h)?.trade === "farm" && amount === this.load + 3)) {
            this.bonus = amount - this.load;
            return "delivered";
        }
        this.bonus = northernBonus(s, h);
        const w = s.workers.find((w) => w.id === this.worker);
        return w?.job === this.farm &&
            !w.blocked &&
            (w.phase === "Harvesting" || w.phase === "Hauling grain")
            ? "moving"
            : "lost";
    }
    caption(w, done) {
        const route = this.crossings
            .slice(-3)
            .map((id) => "#" + id)
            .join(" → ");
        const phase = w.phase === "Harvesting"
            ? "Harvesting " + this.crop.toLowerCase()
            : this.local
                ? w.time
                    ? "Baking for the village"
                    : "Basket to oven"
                : unloading(w)
                    ? "Unloading"
                    : this.load === cartLoad
                        ? "Handcart to mill"
                        : "Basket to mill";
        return {
            title: w.name +
                " · " +
                (done
                    ? "+" +
                        (this.load + this.bonus) +
                        (this.local ? " grain for neighbors" : " grain at mill")
                    : phase),
            detail: (this.bonus
                ? this.load + " grain + " + this.bonus + " Alderbank"
                : done
                    ? "Delivered"
                    : this.load + " grain") +
                " · Croft #" +
                this.farm +
                (route ? " → " + route : "") +
                (done ? (this.local ? " → Village oven" : " → Mill") : ""),
        };
    }
}
export function harvest(s, h) {
    const w = s.workers.find((w) => w.job === h.id &&
        !w.blocked &&
        (w.phase === "Harvesting" || w.phase === "Hauling grain"));
    if (w && h.kind === "farm")
        return new Harvest(h, w);
}
