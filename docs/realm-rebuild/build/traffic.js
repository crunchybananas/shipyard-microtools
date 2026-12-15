import { complete, edge } from "./sim.js";
// Annotate only actual journeys through this section or its bypass.
// A path can change a few steps after the door closes at a cell boundary.
export function crossings(s, gate, around) {
    const inOpening = (p, h) => h.vertical
        ? p.x === h.x && Math.abs(p.z - h.z) < 2
        : p.z === h.z && Math.abs(p.x - h.x) < 2;
    const onSection = (p) => inOpening(p, gate);
    // A route forecast chooses one cell across a three-cell opening.
    // Include all lanes of every alternate gate or breach on that detour.
    const bypass = new Set();
    const key = (p) => p.x + 64 * p.z;
    for (const p of around)
        if (gate.vertical ? p.x === gate.x : p.z === gate.z)
            bypass.add(key(p));
    for (const h of s.sites) {
        if (h === gate ||
            !edge(h) ||
            !complete(h) ||
            (h.hp && !(h.kind === "gate" && h.open)))
            continue;
        if (!around.some((p) => inOpening(p, h)))
            continue;
        for (const d of [-1, 0, 1])
            bypass.add(key(h) + d * (h.vertical ? 64 : 1));
    }
    const onRoute = (p) => onSection(p) || bypass.has(key(p));
    return s.workers.flatMap((w, index) => {
        const end = w.path.findIndex(onRoute);
        if (end < 0)
            return [];
        return [
            { index, path: w.path.slice(0, end + 1), direct: onSection(w.path[end]) },
        ];
    });
}
// Keep the selected section and exits on the bypass distinct from worker
// labels. Pin the roof in plan views and leave the close-up unobstructed.
export function gatePins(layer, selected, exits, project, labelTop = 0) {
    const small = labelTop > 0 && innerHeight <= 500;
    layer.classList.toggle("compact", small);
    const tags = [];
    if (selected)
        for (const h of [selected, ...exits]) {
            if (h.hp && h.kind !== "gate")
                continue;
            const p = project(h.x, h.z, h.hp ? 5.45 : 1.3);
            if (p.scale <= 0 ||
                p.x < 0 ||
                p.x > innerWidth ||
                p.y < 0 ||
                p.y > innerHeight)
                continue;
            const half = small ? 12 : 43;
            let x = Math.max(half + 5, Math.min(innerWidth - half - 5, p.x));
            const lane = project(h.x, h.z, 0.12);
            let y = Math.min(p.y - 20, lane.y - lane.scale * 1.36 - 24);
            const collides = () => tags.some(([u, v]) => Math.abs(u - x) < half * 2 + 8 && Math.abs(v - y) < 32);
            if (small) {
                y = Math.max(labelTop, p.y - 13);
                if (collides())
                    x += p.x < innerWidth / 2 ? -32 : 32;
                if (x < half || x > innerWidth - half) {
                    x = Math.max(half + 5, Math.min(innerWidth - half - 5, p.x));
                    y += 33;
                }
            }
            else if (collides())
                y -= 34;
            if (y < 14 || collides())
                continue;
            let tag = layer.children[tags.length];
            if (!tag) {
                tag = document.createElement("span");
                layer.append(tag);
            }
            tags.push([x, y]);
            const state = !h.hp
                ? "Breached"
                : h.closing
                    ? "Closing"
                    : h.swing !== undefined
                        ? h.open
                            ? "Opening"
                            : "Closing"
                        : h.open
                            ? "Open"
                            : "Closed";
            if (tag.dataset.state !== state) {
                tag.dataset.state = state;
                const symbol = !h.hp
                    ? "M2 3v10h4l-2-4 2-3-2-3zM14 3v10h-4l2-4-2-3 2-3z"
                    : h.closing || h.swing !== undefined
                        ? "M3 2h10M3 14h10M4 2v3l8 6v3M12 2v3l-8 6v3"
                        : h.open
                            ? "M2 2v12l3-3V5zM14 2v12l-3-3V5zM8 13V3m-2 2 2-2 2 2"
                            : "M2 6h12v8H2zM5 6V4a3 3 0 016 0v2M8 9v2";
                tag.innerHTML =
                    '<svg viewBox="0 0 16 16"><path d="' + symbol + '"/></svg>' + state;
            }
            tag.toggleAttribute("data-focus", h === selected);
            tag.style.transform =
                "translate(" +
                    Math.round(x - half) +
                    "px," +
                    Math.round(y - 12) +
                    "px)";
        }
    while (layer.childElementCount > tags.length)
        layer.lastChild.remove();
    return tags;
}
// Hold the current traveller through a reroute and for a short time after
// crossing. Prefer a delivery over an empty return. Ties use crew order.
export function leadTraveller(s, group, last, grace) {
    const laden = (i) => {
        const w = s.workers[i];
        return !!(w.cargo || w.payment || w.timber || w.stone);
    };
    const hasLoad = group.some((r) => laden(r.index));
    if (last >= 0 &&
        s.workers[last] &&
        grace &&
        (!hasLoad || (laden(last) && group.some((r) => r.index === last))))
        return last;
    return group.find((r) => laden(r.index) === hasLoad)?.index ?? -1;
}
export class Traffic {
    layer;
    lead = -1;
    get worker() {
        return this.world?.workers[this.lead];
    }
    marks = new Map();
    world;
    selected = 0;
    dispatch = false;
    constructor(layer) {
        this.layer = layer;
    }
    clear() {
        if (!this.world)
            return;
        this.layer.replaceChildren();
        this.world = undefined;
        this.marks.clear();
        this.lead = -1;
    }
    draw(s, gate, around, people, project, reserved = [], dispatchOnly = false, preferred = [], labelTop = 0) {
        if (this.world !== s || gate.id !== this.selected)
            this.clear();
        this.world = s;
        this.selected = gate.id;
        // Outside Traffic, mark only workers the player explicitly dispatched.
        // Keep their whole planned approach visible until the route is finished.
        if (dispatchOnly || this.dispatch)
            this.marks.clear();
        this.dispatch = dispatchOnly;
        const group = dispatchOnly
            ? s.workers.flatMap((w, index) => w.job === gate.id &&
                ["Approaching", "Crossing", "Crossing out"].includes(w.phase)
                ? [
                    {
                        index,
                        path: w.path,
                        direct: !gate.hp || (gate.kind === "gate" && gate.open),
                    },
                ]
                : [])
            : crossings(s, gate, around);
        const routes = new Map(group.map((r) => [r.index, r.path]));
        for (const { index, direct } of group)
            this.marks.set(index, { until: s.tick + 28, direct });
        const tags = [];
        const until = this.marks.get(this.lead)?.until ?? -1;
        // When a worker changes course, follow that trip before unrelated
        // traffic on the same bypass. Keep the usual loaded-trip tie breaker.
        const reported = group.filter((r) => preferred.includes(s.workers[r.index].id));
        this.lead = leadTraveller(s, reported.length ? reported : group, this.lead, until >= s.tick &&
            (!reported.length || reported.some((r) => r.index === this.lead)));
        const ns = "http://www.w3.org/2000/svg";
        if (!this.layer.firstChild)
            this.layer.innerHTML = "<g></g><g></g>";
        const [lines, names] = this.layer.children;
        let count = 0;
        for (const [i, { until, direct }] of this.marks) {
            if (s.tick > until) {
                this.marks.delete(i);
                continue;
            }
            const pos = people[i], w = s.workers[i];
            const p = project(pos.x, pos.z, 0.9);
            if (p.scale <= 0 ||
                p.x < 0 ||
                p.x > innerWidth ||
                p.y < 0 ||
                p.y > innerHeight)
                continue;
            let g = lines.children[count++];
            if (!g) {
                g = document.createElementNS(ns, "g");
                g.innerHTML =
                    '<path stroke="#11231ff0" stroke-width="5" fill="none"/><path stroke-width="2.5" fill="none" stroke-dasharray="5 4"/><line stroke-width="1.5"/><circle r="4" stroke="#11231f" stroke-width="2"/><g><rect x="-31" y="-10" width="62" height="20" rx="8" fill="#11231ff5"/><text text-anchor="middle" y="4" fill="#fff5da" stroke="none" style="font:600 12px system-ui"></text></g>';
                names.append(g.lastElementChild);
                lines.append(g);
            }
            const [base, trail, line, dot] = g.children;
            const tag = names.children[count - 1];
            const color = direct ? "#78ffe0" : "#ffce63";
            const x = Math.max(34, Math.min(innerWidth - 34, p.x));
            let y = p.y - Math.min(66, Math.max(27, 1.06 * p.scale));
            while (tags.some(([u, v]) => Math.abs(x - u) < 65 && Math.abs(y - v) < 23) ||
                reserved.some(([u, v]) => Math.abs(x - u) < 80 && Math.abs(y - v) < 28))
                y -= 23;
            if (labelTop && y < labelTop) {
                y = Math.max(labelTop, p.y + 24);
                while (reserved.some(([u, v]) => Math.abs(x - u) < (innerHeight <= 500 ? 49 : 80) &&
                    Math.abs(y - v) < 28))
                    y += 28;
            }
            const main = i === this.lead;
            if (main)
                tags.push([x, y]);
            const opacity = Math.min(1, (until + 1 - s.tick) / 14);
            const route = main ? (routes.get(i) ?? []) : [];
            g.setAttribute("data-worker", w.name);
            g.setAttribute("data-route", direct ? "through" : "around");
            g.setAttribute("opacity", String(main ? opacity : opacity * 0.78));
            tag.setAttribute("opacity", String(opacity));
            tag.setAttribute("display", main ? "inline" : "none");
            line.setAttribute("display", main ? "inline" : "none");
            trail.setAttribute("class", "flow");
            base.setAttribute("stroke-width", "3.8");
            trail.setAttribute("stroke-width", "1.9");
            dot.setAttribute("r", main ? "4" : "3");
            let d = "M" + p.x + " " + p.y;
            for (const q of route) {
                const a = project(q.x, q.z, 0.12);
                if (a.scale <= 0)
                    break;
                d += "L" + a.x + " " + a.y;
            }
            for (const a of [base, trail])
                a.setAttribute("d", d);
            g.setAttribute("stroke", color);
            tag.setAttribute("stroke", color);
            dot.setAttribute("fill", color);
            dot.setAttribute("cx", String(p.x));
            dot.setAttribute("cy", String(p.y));
            line.setAttribute("x1", String(p.x));
            line.setAttribute("x2", String(x));
            line.setAttribute("y1", String(p.y));
            line.setAttribute("y2", String(y));
            tag.setAttribute("transform", "translate(" + x + "," + y + ")");
            if (tag.lastElementChild.textContent !== w.name)
                tag.lastElementChild.textContent = w.name;
        }
        while (lines.childElementCount > count) {
            lines.lastChild.remove();
            names.lastChild.remove();
        }
    }
}
