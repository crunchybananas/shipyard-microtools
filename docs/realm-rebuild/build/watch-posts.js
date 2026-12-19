import { edge, complete, strength, } from "./sim.js";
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
export function muster(s, choose) {
    const d = s.siege;
    const sections = s.sites
        .filter((h) => h.id === 1 || (edge(h) && (complete(h) || h.repair)))
        .sort((a, b) => a.hp - b.hp || a.id - b.id);
    list.replaceChildren(...sections.map((h) => {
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
        b.textContent = direction(h) + (h.id === 1 ? "" : " #" + h.id);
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
        for (const h of arr) {
            const p = project(h.x, h.z, !h.hp ? 1.9 : h.kind === "gate" ? 6.2 : 3.05);
            const x = Math.round(p.x);
            let z = Math.round(p.y) - 24;
            if (p.scale <= 0 ||
                x < 42 ||
                x > innerWidth - 42 ||
                z < (phone ? 212 : innerHeight < 500 ? 100 : 139) ||
                z > innerHeight - (innerHeight < 500 ? 98 : 153))
                continue;
            if (occupied.some((a) => Math.abs(a.x - x) < 79 && Math.abs(a.z - z) < 34))
                z -= 35;
            if (occupied.some((a) => Math.abs(a.x - x) < 79 && Math.abs(a.z - z) < 34))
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
                            ? "Gate open"
                            : watch
                                ? s.workers[watch.worker - 1].phase === "On watch"
                                    ? "Guarded"
                                    : "En route"
                                : h.kind === "gate"
                                    ? "Gate shut"
                                    : "Defend";
            if (btn.textContent !== line)
                btn.textContent = line;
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
