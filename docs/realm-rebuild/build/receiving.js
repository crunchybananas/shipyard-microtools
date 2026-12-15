import { bays, unloading, unloadTicks } from "./sim.js";
export class Receiving {
    world;
    last = -1;
    pending = new Map();
    credits = new Map();
    // Watch each tick, including those between frames at 6×. Trade or an
    // arrival can spend grain in the very same tick as a delivery.
    observe(s, now) {
        if (this.world !== s || s.tick !== this.last + 1) {
            this.credits.clear();
        }
        else {
            for (const [i, load] of this.pending) {
                const h = s.sites.find((h) => h.id === load.field);
                if (h && h.output === load.output + load.amount)
                    this.credits.set(i, { ...load, until: now + 1950 });
            }
        }
        this.world = s;
        this.last = s.tick;
        this.pending.clear();
        for (const w of s.workers) {
            if (!unloading(w) || w.time !== unloadTicks - 1)
                continue;
            const h = s.sites.find((h) => h.id === w.job);
            if (h)
                this.pending.set(bays.findIndex((b) => b.x * 5 === w.x), { name: w.name, field: h.id, output: h.output, amount: w.cargo });
        }
    }
    rows(s, now) {
        return bays.map((b, i) => {
            const driver = s.workers.find((w) => unloading(w) && b.x * 5 === w.x);
            const credit = this.world === s ? this.credits.get(i) : undefined;
            const paid = credit && credit.until > now ? credit : undefined;
            return {
                label: ["West", "Middle", "East"][i],
                name: driver?.name ?? paid?.name,
                field: driver?.job ?? paid?.field,
                progress: driver ? driver.time / unloadTicks : 0,
                paid,
            };
        });
    }
}
export class Hoists extends Receiving {
    panel;
    nodes;
    constructor(panel) {
        super();
        this.panel = panel;
        this.nodes = bays.map(() => {
            const cell = document.createElement("div");
            cell.append(document.createElement("span"), document.createElement("strong"), document.createElement("small"));
            panel.append(cell);
            return cell;
        });
    }
    show(s, on, now) {
        this.panel.hidden = !on;
        if (!on)
            return;
        this.rows(s, now).forEach(({ name, label, progress, paid, field }, i) => {
            const node = this.nodes[i];
            const lines = [
                label + (field ? " · #" + field : ""),
                name ?? "Free",
                progress ? "Lifting" : paid ? "+" + paid.amount + " grain" : "Waiting",
            ];
            lines.forEach((v, k) => {
                const el = node.children[k];
                if (el.textContent !== v)
                    el.textContent = v;
            });
            node.className = progress ? "lifting" : paid ? "received" : "";
            node.style.setProperty("--lift", String(progress));
        });
    }
}
