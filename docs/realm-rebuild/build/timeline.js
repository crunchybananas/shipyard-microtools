import { claimed, hz, projectDue, reachable, step } from "./sim.js";
import { projectTitle } from "./projects.js";
import { seconds } from "./forecast.js";
export const windowTicks = 45 * hz;
// Follow only work already on the books. A pending upgrade can share a site
// with a courier until the crossing or the last trade clears.
export function timeline(s, next = 0) {
    const trial = structuredClone(s);
    const rows = trial.sites
        .filter(projectDue)
        .map((h) => ({ h, line: { id: h.id, title: projectTitle(h) } }));
    let left = rows.length;
    for (let t = 0; t <= windowTicks && left; t++) {
        if (trial.siege?.result) {
            for (const { line } of rows)
                if (!line.finish)
                    line.reason = "Scenario ends first";
            break;
        }
        if (t) {
            const err = step(trial, t === 1 && next
                ? { type: "schedule", id: next, tick: trial.tick, schedule: "Next" }
                : undefined);
            if (err)
                throw Error(err);
        }
        for (const { h, line } of rows) {
            if (line.finish)
                continue;
            if (!projectDue(h)) {
                line.finish = t;
                left--;
                continue;
            }
            const w = trial.workers.find((w) => w.job === h.id && w.phase !== "Clearing" && w.phase !== "Returning");
            if (w && !h.request && h.bakery !== "ordered") {
                line.start ??= t;
                line.worker = w.name;
                line.material = h.upgrade
                    ? "Stone"
                    : w.source
                        ? "Yard " + w.source
                        : (line.material ??
                            (w.timber || w.phase === "Building" ? "Timber" : "Mill"));
            }
            if (t === windowTicks)
                line.reason =
                    h.schedule === "Hold"
                        ? "On hold"
                        : w?.blocked || !reachable(trial, h)
                            ? "No route"
                            : h.request === "Stone" && !trial.stone
                                ? "Needs stone"
                                : w
                                    ? "Still working"
                                    : "Awaiting crew";
        }
    }
    return rows
        .map((r) => r.line)
        .sort((a, b) => (a.finish ?? Infinity) - (b.finish ?? Infinity) || a.id - b.id);
}
export class ProjectBook {
    dialog = document.querySelector("#projectBook");
    open(s, commit) {
        const tick = s.tick;
        const choice = this.dialog.querySelector("select");
        const rows = document.getElementById("timeRows");
        const total = document.getElementById("timeTotal");
        const submit = this.dialog.querySelector("#timeApply");
        const base = timeline(s);
        const options = s.sites.filter((h) => projectDue(h) && !claimed(s, h) && h.schedule !== "Next");
        choice.replaceChildren(new Option("Current order", "0"));
        for (const h of options)
            choice.add(new Option("Next · " +
                projectTitle(h) +
                (h.schedule === "Hold" ? " (resume)" : ""), String(h.id)));
        choice.disabled = !options.length;
        const render = () => {
            const id = Number(choice.value);
            submit.disabled = !id;
            const view = id ? timeline(s, id) : base;
            const done = view.filter((r) => r.finish).length;
            const stone = view.filter((r) => r.reason === "Needs stone").length;
            const report = (r) => (r.finish ? seconds(r.finish) : r.reason);
            const chosen = view.find((r) => r.id === id);
            total.textContent =
                done +
                    " of " +
                    view.length +
                    " due" +
                    (stone ? " · " + stone + " need stone" : "") +
                    (chosen
                        ? " · " +
                            report(base.find((r) => r.id === id)) +
                            " → " +
                            report(chosen)
                        : "");
            rows.replaceChildren();
            for (const r of view) {
                const old = base.find((a) => a.id === r.id);
                const div = document.createElement("div");
                div.dataset.site = String(r.id);
                div.dataset.finish = String(r.finish ?? 0);
                if (id === r.id)
                    div.className = "picked";
                const name = document.createElement("strong");
                name.textContent = r.title;
                const crew = document.createElement("span");
                crew.textContent = r.worker ? [r.worker, r.material].join(" · ") : "";
                const time = document.createElement("b");
                time.textContent = report(r);
                if (r.finish !== old.finish) {
                    const change = document.createElement("span");
                    change.textContent = old.finish
                        ? "was " + report(old)
                        : "was over 45 s";
                    time.append(change);
                    time.className =
                        (r.finish ?? Infinity) < (old.finish ?? Infinity)
                            ? "sooner"
                            : "later";
                }
                const track = document.createElement("i");
                if (r.start !== undefined) {
                    const bar = document.createElement("i");
                    bar.style.left = (100 * r.start) / windowTicks + "%";
                    bar.style.width =
                        (100 * ((r.finish ?? windowTicks) - r.start)) / windowTicks + "%";
                    track.append(bar);
                }
                div.append(name, time, crew, track);
                rows.append(div);
            }
            rows.scrollTop = 0;
        };
        choice.onchange = render;
        submit.onclick = () => {
            const id = Number(choice.value);
            if (id) {
                this.dialog.close();
                commit(tick, id);
            }
        };
        this.dialog.dataset.tick = String(tick);
        render();
        this.dialog.showModal();
        this.dialog.scrollTop = rows.scrollTop = 0;
    }
}
