import { banks, bankAt, openBank, bridgeFee, bridgeStone, spanLength, plots, } from "./crossings.js";
import { crossingQuote, complete, reachable, newResident, localPrice, premium, trackAt, paved, residents, edge, same, } from "./sim.js";
const button = (id) => document.getElementById(id);
function write(id, copy) {
    const el = button(id);
    if (el.textContent !== copy)
        el.textContent = copy;
}
export function proposedHamlet(s, b) {
    const proposed = [];
    const lots = plots(b).filter((p) => !s.sites.some((h) => same(h, p)));
    for (const kind of [
        "home",
        b.trade,
        b.trade === "farm" ? "market" : "farm",
    ]) {
        if (!lots.length || s.sites.some((h) => bankAt(h) === b && h.kind === kind))
            continue;
        const lot = lots.shift();
        proposed.push({
            ...lot,
            kind,
            vertical: false,
            ...(kind === "farm"
                ? { crop: 1 }
                : { facing: 0, paint: b === banks[0] ? 1 : 2 }),
        });
    }
    return proposed;
}
export class CrossingView {
    actions;
    bank;
    last;
    constructor(actions) {
        this.actions = actions;
        button("alder").onclick = () => actions.show(banks[0]);
        button("eastmere").onclick = () => actions.show(banks[1]);
        button("crossClose").onclick = actions.map;
    }
    get approach() {
        const q = this.last?.result;
        return this.bank && q && !q.project ? q.road : undefined;
    }
    update(s, paused, busy) {
        const b = this.bank;
        const root = button("riverWorks");
        if (root.hidden === !!b)
            root.hidden = !b;
        if (!b)
            return;
        if (!this.last ||
            this.last.s !== s ||
            this.last.bank !== b ||
            this.last.next !== s.next ||
            this.last.revision !== s.revision)
            this.last = {
                s,
                bank: b,
                next: s.next,
                revision: s.revision,
                result: crossingQuote(s, b),
            };
        const { road, project, connectedEnd } = this.last.result;
        const { next, revision } = this.last;
        const price = road.cost + bridgeFee;
        const open = project?.work === spanLength;
        const worker = s.workers.find((w) => w.id === project?.builder);
        const here = s.sites.filter((h) => !edge(h) && bankAt(h) === b);
        const count = residents(s, b).length;
        const job = button("crossAction"), extra = button("crossExtra");
        button("alder").setAttribute("aria-pressed", String(b === banks[0]));
        button("eastmere").setAttribute("aria-pressed", String(b === banks[1]));
        let title, description;
        const set = (el, label, act) => {
            write(el.id, label);
            el.hidden = !label;
            el.disabled = !act || busy;
            el.onclick = act ?? null;
        };
        set(extra, "");
        if (open) {
            const vacant = here.find((h) => newResident(s, h));
            const service = here.find((h) => h.kind === b.trade);
            const linked = !!service && complete(service) && reachable(s, service);
            const pending = here.filter((h) => !complete(h)).length;
            const lots = proposedHamlet(s, b);
            title =
                b.name +
                    " · " +
                    (6 - here.length) +
                    " free plots · " +
                    count +
                    (count === 1 ? " resident" : " residents");
            description =
                !connectedEnd && !linked
                    ? "Route cut off · Reopen a gate to restore deliveries."
                    : pending
                        ? (paused ? "Resume to build" : "Building") +
                            " · " +
                            pending +
                            (pending === 1 ? " project" : " projects")
                        : count && linked
                            ? service.exporting
                                ? "Switch to local trade for the sales bonus."
                                : "Bonus active · " + b.benefit + "."
                            : !count && vacant
                                ? "Move a resident into the cottage for the local bonus."
                                : !count
                                    ? "Settle a cottage here. " + b.benefit + " with a resident."
                                    : b.benefit +
                                        " with a connected " +
                                        (b.trade === "farm" ? "croft" : "market") +
                                        ".";
            if (vacant && !count)
                set(job, "Settle a resident", () => this.actions.visit(vacant));
            else if (pending && paused)
                set(job, "Resume", this.actions.resume);
            else if (lots.length)
                set(job, here.length ? "Plan missing buildings" : "Plan hamlet", () => this.actions.plan(b));
            else {
                set(job, "Build freely", this.actions.close);
                const link = banks.every((a) => openBank(s, a)) &&
                    Array.from({ length: 15 }, (_, i) => i + 2).some((x) => trackAt(s, x, -44) !== paved);
                if (link || here.some((h) => complete(h)))
                    set(extra, link ? "Link villages" : "Plan streets", () => this.actions.street(b, link));
            }
            if (lots.length || (vacant && !count) || (pending && paused))
                set(extra, "Build freely", this.actions.close);
        }
        else if (project) {
            const percent = Math.floor((100 * project.work) / spanLength);
            const blocked = worker?.blocked || (!project.work && !connectedEnd);
            title = b.name + " · Bridge " + percent + "%";
            description = blocked
                ? "Road cut off · Open a gate to the mill."
                : paused
                    ? project.work
                        ? "Paused · Resume to finish the crossing."
                        : "Order accepted · Resume to send a builder."
                    : worker
                        ? worker.name +
                            " · " +
                            (project.work >= (b.x === 2 ? 125 : 140)
                                ? "Finishing the north road"
                                : worker.phase) +
                            " · Six plots on completion"
                        : "Waiting for a free worker";
            set(job, paused ? "Resume" : worker ? "Follow " + worker.name : "", paused
                ? this.actions.resume
                : worker
                    ? () => this.actions.follow(worker.id)
                    : undefined);
        }
        else {
            const short = price - s.coins;
            const shortage = bridgeStone - s.stone;
            const roadFirst = !!road.cost;
            const cut = !!road.error || !connectedEnd;
            const sale = s.sites
                .filter((h) => h.kind === "market" &&
                complete(h) &&
                !h.exporting &&
                reachable(s, h))
                .sort((a, d) => localPrice(s, d) - localPrice(s, a))[0];
            const source = short > 0
                ? (sale ?? s.sites.find((h) => h.kind === "market"))
                : s.sites.find((h) => h.kind === "quarry");
            title = "6 plots · " + b.benefit + " with a resident";
            description = cut
                ? "Road blocked · Open a gate to the mill."
                : (roadFirst ? "Road " + road.cost + " crowns" : "Road paved") +
                    " · Bridge " +
                    bridgeFee +
                    " crowns + " +
                    bridgeStone +
                    " stone";
            if (!cut && short > 0) {
                const sales = sale && Math.ceil(short / (localPrice(s, sale) + premium(s, sale)));
                description +=
                    " · Need " +
                        short +
                        " crowns" +
                        (sales
                            ? " (" + sales + " local sale" + (sales === 1 ? "" : "s") + ")"
                            : "");
            }
            else if (!cut && shortage > 0)
                description += " · Need " + shortage + " more stone";
            const label = roadFirst
                ? "Pave road · " + road.cost
                : "Build bridge · " + bridgeFee;
            set(job, label, cut ||
                s.coins < (roadFirst ? road.cost : bridgeFee) ||
                (!roadFirst && shortage > 0)
                ? undefined
                : () => {
                    this.actions.order({
                        type: "crossing",
                        tick: s.tick,
                        x: b.x,
                        revision,
                        next,
                        part: roadFirst ? "road" : "bridge",
                    });
                });
            if (!cut && (short > 0 || shortage > 0))
                set(extra, source
                    ? short > 0
                        ? "Visit market"
                        : "Visit quarry"
                    : short > 0
                        ? "Plan market"
                        : "Plan quarry", () => source
                    ? this.actions.visit(source)
                    : this.actions.build(short > 0 ? "market" : "quarry"));
        }
        write("crossTitle", title);
        write("crossNote", description);
        const bar = button("crossBar");
        bar.hidden = !project || !!open;
        if (project)
            bar.style.setProperty("--work", String(project.work / spanLength));
    }
}
