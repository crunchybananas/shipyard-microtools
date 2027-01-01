import { banks, villagePlots, openBank, roadWork } from "./crossings.js";
import { restore, outpost, complete, projectDue, edge, strength, } from "./sim.js";
import { localTick } from "./lighting.js";
export const currentKey = "oakmoot.v2";
export const previousKey = currentKey + ".previous";
export const clocks = new WeakMap();
export function loadSave(raw) {
    const s = restore(raw);
    const clock = s.localClock;
    delete s.localClock;
    if (clock &&
        typeof clock.paused === "boolean" &&
        [1, 3, 6].includes(clock.speed))
        clocks.set(s, clock);
    return s;
}
function valid(raw) {
    try {
        return loadSave(raw);
    }
    catch {
        return undefined;
    }
}
function history(store) {
    const raw = store.getItem(previousKey);
    if (!raw)
        return [];
    try {
        const items = JSON.parse(raw);
        return Array.isArray(items)
            ? items.filter((item) => typeof item === "string").slice(0, 3)
            : [];
    }
    catch {
        return [];
    }
}
// Preserve the v2 state shape. Write the history first so
// that a quota failure never replaces the last good manual save.
export function checkpoint(store, s, clock) {
    const next = JSON.stringify(clock ? { ...s, localClock: clock } : s);
    restore(next);
    const prior = store.getItem(currentKey);
    if (prior === next)
        return;
    const original = store.getItem(previousKey);
    const rotate = prior && valid(prior);
    if (rotate) {
        const older = history(store).filter((raw) => raw !== prior && raw !== next && valid(raw));
        store.setItem(previousKey, JSON.stringify([prior, ...older].slice(0, 3)));
    }
    try {
        store.setItem(currentKey, next);
    }
    catch (error) {
        // A larger town can exhaust storage even after its backup fit.
        if (rotate && original !== null)
            store.setItem(previousKey, original);
        throw error;
    }
}
export function entries(store) {
    const current = store.getItem(currentKey);
    const items = [];
    if (current !== null)
        items.push({ label: "Last save", world: valid(current) });
    let age = 0;
    for (const raw of new Set(history(store))) {
        if (raw === current)
            continue;
        const world = valid(raw);
        if (world)
            items.push({
                label: ++age === 1 ? "Previous save" : age + " saves ago",
                world,
            });
    }
    return items;
}
function stamp(s) {
    if (s.frost) {
        const f = s.frost;
        const time = Math.floor((s.tick - f.start) / 20);
        return ("Year " +
            f.year +
            " · " +
            (f.summer
                ? "Summer"
                : f.outcome === "spring"
                    ? "Thaw"
                    : f.outcome === "lost"
                        ? "Lost"
                        : Math.floor(time / 60) + ":" + String(time % 60).padStart(2, "0")));
    }
    const minutes = Math.floor(localTick(s.tick) / 20);
    const day = 1 + Math.floor((s.tick + localTick(0)) / 28800);
    const pad = (n) => String(n).padStart(2, "0");
    return ("Day " +
        day +
        " · " +
        pad(Math.floor(minutes / 60)) +
        ":" +
        pad(minutes % 60));
}
// Small plan cut from the saved footprint, independent of the live camera.
export function siteMap(s, highlight, path) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    const expanded = s.sites.some(outpost);
    const west = expanded ? -27 : -23;
    const north = Math.min(s.clearings?.length
        ? -72
        : s.crossings?.length
            ? -60
            : expanded
                ? -15
                : -11, ...(path ?? []).map((p) => p.z - 2));
    svg.setAttribute("viewBox", [west, north, (s.crossings?.length ? 30 : 23) - west, 23 - north].join(" "));
    svg.setAttribute("aria-hidden", "true");
    function rect(x, z, w, d, color) {
        const r = document.createElementNS(ns, "rect");
        r.setAttribute("x", String(x - w / 2));
        r.setAttribute("y", String(z - d / 2));
        r.setAttribute("width", String(w));
        r.setAttribute("height", String(d));
        r.setAttribute("fill", color);
        svg.append(r);
    }
    if (s.crossings?.length) {
        rect(4, -24, 51, 14, "#235669");
        for (const b of banks)
            if (openBank(s, b))
                for (const p of villagePlots(s, b))
                    rect(p.x, p.z, 5.6, 5.6, "#365647");
        if (s.riverRoad?.work === roadWork)
            rect(9, -44, 14, 1.4, "#e8c282");
        for (const c of s.crossings)
            rect(c.x, -10 - c.work / 10, 1.9, c.work / 5, "#e8c282");
    }
    for (let x = -18; x <= 18; x += 6)
        for (let z = -6; z <= 18; z += 6)
            rect(x, z, 5.6, 5.6, "#264641");
    for (const h of s.sites) {
        if (!edge(h)) {
            const color = h.kind === "mill"
                ? "#ffcc6c"
                : h.kind === "farm"
                    ? "#adcf61"
                    : h.kind === "home"
                        ? "#ee9a6e"
                        : "#90d4c6";
            rect(h.x, h.z, 3.7, 3.7, complete(h) ? color : "#6a7d69");
            continue;
        }
        const cut = !h.hp || (h.kind === "gate" && h.open);
        for (const sign of [-1, 1]) {
            const offset = sign * (cut ? 2.2 : 1.5);
            const len = cut ? 1.9 : 3.1;
            rect(h.x + (h.vertical ? 0 : offset), h.z + (h.vertical ? offset : 0), h.vertical ? 0.86 : len, h.vertical ? len : 0.86, highlight
                ? highlight.has(h.id)
                    ? "#ffcf65"
                    : "#73978d"
                : !complete(h)
                    ? "#92a99a"
                    : !h.hp
                        ? "#ff7164"
                        : h.kind === "gate"
                            ? "#ffc555"
                            : "#fff2cf");
        }
    }
    if (path?.length) {
        if (path.some((p) => p.z < -10 && p.x === -16))
            rect(-16, -22, 2.6, 24, "#286471");
        for (const [stroke, width] of [
            ["#102023", "1.04"],
            ["#6cffe2", ".55"],
        ]) {
            const line = document.createElementNS(ns, "polyline");
            line.setAttribute("points", path.map((p) => p.x + "," + p.z).join(" "));
            line.setAttribute("stroke", stroke);
            line.setAttribute("stroke-width", width);
            line.setAttribute("stroke-linejoin", "round");
            line.setAttribute("fill", "none");
            svg.append(line);
        }
        for (const p of [path[0], path.at(-1)]) {
            const dot = document.createElementNS(ns, "circle");
            dot.setAttribute("cx", String(p.x));
            dot.setAttribute("cy", String(p.z));
            dot.setAttribute("r", "1.13");
            dot.setAttribute("fill", "#6cffe2");
            dot.setAttribute("stroke", "#102023");
            dot.setAttribute("stroke-width", ".37");
            svg.append(dot);
        }
    }
    return svg;
}
export function saveRows(parent, items, load) {
    if (!items.length) {
        const p = document.createElement("p");
        p.textContent = "Choose Save in the valley to start a history.";
        parent.append(p);
    }
    for (const { label, world } of items) {
        const row = document.createElement("div");
        row.className = "snapshot";
        const detail = document.createElement("div");
        detail.textContent = label;
        const info = document.createElement("span");
        info.textContent = world ? stamp(world) : "This save could not be read";
        detail.append(info);
        if (world) {
            row.append(siteMap(world));
            const text = document.createElement("span");
            const jobs = world.sites.filter(projectDue).length;
            const gaps = world.sites.filter((h) => edge(h) && !h.hp).length;
            const damaged = world.sites.filter((h) => edge(h) && h.hp > 0 && h.hp < strength(h)).length;
            const shut = world.sites.filter((h) => h.kind === "gate" && !h.open && h.hp).length;
            text.textContent = [
                world.siege
                    ? (world.siege.tide
                        ? "High Water"
                        : world.siege.convoy
                            ? "Winter Road"
                            : "Before Nightfall") +
                        " · Mill " +
                        world.siege.millHP +
                        "/4"
                    : "",
                world.frost
                    ? [1, 2, 4].filter((n) => n & (world.frost?.lanterns ?? 0)).length +
                        "/3 lanterns"
                    : "",
                clocks.get(world)?.paused ? "Paused" : "",
                world.workers.length + " workers",
                world.sites.length + " sites",
                jobs ? jobs + (jobs === 1 ? " project" : " projects") : "",
                gaps ? gaps + (gaps === 1 ? " breach" : " breaches") : "",
                damaged
                    ? damaged + " damaged"
                    : shut
                        ? shut + (shut === 1 ? " closed gate" : " closed gates")
                        : "",
            ]
                .filter(Boolean)
                .join(" · ");
            detail.append(text);
        }
        row.append(detail);
        if (world) {
            const button = document.createElement("button");
            button.textContent = "Open";
            button.setAttribute("aria-label", "Open " + label + " · " + stamp(world));
            button.onclick = () => load(world);
            row.append(button);
        }
        parent.append(row);
    }
}
