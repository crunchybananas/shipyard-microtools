import { cropRoute } from "./bread.js";
import { canReap, cold, millGoal, summerCrops } from "./frost.js";
import { arrivalGrain, arrivalTicks, breadExport, bridgeOpen, capacity, complete, harvestOpen, guild, hz, incomingGrain, residents, edge, localPrice, premium, reachable, marketGrain, cutsLeft, stoneTarget, } from "./sim.js";
import { banks, bridgeFee, bridgeStone, openBank, expanded, clearing, clearingWork, bankAt, plotCount, roadWork, spanLength, } from "./crossings.js";
const seals = {
    grain: "M12 22V8Q7 5 12 1Q17 5 12 8M12 14Q4 14 4 6Q12 7 12 14Q20 14 20 6Q12 7 12 14M12 20Q4 20 4 13Q12 14 12 20Q20 20 20 13Q12 14 12 20",
    home: "M1 12 12 3 23 12M5 9V21H19V9M10 21V14H14V21",
    crowns: "M4 16 2 6 8 11 12 4 16 11 22 6 20 16ZM5 20H19",
    stone: "M2 10 9 4 19 5 22 11 20 19 8 21 2 16ZM2 10 9 13 22 11M9 13 8 21M9 13 14 5",
    river: "M2 16V7H22V16M6 16A6 6 0 0 1 18 16M2 20Q7 17 12 20T22 20M4 7V4M20 7V4",
};
// Keep each button in place while the ledger is open, including as work finishes.
function row(root, seal, action) {
    const line = document.createElement("div");
    line.innerHTML = `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${seals[seal]}"/></svg><div><strong></strong><small></small></div><button type="button"></button>`;
    const title = line.querySelector("strong");
    const detail = line.querySelector("small");
    const button = line.querySelector("button");
    let target;
    button.onclick = () => action(target);
    root.append(line);
    return (label, hint, name, next) => {
        line.hidden = !label;
        if (!label)
            return;
        if (title.textContent !== label)
            title.textContent = label;
        if (detail.textContent !== hint)
            detail.textContent = hint;
        if (button.textContent !== name)
            button.textContent = name;
        target = next;
    };
}
// Follow one named workplace. Prefer a working site over a plan or a lost route.
function source(s, kind) {
    let fallback;
    for (const h of s.sites) {
        if (h.kind !== kind)
            continue;
        if (complete(h) &&
            reachable(s, h) &&
            (kind !== "quarry" || cutsLeft(s, h) > 0))
            return h;
        fallback ??= h;
    }
    return fallback;
}
function status(s, h) {
    if (!reachable(s, h))
        return "Route blocked";
    if (!complete(h))
        return h.schedule === "Hold" ? "Plan on hold" : "Planned";
    const w = s.workers.find((w) => w.job === h.id);
    if (w?.blocked)
        return "Worker blocked";
    if (w)
        return w.phase === "Bringing crowns" ? `${w.payment} on the way` : w.phase;
    if (h.kind === "quarry" && !cutsLeft(s, h))
        return "Worked out · Restocks at thaw";
    if (h.ready > s.tick) {
        const wait = Math.ceil((h.ready - s.tick) / hz);
        return h.kind === "farm" ? `Ripe in ${wait}s` : `Ready in ${wait}s`;
    }
    return "";
}
export class Supplies {
    grain;
    settlers;
    crowns;
    stone;
    river;
    villages;
    constructor(root, action) {
        root.classList.add("supplies");
        this.grain = row(root, "grain", action);
        this.settlers = row(root, "home", action);
        this.crowns = row(root, "crowns", action);
        this.stone = row(root, "stone", action);
        this.river = row(root, "river", action);
        this.villages = banks.map(() => row(root, "river", action));
    }
    update(s) {
        const farm = source(s, "farm");
        const due = incomingGrain(s);
        const route = farm && cropRoute(s, farm);
        const growing = harvestOpen(s);
        const harvest = route?.oven && farm && canReap(s, farm)
            ? "Basket · " +
                route.amount +
                " to village oven" +
                (s.grainTarget === 0 ? " · Mill paused" : "")
            : s.grainTarget === 0
                ? s.frost
                    ? "Mill harvest paused"
                    : "Harvest paused"
                : farm && !canReap(s, farm)
                    ? summerCrops(s, farm)
                        ? "Frozen · Check Crofts in Winter plan."
                        : "Start harvest to grow another crop."
                    : !growing
                        ? `Target covered · ${millGoal(s)} grain`
                        : farm
                            ? `${status(s, farm) || "Ripe"} · ${route.amount} to mill`
                            : "A croft brings 3 grain per harvest.";
        this.grain(`${s.grain} grain` + (due ? ` · ${due} in progress` : ""), harvest, !growing ? "Target" : farm ? `Croft #${farm.id}` : "Add croft", !growing ? "grain" : (farm?.id ?? "farm"));
        const beds = capacity(s);
        const check = Math.ceil((arrivalTicks - (s.tick % arrivalTicks)) / hz);
        const room = s.workers.length < beds;
        const policy = s.frost?.trade === "hold"
            ? "Sales stopped."
            : s.frost?.trade === "surplus"
                ? "Keep 12 from sales."
                : s.reserveGrain
                    ? `Keep ${arrivalGrain} from sales.`
                    : "No trade reserve.";
        this.settlers(`${s.workers.length}/${beds} workers` +
            (room ? ` · check in ${check}s` : ""), `${arrivalGrain} grain per arrival. ${policy}`, "Mill rules", 1);
        const market = source(s, "market");
        const local = market ? localPrice(s, market) + premium(s, market) : 3;
        const abroad = market?.bakery === "ready" ? breadExport : 7;
        const trade = !market
            ? "No market"
            : status(s, market) ||
                (market.exporting && !bridgeOpen(s)
                    ? "Export blocked"
                    : marketGrain(s) < 2
                        ? "Need 2 free grain"
                        : market.exporting
                            ? "Export"
                            : "Local trade");
        this.crowns(`${s.coins} crowns · ${trade}`, `2 grain earns ${local} locally or ${abroad} on export.`, market ? `Market #${market.id}` : "Add market", market?.id ?? "market");
        const quarry = source(s, "quarry");
        const work = quarry &&
            (cold(s)
                ? "Closed until thaw"
                : status(s, quarry) ||
                    (s.stone >= stoneTarget ? "Store full" : "Ready"));
        this.stone(`${s.stone} stone` + (work ? ` · ${work}` : ""), s.frost
            ? s.frost.summer === "rebuild"
                ? "Quarries are unrestricted while rebuilding."
                : "3 blocks on the ridge, 2 elsewhere per year. Summer and harvest use the same stone."
            : `Quarry trips bring 1 stone until you have ${stoneTarget}.`, quarry ? `Quarry #${quarry.id}` : "Add quarry", quarry?.id ?? "quarry");
        const open = banks.filter((b) => openBank(s, b));
        const building = s.crossings?.some((c) => c.work < spanLength);
        const road = s.riverRoad && s.riverRoad.work < roadWork;
        const next = banks.find((b) => !openBank(s, b));
        this.river(next ? (open.length ? "Next · " + next.name : "North bank") : "", building
            ? "Bridge under construction."
            : road
                ? "Crew building the north road."
                : open.length
                    ? "A resident unlocks the shared road. Or build a second bridge."
                    : `Pave a road, then pay ${bridgeFee} crowns and ${bridgeStone} stone for a bridge.`, open.length ? "Compare" : "Cross river", open.length && next ? next : "river");
        for (const [i, b] of banks.entries()) {
            const show = this.villages[i];
            if (!openBank(s, b)) {
                show("", "", "", b);
                continue;
            }
            const n = residents(s, b).length;
            const sites = s.sites.filter((h) => !edge(h) && bankAt(h) === b);
            const free = plotCount(s, b) - sites.length;
            const specialty = sites.filter((h) => h.kind === b.trade && complete(h) && reachable(s, h));
            const local = specialty.some((h) => !h.exporting);
            const work = clearing(s, b);
            const title = b.name + " · " + n + (n === 1 ? " resident" : " residents");
            const hint = !n
                ? "Settle a cottage to earn the bonus."
                : !specialty.length
                    ? "Connect a " + (i ? "market" : "croft") + " for the bonus."
                    : !local
                        ? "Switch to local sales for the bonus."
                        : i
                            ? "+3 crowns per local sale."
                            : "+3 grain per harvest.";
            const more = work && !expanded(s, b)
                ? "Clearing " + Math.floor((100 * work.work) / clearingWork) + "%."
                : free + (free === 1 ? " plot free." : " plots free.");
            const lodge = sites.find((h) => h.lodge);
            const labor = lodge
                ? !complete(lodge)
                    ? " Lodge planned."
                    : guild(s) && reachable(s, lodge)
                        ? " +2 crew limit."
                        : " Lodge offline."
                : expanded(s, b) && free > 0
                    ? " Room for a guild lodge."
                    : "";
            show(title, hint + " " + more + labor, "Visit", b);
        }
    }
}
