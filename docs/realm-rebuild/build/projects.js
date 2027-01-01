import { projectDue, duration, labels, reachable, schedules, } from "./sim.js";
// The list follows site order so rows remain stable while crews take jobs.
// The single Next choice is also shown beside the work order summary.
export function projectTitle(h) {
    const kind = h.bakery
        ? "Bakehouse"
        : h.upgrade || h.request === "Stone"
            ? "Stone " + labels[h.kind].toLowerCase()
            : h.fittingGate
                ? "Fit gate"
                : h.repair || h.request === "Repair"
                    ? "Repair " + labels[h.kind].toLowerCase()
                    : h.lodge
                        ? "Guild lodge"
                        : labels[h.kind];
    return kind + " · " + h.id;
}
export function workList(container, icons, visit, issue, estimate) {
    const forecast = document.createElement("button");
    forecast.id = "projectTimes";
    forecast.textContent = "Estimate";
    forecast.onclick = estimate;
    const head = document.createElement("div");
    head.id = "workHead";
    const summary = document.createElement("p");
    summary.id = "workSummary";
    const list = document.createElement("div");
    list.id = "workList";
    head.append(summary, forecast);
    container.replaceChildren(head, list);
    const rows = new Map();
    let tick = -1;
    return (s) => {
        if (tick === s.tick)
            return;
        tick = s.tick;
        let active = 0, blocked = 0, held = 0, ready = 0;
        for (const h of s.sites) {
            if (!projectDue(h)) {
                rows.get(h.id)?.remove();
                rows.delete(h.id);
                continue;
            }
            let row = rows.get(h.id);
            if (!row) {
                row = document.createElement("div");
                row.className = "project";
                row.id = "project" + h.id;
                const icon = new Image();
                icon.src = icons[h.fittingGate ? "gate" : h.kind];
                icon.alt = "";
                const name = document.createElement("div");
                name.textContent = projectTitle(h);
                name.append(document.createElement("span"), document.createElement("progress"));
                const meter = name.querySelector("progress");
                meter.max = duration;
                meter.setAttribute("aria-label", projectTitle(h));
                const select = document.createElement("select");
                select.setAttribute("aria-label", "Schedule " + projectTitle(h));
                for (const value of schedules)
                    select.add(new Option(value, value));
                select.onchange = () => issue(h.id, select.value);
                const show = document.createElement("button");
                show.textContent = "View";
                show.setAttribute("aria-label", "View " + projectTitle(h));
                show.onclick = () => visit(h);
                row.append(icon, name, select, show);
                rows.set(h.id, row);
                list.append(row);
            }
            const worker = s.workers.find((w) => w.job === h.id && w.phase !== "Clearing");
            const off = !reachable(s, h);
            const missingStone = h.request === "Stone" && !s.stone;
            const stopped = h.schedule === "Hold";
            if (stopped)
                held++;
            else if (off || worker?.blocked || missingStone)
                blocked++;
            else if (worker && !h.request)
                active++;
            else
                ready++;
            const desc = worker && h.request
                ? "Waiting for crossing"
                : worker && h.bakery === "ordered"
                    ? "Finishing current trade"
                    : worker
                        ? worker.name +
                            " · " +
                            (worker.blocked ? "Blocked" : worker.phase)
                        : stopped
                            ? "On hold"
                            : off
                                ? "No route to mill"
                                : missingStone
                                    ? "Waiting for stone"
                                    : h.schedule === "Next"
                                        ? "Next available crew"
                                        : "Queued";
            const state = row.querySelector("span");
            if (state.textContent !== desc)
                state.textContent = desc;
            const status = stopped
                ? "hold"
                : off || worker?.blocked || missingStone
                    ? "blocked"
                    : worker && !h.request
                        ? "active"
                        : h.schedule === "Next"
                            ? "next"
                            : "queue";
            if (row.dataset.state !== status)
                row.dataset.state = status;
            const progress = row.querySelector("progress");
            const done = h.request || h.bakery === "ordered" ? 0 : h.work;
            if (progress.value !== done)
                progress.value = done;
            progress.hidden = !done;
            const select = row.querySelector("select");
            select.hidden = !!worker;
            if (select.value !== (h.schedule ?? "Normal"))
                select.value = h.schedule ?? "Normal";
        }
        forecast.hidden = !rows.size;
        const parts = [active + " active", ready + " waiting"];
        if (blocked)
            parts.push(blocked + " blocked");
        if (held)
            parts.push(held + " held");
        const next = s.sites.find((h) => h.schedule === "Next");
        if (next)
            parts.push("Next · " + projectTitle(next));
        const title = rows.size ? parts.join("  /  ") : "No construction queued";
        if (summary.textContent !== title)
            summary.textContent = title;
    };
}
