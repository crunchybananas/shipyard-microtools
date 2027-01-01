import { millGoal } from "./frost.js";
import { banks, bankAt, openBank, bridgeFee, bridgeStone, spanLength, villagePlots, upland, hasBridge, clearing, expanded, roadWork, clearingWork, landCost, lodgeCost, plotCount, neighbor, linkedBanks, } from "./crossings.js";
import { crossingQuote, complete, reachable, newResident, localPrice, premium, landQuote, saleGrain, lodgeNeed, lodgeLots, lodgeAt, guild, guildLimit, riverRoadQuote, residents, edge, same, } from "./sim.js";
const button = (id) => document.getElementById(id);
function write(id, copy) {
    const el = button(id);
    if (el.textContent !== copy)
        el.textContent = copy;
}
export function proposedHamlet(s, b) {
    const proposed = [];
    const lots = villagePlots(s, b).filter((p) => !s.sites.some((h) => same(h, p)));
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
    page = "village";
    index = 0;
    preview;
    open(s, b, page) {
        this.bank = b;
        this.index = 0;
        const other = neighbor(b);
        const work = clearing(s, b);
        this.page =
            page ??
                (work && work.work < clearingWork
                    ? "land"
                    : s.crossings?.some((c) => c.x === b.x && c.work < spanLength)
                        ? "bridge"
                        : openBank(s, b)
                            ? "village"
                            : hasBridge(s, other) && (s.riverRoad || residents(s, other).length)
                                ? "road"
                                : "bridge");
    }
    last;
    constructor(actions) {
        this.actions = actions;
        button("alder").onclick = () => actions.show(banks[0]);
        button("eastmere").onclick = () => actions.show(banks[1]);
        button("crossClose").onclick = actions.map;
    }
    get approach() {
        const q = this.last?.result;
        return this.bank && this.page === "bridge" && q && !q.project
            ? q.road
            : undefined;
    }
    update(s, paused, busy) {
        const b = this.bank;
        const root = button("riverWorks");
        if (root.hidden === !!b)
            root.hidden = !b;
        this.preview = undefined;
        if (!b)
            return;
        // The map has its own persistent control. Winter players need a
        // single way out of every quote without losing the selected village.
        write("crossClose", s.frost ? "Done" : "Map");
        button("crossClose").onclick = s.frost
            ? this.actions.close
            : this.actions.map;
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
        const page = this.page, other = neighbor(b);
        const works = page === "road"
            ? s.riverRoad
            : page === "land"
                ? clearing(s, b)
                : project;
        const goal = page === "road" ? roadWork : page === "land" ? clearingWork : spanLength;
        const worker = s.workers.find((w) => w.id === works?.builder);
        const option = button("crossOption");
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
        set(option, "");
        if (page === "village") {
            const vacant = here.find((h) => newResident(s, h));
            const service = here.find((h) => h.kind === b.trade);
            const linked = !!service && complete(service) && reachable(s, service);
            const pending = here.filter((h) => !complete(h)).length;
            const lots = proposedHamlet(s, b);
            const free = plotCount(s, b) - here.length;
            title =
                b.name +
                    " · " +
                    free +
                    (free === 1 ? " free plot · " : " free plots · ") +
                    count +
                    (count === 1 ? " resident" : " residents");
            description =
                hasBridge(s, b) && !connectedEnd && !linked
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
            if (!expanded(s, b) && count && linked)
                set(option, "More land", () => this.actions.show(b, "land"));
            if (vacant && !count)
                set(job, "Settle a resident", () => this.actions.visit(vacant));
            else if (pending && paused)
                set(job, "Resume", this.actions.resume);
            else if (lots.length)
                set(job, here.length ? "Plan missing buildings" : "Plan hamlet", () => this.actions.plan(b));
            else {
                const resource = upland(b);
                if (expanded(s, b) && !here.some((h) => same(h, resource))) {
                    set(job, "Plan " + resource.name.toLowerCase(), () => this.actions.prospect(b));
                    description =
                        b === banks[0]
                            ? "Warm spring · One croft grows through frost without a wall."
                            : "Slate ledge · Up to 4 blocks a year, far from the mill.";
                }
                else
                    set(job, "Build freely", this.actions.close);
                const link = openBank(s, other) && !linkedBanks(s);
                if (!openBank(s, other) && count)
                    set(extra, "Road to " + other.name, () => this.actions.show(other));
                else if (!hasBridge(s, b))
                    set(extra, "Direct bridge", () => this.actions.show(b, "bridge"));
                else if (link || here.some((h) => complete(h)))
                    set(extra, link ? "Link villages" : "Plan streets", () => this.actions.street(b, link));
                if (link && count && !pending)
                    description += " Link villages for faster travel.";
            }
            if (lots.length || (vacant && !count) || (pending && paused))
                set(extra, "Build freely", this.actions.close);
            if (!here.length)
                description =
                    "Plan a cottage, croft and market together, or pick your own buildings.";
            const lodge = lodgeAt(s, b);
            if (expanded(s, b) && count && !lodge && free > 0)
                set(option, "Guild lodge", () => this.actions.show(b, "lodge"));
            if (lodge && complete(lodge) && !pending && count)
                description +=
                    guild(s) && reachable(s, lodge)
                        ? " Lodge · +2 crew limit."
                        : " Reconnect the lodge and guildhall.";
        }
        else if (page === "lodge") {
            const lots = lodgeLots(s, b);
            const lot = lots.length ? lots[this.index % lots.length] : undefined;
            this.preview = lot;
            const error = lot
                ? lodgeNeed(s, b)
                : "No free plot with a route to the mill";
            title = b.name + " · Guild lodge · 2 beds and +2 crew limit";
            description =
                lodgeCost.crowns +
                    " crowns · " +
                    lodgeCost.grain +
                    " grain · " +
                    (error ||
                        "When connected, crew limit rises to " + (guildLimit(s) + 2) + ".");
            set(option, "Village", () => this.actions.show(b, "village"));
            if (!guild(s)) {
                const hall = s.sites.find((h) => h.kind === "hall");
                set(extra, hall ? "Find guildhall" : "Plan guildhall", () => hall ? this.actions.visit(hall) : this.actions.build("hall"));
            }
            else if (saleGrain(s) < lodgeCost.grain &&
                (millGoal(s) ?? Infinity) < lodgeCost.grain) {
                description += s.frost
                    ? " · Put 2 workers in the loft to store 48."
                    : " · Set harvest to 48 or All.";
                set(extra, "Set target", this.actions.harvest);
            }
            else if (lots.length > 1)
                set(extra, "Next plot", () => {
                    this.index = (this.index + 1) % lots.length;
                });
            set(job, "Build lodge", error || !lot
                ? undefined
                : () => this.actions.order({
                    type: "lodge",
                    center: b.center,
                    lot: { x: lot.x, z: lot.z },
                    revision,
                    next,
                    tick: s.tick,
                }));
        }
        else if (works) {
            const percent = Math.floor((100 * works.work) / goal);
            const blocked = worker?.blocked || (!works.work && !connectedEnd && page === "bridge");
            title =
                b.name +
                    (page === "land"
                        ? " · Clearing woodland "
                        : page === "road"
                            ? " · North road "
                            : " · Bridge ") +
                    percent +
                    "%";
            description = blocked
                ? "Road cut off · Open a gate to the mill."
                : paused
                    ? works.work
                        ? "Paused · Resume to finish work."
                        : "Order accepted · Resume to send a builder."
                    : worker
                        ? worker.name +
                            " · " +
                            (page === "bridge" && works.work >= (b.x === 2 ? 125 : 140)
                                ? "Finishing the north road"
                                : worker.phase) +
                            (page === "bridge" && openBank(s, b)
                                ? " · Direct route to the mill"
                                : " · Six plots on completion")
                        : "Waiting for a free worker";
            set(job, paused ? "Resume" : worker ? "Follow " + worker.name : "", paused
                ? this.actions.resume
                : worker
                    ? () => this.actions.follow(worker.id)
                    : undefined);
        }
        else if (page === "road") {
            const q = riverRoadQuote(s, other);
            title = other.name + " → " + b.name + " · 6 new plots";
            description =
                q.error ||
                    "Extend the road for " +
                        q.cost +
                        " crowns. Both villages will share one bridge.";
            set(job, "Build road · " + q.cost, q.error
                ? undefined
                : () => this.actions.order({
                    type: "riverRoad",
                    from: other.x,
                    next,
                    revision,
                    tick: s.tick,
                }));
            set(extra, "Compare bridge", () => this.actions.show(b, "bridge"));
        }
        else if (page === "land") {
            const error = landQuote(s, b);
            title =
                b.name +
                    (s.frost
                        ? " · +6 plots and 12 winter storage"
                        : " · Clear woodland for 6 plots");
            description =
                landCost.crowns +
                    " crowns · " +
                    landCost.grain +
                    " grain · " +
                    landCost.stone +
                    " stone" +
                    (error ? " · " + error : "") +
                    (b === banks[0]
                        ? " · Warm spring shelters one croft from frost."
                        : " · Slate ledge supplies 4 stone each winter.");
            set(job, "Clear land", error
                ? undefined
                : () => this.actions.order({
                    type: "clearLand",
                    center: b.center,
                    next,
                    revision,
                    tick: s.tick,
                }));
            if (saleGrain(s) < landCost.grain &&
                s.grainTarget !== null &&
                s.grainTarget < landCost.grain) {
                description += " · Set harvest to 24 or more.";
                set(extra, "Set target", this.actions.harvest);
            }
            else if (error)
                set(extra, "Supplies", this.actions.supplies);
            set(option, "Village", () => this.actions.show(b, "village"));
        }
        else {
            if (hasBridge(s, other) && !openBank(s, b) && residents(s, other).length)
                set(option, "Compare road", () => this.actions.show(b, "road"));
            else if (openBank(s, b))
                set(option, "Village", () => this.actions.show(b, "village"));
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
            title = openBank(s, b)
                ? b.name + " · Direct bridge from Oakmoot"
                : hasBridge(s, other)
                    ? "6 plots · Reach " + b.name + " without going through " + other.name
                    : "6 plots · " + b.benefit + " with a resident";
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
        bar.hidden = !works || page === "village" || page === "lodge";
        if (works)
            bar.style.setProperty("--work", String(works.work / goal));
    }
}
