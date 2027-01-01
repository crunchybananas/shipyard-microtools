import { capacity, bridgeOpen, complete, edge } from "./sim.js";
import { crossing, wheelCoins, high, fare, ebb, rise, water, wetPlot, shelteredPlot, running, } from "./tide.js";
import { night } from "./siege.js";
const el = (name) => document.getElementById(name);
const seconds = (ticks) => Math.max(0, Math.ceil(ticks / 20)) + "s";
export function riverAlert(s) {
    const t = s.siege.tide;
    if (t.launched && s.tick < t.launched + crossing)
        return "Ferry · " + seconds(t.launched + crossing - s.tick);
    if (t.launched && t.passengers.length < 2)
        return bridgeOpen(s) ? "Need beds" : "Bridge cut";
    if (!t.launched && s.tick + crossing > night)
        return "Ferry missed";
    if (!t.launched && s.coins >= fare)
        return "Call ferry";
    if (s.tick < rise)
        return "Flood · " + seconds(rise - s.tick);
    if (high(s.tick))
        return "Flood · " + seconds(ebb - s.tick);
    return t.launched ? "Ferry safe" : "Ferry " + s.coins + "/" + fare;
}
export function riverCouncil(s, select, launch, follow) {
    const t = s.siege.tide;
    const n = s.sites.filter(running).length;
    const wet = s.sites.filter((h) => h.kind === "farm" && wetPlot(t, h)).length;
    el("tideClock").textContent =
        s.tick < rise
            ? "Flood in " + seconds(rise - s.tick)
            : high(s.tick)
                ? "High water · " + seconds(ebb - s.tick)
                : s.tick < ebb + 100
                    ? "Waters receding"
                    : "Flood passed";
    el("wheelEarned").textContent =
        "Mill +" +
            wheelCoins(t) +
            (wheelCoins(t) === 1 ? " crown" : " crowns") +
            (high(s.tick) ? " · " + n + " per 8s" : "");
    const basin = el("basin");
    const plots = [];
    for (const z of [-6, 0])
        for (let x = -18; x <= 18; x += 6) {
            const h = s.sites.find((h) => h.x === x && h.z === z);
            const cell = document.createElement("span");
            const risk = !shelteredPlot(s, { x, z }), flooded = water(t, { x, z }) >= 50;
            cell.className =
                (flooded ? "deep" : risk ? "low" : "dry") +
                    (h?.kind === "farm" ? " crop" : "");
            cell.textContent =
                h?.kind === "farm"
                    ? "Croft"
                    : h?.kind === "mill"
                        ? "Mill"
                        : h
                            ? "◆"
                            : flooded
                                ? "≈"
                                : risk
                                    ? "·"
                                    : "–";
            cell.title = flooded
                ? "Growth halted"
                : risk
                    ? "Open to river"
                    : "Protected";
            plots.push(cell);
        }
    basin.replaceChildren(...plots);
    basin.setAttribute("aria-label", wet + " flooded crofts · " + n + " open sluices");
    for (const [x, id, name] of [
        [-6, "sluiceWest", "West"],
        [0, "sluiceEast", "East"],
    ]) {
        const b = el(id), h = s.sites.find((h) => edge(h) && h.z === -9 && h.x === x);
        b.textContent =
            name +
                " sluice" +
                (h ? " #" + h.id : "") +
                " · " +
                (!h
                    ? "Missing"
                    : !complete(h)
                        ? "Building"
                        : !h.hp
                            ? "Breach"
                            : h.kind === "wall"
                                ? "Wall"
                                : h.open
                                    ? "Open"
                                    : "Closed");
        b.disabled = !h;
        b.onclick = h ? () => select(h.id) : null;
    }
    const ride = el("hireFerry"), left = t.launched + crossing - s.tick;
    const late = s.tick + crossing > night;
    ride.disabled = !t.launched && (s.coins < fare || late);
    ride.textContent = t.launched
        ? "View ferry"
        : late
            ? "Too late"
            : s.coins < fare
                ? "Need " + (fare - s.coins) + " crowns"
                : "Call ferry · 18";
    ride.onclick = t.launched ? follow : launch;
    el("passageInfo").textContent = t.launched
        ? left > 0
            ? "Under sail · " + seconds(left) + " to landing"
            : t.passengers.length === 2
                ? t.passengers.map((id) => s.workers[id - 1].name).join(" & ") +
                    " settled"
                : !bridgeOpen(s)
                    ? "At dock · Open a route to the bridge"
                    : "At the dock · Make room for " + (2 - t.passengers.length)
        : s.coins + " / 18 crowns · 32s voyage";
    const beds = capacity(s);
    el("passageInfo").textContent +=
        " · " + beds + (beds === 1 ? " connected bed" : " connected beds");
}
