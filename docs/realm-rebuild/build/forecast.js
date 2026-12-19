import { complete, edge, gateCrew, hz, step, labels, previewGate, } from "./sim.js";
import { destination } from "./itinerary.js";
export const horizon = 15 * hz;
const lane = (h, p) => h.vertical
    ? p.x === h.x && Math.abs(p.z - h.z) < 2
    : p.z === h.z && Math.abs(p.x - h.x) < 2;
const position = (w) => ({ x: w.x / 5, z: w.z / 5 });
// Measure the current assignment only. Both branches run real ticks including
// pending closures, cart clearance, staggered steps, paving and dispatch.
function branch(s, h, workers, close) {
    const trial = structuredClone(s);
    const gate = trial.sites.find((a) => a.id === h.id);
    const byId = new Map(trial.workers.map((w) => [w.id, w]));
    const legs = workers.map((w) => ({
        path: [position(w)],
        via: [],
        ticks: 0,
        state: "moving",
    }));
    let shut = 0;
    const passages = trial.sites.filter(edge);
    for (let i = 1; i <= horizon && !trial.siege?.result; i++) {
        const error = step(trial, close && i === 1
            ? { type: "closeWhenClear", id: h.id, tick: trial.tick }
            : undefined);
        if (error)
            throw Error(error);
        if (!gate.open && !shut)
            shut = i;
        let active = false;
        for (const [index, initial] of workers.entries()) {
            const w = byId.get(initial.id);
            const leg = legs[index];
            if (leg.state === "arrived" || leg.state === "reassigned")
                continue;
            const p = position(w), last = leg.path.at(-1);
            if (p.x !== last.x || p.z !== last.z) {
                leg.path.push(p);
                for (const site of passages)
                    if (lane(site, p) && !leg.via.includes(site.id))
                        leg.via.push(site.id);
            }
            leg.ticks = i;
            if (w.job !== initial.job || w.phase !== initial.phase) {
                leg.endPhase = w.phase;
                const end = initial.path.at(-1);
                leg.state = end.x === p.x && end.z === p.z ? "arrived" : "reassigned";
            }
            else {
                active = true;
                leg.state = w.blocked ? "stopped" : "moving";
            }
        }
        if (!active && (!close || shut))
            break;
    }
    return { legs, shut };
}
export function forecast(s, h) {
    if (h.kind !== "gate" ||
        !h.hp ||
        !h.open ||
        h.closing ||
        !complete(h) ||
        !s.sites.includes(h))
        return;
    const crew = gateCrew(s, h);
    const workers = s.workers.filter((w) => !crew.includes(w) && w.path.some((p) => lane(h, p)));
    const normal = branch(s, h, workers, false);
    const change = branch(s, h, workers, true);
    const access = previewGate(s, h);
    const trips = workers.map((w, i) => {
        const open = normal.legs[i], closed = change.legs[i];
        // Accept another entrance at the same workplace when the next work
        // phase confirms the same handoff. A recall on the way home is different.
        if (open.state === "arrived" &&
            closed.state === "reassigned" &&
            open.endPhase === closed.endPhase &&
            w.job &&
            open.endPhase !== "Idle" &&
            open.endPhase !== "Returning")
            closed.state = "arrived";
        const site = s.sites.find((a) => a.id === w.job);
        const goal = destination(w) ||
            (w.phase === "Going home"
                ? "Home"
                : site
                    ? labels[site.kind] + " #" + site.id
                    : w.phase);
        const delay = open.state === "arrived" && closed.state === "arrived"
            ? closed.ticks - open.ticks
            : undefined;
        return {
            id: w.id,
            name: w.name,
            phase: w.phase,
            job: w.job,
            goal,
            open,
            closed,
            delay,
        };
    });
    return {
        tick: s.tick,
        id: h.id,
        shut: change.shut,
        crew: crew.map((w) => w.name),
        trips,
        queued: s.sites.some((a) => a.closing),
        sites: access.sites.length,
        workers: access.workers().length,
        bridge: access.bridge,
    };
}
const mint = "#84f5d8", amber = "#ffcc70";
function diagram(s, h, t) {
    const elements = [];
    const dot = (p, r, color) => elements.push(`<circle cx="${p.x}" cy="${p.z}" r="${r}" fill="${color}"/>`);
    const all = [
        h,
        ...(t ? [...t.open.path, ...t.closed.path] : s.sites),
    ];
    const xs = all.map((p) => p.x), zs = all.map((p) => p.z);
    const x = Math.min(...xs), z = Math.min(...zs);
    const w = Math.max(18, Math.max(...xs) - x + 11, (Math.max(...zs) - z + 9) * 1.7);
    const view = [
        (x + Math.max(...xs) - w) / 2,
        (z + Math.max(...zs) - w / 1.7) / 2,
        w,
        w / 1.7,
    ];
    for (const a of s.sites) {
        if (!edge(a)) {
            elements.push(`<rect x="${a.x - 1.72}" y="${a.z - 1.72}" width="3.44" height="3.44" rx=".48" fill="${a.id === t?.job ? "#937750" : "#39514b"}"/>`);
            continue;
        }
        const dx = a.vertical ? 0 : 3, dz = a.vertical ? 3 : 0;
        elements.push(`<path d="M${a.x - dx} ${a.z - dz}l${dx * 2} ${dz * 2}" stroke="#927f64" stroke-width=".49"/>`);
        if (a.kind === "gate" || !a.hp)
            dot(a, 0.8, a === h ? "#ff8a64" : a.open || !a.hp ? "#d3cdb6" : "#693f36");
    }
    if (t) {
        const width = w / 80;
        for (const [leg, color] of [
            [t.open, mint],
            [t.closed, amber],
        ]) {
            const line = leg.path.map((p) => p.x + " " + p.z).join(" ");
            elements.push(`<polyline points="${line}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${leg === t.closed ? 'stroke-dasharray="' + width * 1.6 + " " + width * 2 + '"' : ""}/>`);
            dot(leg.path.at(-1), width * 1.28, color);
        }
        dot(t.open.path[0], width * 1.76, "#fff6df");
        dot(t.open.path[0], width * 0.87, "#243632");
    }
    elements.push(`<circle cx="${h.x}" cy="${h.z}" r="1.36" fill="none" stroke="#ff9872" stroke-width=".3"/>`);
    return { view: view.join(" "), svg: elements.join("") };
}
export const seconds = (ticks) => (ticks / hz).toFixed(2).replace(/0$/, "") + " s";
function summary(leg) {
    return leg.state === "arrived"
        ? seconds(leg.ticks)
        : leg.state === "moving"
            ? "Still traveling"
            : leg.state === "stopped"
                ? "Blocked"
                : "Trip changed";
}
export class ForecastBook {
    dialog = document.querySelector("#forecastBook");
    open(s, h, commit) {
        const r = forecast(s, h);
        if (!r)
            return;
        const el = (id) => document.getElementById(id);
        const set = (id, t) => (el(id).textContent = t);
        const select = el("tripList");
        const map = el("forkMap");
        set("forkTitle", "Close gate #" + h.id + "?");
        set("forkCrew", r.crew.length
            ? "Waiting for " +
                r.crew.join(", ") +
                (r.shut ? " · " + seconds(r.shut) : "")
            : "Gate clear");
        const losses = [
            r.sites ? r.sites + (r.sites === 1 ? " site" : " sites") : "",
            r.workers ? r.workers + (r.workers === 1 ? " worker" : " workers") : "",
            r.bridge ? "bridge" : "",
        ].filter(Boolean);
        set("forkLoss", (r.queued ? "After pending closures · " : "") +
            (losses.length
                ? "Cuts off " + losses.join(", ")
                : "No further loss of mill access"));
        el("forkLoss").classList.toggle("danger", !!losses.length);
        select.hidden = !r.trips.length;
        select.replaceChildren(...r.trips.map((t) => new Option(t.name + " → " + t.goal, String(t.id))));
        const show = () => {
            const t = r.trips[select.selectedIndex];
            const d = diagram(s, h, t);
            map.setAttribute("viewBox", d.view);
            map.innerHTML = d.svg;
            set("forkResult", !t
                ? "No other worker is headed through now"
                : t.delay === undefined
                    ? t.phase
                    : t.delay === 0
                        ? "Same travel time"
                        : seconds(Math.abs(t.delay)) +
                            (t.delay > 0 ? " longer" : " faster"));
            el("forkTimes").hidden = !t;
            if (t) {
                set("forkOpen", "Open · " + summary(t.open));
                set("forkClosed", "Closing · " + summary(t.closed));
                const via = t.closed.via.filter((id) => id !== h.id);
                set("forkVia", via.length
                    ? "Via " + via.map((id) => "#" + id).join(" → ")
                    : t.closed.via.includes(h.id)
                        ? "Clears this gate"
                        : "");
            }
            set("forkCommit", t ? "Close & follow " + t.name : "Close gate");
            el("forkCommit").onclick = () => {
                this.dialog.close();
                commit(r, t);
            };
        };
        select.onchange = show;
        show();
        this.dialog.dataset.tick = String(r.tick);
        this.dialog.showModal();
        this.dialog.scrollTop = 0;
    }
}
