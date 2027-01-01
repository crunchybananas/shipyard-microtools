import { councilLine } from "./trace.js";
import { sluice } from "./tide.js";
import { line, reason, edge, complete, strength, } from "./sim.js";
import { forecastApproach } from "./assault.js";
import { range } from "./siege.js";
const host = document.getElementById("defencePins");
const list = document.getElementById("muster");
const touches = (h, p) => h.vertical
    ? p.x === h.x && Math.abs(h.z - p.z) < 2
    : p.z === h.z && Math.abs(h.x - p.x) < 2;
const direction = (h) => h.id === 1
    ? "Mill"
    : (h.z <= -9
        ? "North "
        : h.x <= -9 && h.vertical
            ? "West "
            : h.vertical
                ? "East "
                : "South ") + h.kind;
// Label the first crossing on each approach using the raiders' own path
// search. A proposed curtain is only an editable plan, never a free wall.
export function muster(s, entries, choose, preview) {
    const d = s.siege;
    const sections = s.sites
        .filter((h) => h.id === 1 || (edge(h) && (complete(h) || h.repair)))
        .sort((a, b) => a.hp - b.hp || a.id - b.id);
    const fronts = new Map();
    const gaps = [];
    for (const entry of entries) {
        const side = entry.z < -10 ? "Bridge" : entry.x > 20 ? "East" : "South";
        const path = forecastApproach(s, entry);
        const crossing = path
            .map((p) => s.sites.find((h) => edge(h) && touches(h, p)))
            .find((h) => !!h);
        if (crossing && (complete(crossing) || crossing.repair)) {
            fronts.set(crossing.id, [...(fronts.get(crossing.id) ?? []), side]);
            continue;
        }
        const gap = document.createElement("button");
        const label = document.createElement("span");
        if (crossing) {
            gap.textContent = side + " · Building";
            label.textContent = "See #" + crossing.id;
            gap.onclick = () => choose(crossing.id);
        }
        else {
            const east = side === "East";
            const seed = {
                kind: "wall",
                x: east ? 3 : -12,
                z: east ? -6 : side === "South" ? 3 : -9,
                vertical: east,
            };
            const parts = line(seed, 3);
            const start = parts.every((h) => !reason(s, h))
                ? seed
                : parts.find((h) => !reason(s, h) && path.some((p) => touches(h, p)));
            const count = start === seed ? 3 : 1;
            gap.textContent = side + " · Exposed";
            if (start) {
                gap.dataset.plan = side;
                const draft = councilLine(s, start, count);
                const gate = draft.draft.sections.some((h) => h.kind === "gate");
                label.textContent =
                    "Plan " +
                        (gate
                            ? count === 3
                                ? "2 + gate"
                                : "gate"
                            : count === 3
                                ? "3 walls"
                                : "wall");
                gap.onclick = () => preview(draft);
            }
            else {
                label.textContent = "Guard mill";
                gap.onclick = () => choose(1);
            }
        }
        gap.append(label);
        gap.dataset.front = side;
        gaps.push(gap);
    }
    sections.sort((a, b) => Number(fronts.has(b.id)) - Number(fronts.has(a.id)));
    list.replaceChildren(...gaps, ...sections.map((h) => {
        const b = document.createElement("button");
        const g = d.guards.find((g) => g.site === h.id);
        const worker = g ? s.workers[g.worker - 1] : null;
        const label = document.createElement("span");
        label.textContent = h.repair
            ? "Rebuilding"
            : !h.hp
                ? "Breach · Repair"
                : (worker ? worker.name + " · " : "") +
                    (h.open ? "Open · " : "") +
                    range(h) +
                    " m";
        const paths = fronts.get(h.id);
        if (paths)
            b.dataset.front = paths.join(" + ");
        b.textContent =
            (d.tide && sluice(h) && h.kind === "gate"
                ? h.x === 0
                    ? "East sluice"
                    : "West sluice"
                : d.tide && h.id === 3
                    ? "Bell gate"
                    : paths
                        ? paths.join(" + ") + " → " + h.kind
                        : direction(h)) + (h.id === 1 ? "" : " #" + h.id);
        b.dataset.site = String(h.id);
        b.append(label);
        b.toggleAttribute("data-broken", !h.hp);
        b.toggleAttribute("data-guard", !!worker);
        b.onclick = () => choose(h.id);
        return b;
    }));
}
// Name the first crossing on each approach, plus any damage. Keep a stable
// button for the entire pointer gesture even during a zoom or a strike.
export class PostPins {
    select;
    controls = new Map();
    constructor(select) {
        this.select = select;
    }
    clear() {
        if (this.controls.size) {
            host.replaceChildren();
            this.controls.clear();
        }
    }
    draw(s, paths, project) {
        const d = s.siege;
        const posts = s.sites.filter((h) => edge(h) && (complete(h) || h.repair));
        const threats = new Set();
        for (const line of paths) {
            for (const p of line) {
                const h = posts.find((h) => touches(h, p));
                if (h) {
                    threats.add(h.id);
                    break;
                }
            }
        }
        for (const f of d.foes)
            if (f.target)
                threats.add(f.target);
        const shown = new Set();
        const arr = posts
            .filter((h) => threats.has(h.id) || h.hp < strength(h))
            .sort((a, b) => a.hp - b.hp || a.id - b.id);
        const occupied = [];
        const phone = innerWidth <= 600;
        const guide = document
            .getElementById("firstSteps")
            .getBoundingClientRect();
        const edgeY = host.nextElementSibling.getBoundingClientRect().bottom;
        for (const h of arr) {
            const p = project(h.x, h.z, !h.hp ? 1.9 : h.kind === "gate" ? 6.2 : 3.05);
            const x = Math.round(p.x);
            let z = Math.round(p.y) - 24;
            const lower = innerHeight - (innerHeight < 500 ? 98 : 153);
            const upper = Math.max(phone ? 195 : 0, edgeY + 18);
            if (p.scale <= 0 ||
                x < 44 ||
                x > innerWidth - 44 ||
                z < upper - 75 ||
                z > lower)
                continue;
            // Keep the action close to its own post and clear of the step panel.
            const minY = guide.width && x < guide.right + 48
                ? Math.max(upper, guide.bottom + 20)
                : upper;
            z = Math.max(z, minY);
            if (occupied.some((a) => Math.abs(a.x - x) < 94 && Math.abs(a.z - z) < 35))
                z += 36;
            if (z > lower ||
                z > p.y + 65 ||
                occupied.some((a) => Math.abs(a.x - x) < 94 && Math.abs(a.z - z) < 35))
                continue;
            occupied.push({ x, z });
            let btn = this.controls.get(h.id);
            if (!btn) {
                btn = document.createElement("button");
                btn.dataset.site = String(h.id);
                btn.onclick = () => this.select(h.id);
                this.controls.set(h.id, btn);
                host.append(btn);
            }
            const watch = d.guards.find((g) => g.site === h.id);
            const line = h.repair
                ? "Rebuilding"
                : !h.hp
                    ? "Breach"
                    : h.hp < strength(h)
                        ? "Damaged"
                        : h.open
                            ? d.tide && sluice(h)
                                ? "Sluice #" + h.id
                                : d.tide && h.id === 3
                                    ? "Bell gate #3"
                                    : "Gate open"
                            : watch
                                ? s.workers[watch.worker - 1].phase === "On watch"
                                    ? "Guarded"
                                    : "En route"
                                : h.kind === "gate"
                                    ? "Gate shut"
                                    : "Defend";
            if (btn.textContent !== line)
                btn.textContent = line;
            btn.toggleAttribute("data-below", z > p.y + 5);
            btn.title = direction(h) + " #" + h.id + " · " + line;
            btn.toggleAttribute("data-broken", !h.hp && !h.repair);
            btn.toggleAttribute("data-guard", !!watch && !!h.hp);
            btn.style.transform =
                "translate(calc(" + x + "px - 50%), calc(" + z + "px - 50%))";
            shown.add(h.id);
            if (shown.size >= 5)
                break;
        }
        for (const [id, b] of this.controls)
            if (!shown.has(id)) {
                b.remove();
                this.controls.delete(id);
            }
    }
}
