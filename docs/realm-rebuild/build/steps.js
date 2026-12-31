// What each building is for, and what to do first.
import { arrivalGrain, arrivalTicks, capacity, complete, hz, } from "./sim.js";
export const about = {
    home: "Beds for two more settlers",
    farm: "3 grain from every harvest",
    wood: "Timber close to your building sites",
    quarry: "Stone for stronger walls",
    market: "Sells 2 grain for 3 crowns",
    hall: "Room for more people, and a say in who works where",
    wall: "Blocks the way and slows raiders",
    gate: "A way through a wall that you can close",
};
function progress(s, sites, otherwise) {
    const h = sites.find((h) => !complete(h));
    if (!h)
        return otherwise;
    if (h.work)
        return Math.floor((h.work / 60) * 100) + "% built";
    const crew = s.workers.find((w) => w.job === h.id);
    return crew ? crew.name + " is fetching timber" : "Waiting for a free worker";
}
const underway = (sites) => sites.some((h) => !complete(h));
export function steps(s) {
    const all = (kind) => s.sites.filter((h) => h.kind === kind);
    const homes = all("home"), farms = all("farm"), built = homes.filter(complete).length;
    const farm = {
        title: "Plant a croft",
        detail: progress(s, farms, "Grain feeds everyone"),
        done: farms.some(complete),
        busy: underway(farms),
        act: "farm",
    };
    if (s.siege) {
        const gate = s.sites.find((h) => h.x === -9 &&
            h.z === 0 &&
            h.vertical &&
            (h.kind === "gate" || h.kind === "wall"));
        return [
            farm,
            {
                title: !gate
                    ? "Replace the west gate"
                    : !gate.hp
                        ? "Repair the west breach"
                        : gate.kind === "wall"
                            ? "Seal the west wall"
                            : "Close the west gate",
                detail: gate && !gate.hp
                    ? "Send a repair crew to block the route"
                    : "Raiders come over the bridge",
                done: !!gate && complete(gate) && !!gate.hp && !gate.open,
                busy: !!gate &&
                    (!complete(gate) || !!gate.closing || gate.swing !== undefined),
                act: gate ? { select: gate.id } : "gate",
            },
            {
                title: "Guard the mill",
                detail: "One worker and a little grain",
                done: s.siege.guards.some((guard) => guard.site === 1),
                act: { select: 1 },
            },
            {
                title: "Build two cottages",
                detail: progress(s, homes, Math.max(0, built - 1) + " of 2 · seven people need beds"),
                done: built > 2,
                busy: homes.length > 2,
                act: "home",
            },
        ];
    }
    const wait = Math.ceil((arrivalTicks - (s.tick % arrivalTicks)) / hz);
    return [
        {
            title: "Build a cottage",
            detail: progress(s, homes, about.home),
            done: built > 1,
            busy: underway(homes),
            act: "home",
        },
        farm,
        {
            title: "Welcome a settler",
            detail: s.workers.length >= capacity(s)
                ? "Needs a free bed"
                : s.grain < arrivalGrain
                    ? "Needs " + arrivalGrain + " grain · you have " + s.grain
                    : "Arrives in " + wait + " seconds",
            done: s.workers.length > 3,
        },
        {
            title: "Build a market",
            detail: progress(s, all("market"), "Turns spare grain into crowns"),
            done: all("market").some(complete),
            busy: underway(all("market")),
            act: "market",
        },
    ];
}
const hiddenKey = "oakmoot.steps";
export class FirstSteps {
    act;
    finished;
    box = document.getElementById("firstSteps");
    list = document.getElementById("stepList");
    panels = document.querySelectorAll("header, nav, #scenario, #siegeBar");
    last = "";
    off = false;
    underway = false;
    constructor(act, finished) {
        this.act = act;
        this.finished = finished;
        try {
            this.off = localStorage.getItem(hiddenKey) === "off";
        }
        catch {
            /* The list simply stays available. */
        }
        document.getElementById("stepsClose").onclick = () => this.show(false);
    }
    show(on) {
        this.off = !on;
        try {
            if (on)
                localStorage.removeItem(hiddenKey);
            else
                localStorage.setItem(hiddenKey, "off");
        }
        catch {
            /* Nothing else depends on this preference. */
        }
    }
    // Sit below whichever panels share this side of the screen.
    settle() {
        const { left, right } = this.box.getBoundingClientRect();
        let top = 0;
        for (const panel of this.panels) {
            const r = panel.getBoundingClientRect();
            if (r.width && r.left < right && r.right > left)
                top = Math.max(top, r.bottom);
        }
        const place = Math.round(top + 9) + "px";
        if (this.box.style.top !== place)
            this.box.style.top = place;
    }
    /** Draws the list and returns the building it asks for next. */
    draw(s, room) {
        const plan = steps(s), left = plan.filter((a) => !a.done), 
        // Point at work that can start now, not at work already in hand.
        next = left.find((a) => a.act && !a.busy) ?? left[0];
        if (!next && this.underway && !this.off)
            this.finished(!!s.siege);
        this.underway = !!next;
        this.box.hidden = this.off || !room || !next;
        if (this.box.hidden)
            return;
        this.settle();
        const key = JSON.stringify(plan);
        if (key !== this.last) {
            this.last = key;
            this.list.replaceChildren(...plan.map((a) => {
                const item = document.createElement("li");
                item.className = a.done
                    ? "done"
                    : a === next
                        ? "next"
                        : a.busy
                            ? "busy"
                            : "";
                const row = document.createElement(a.act && !a.done && !a.busy ? "button" : "div");
                const title = document.createElement("b"), detail = document.createElement("span");
                title.textContent = a.title;
                detail.textContent = a.done ? "Done" : a.detail;
                row.append(title, detail);
                if (a.act && !a.done && !a.busy)
                    row.onclick = () => this.act(a.act);
                item.append(row);
                return item;
            }));
        }
        return typeof next.act === "string" && !next.busy ? next.act : undefined;
    }
}
