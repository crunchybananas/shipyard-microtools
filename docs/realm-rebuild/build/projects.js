import { complete, duration, labels, reachable, schedules, } from "./sim.js";
// The list follows site order so rows remain stable while crews take jobs.
// The single Next choice is also shown beside the work order summary.
export function projectTitle(h) {
    const kind = h.upgrade
        ? "Stone " + labels[h.kind].toLowerCase()
        : h.fittingGate
            ? "Fit gate"
            : h.repair
                ? "Repair " + labels[h.kind].toLowerCase()
                : labels[h.kind];
    return kind + " · " + h.id;
}
export function workList(container, icons, visit, issue) {
    const summary = document.createElement("p");
    summary.id = "workSummary";
    const list = document.createElement("div");
    list.id = "workList";
    container.replaceChildren(summary, list);
    const rows = new Map();
    let tick = -1;
    return (s) => {
        if (tick === s.tick)
            return;
        tick = s.tick;
        let active = 0, blocked = 0, held = 0, ready = 0;
        for (const h of s.sites) {
            if (complete(h)) {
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
            const stopped = h.schedule === "Hold";
            if (worker)
                active++;
            else if (stopped)
                held++;
            else if (off)
                blocked++;
            else
                ready++;
            const desc = worker
                ? worker.name + " · " + (worker.blocked ? "Blocked" : worker.phase)
                : stopped
                    ? "On hold"
                    : off
                        ? "No route to mill"
                        : h.schedule === "Next"
                            ? "Next available crew"
                            : "Queued";
            const state = row.querySelector("span");
            if (state.textContent !== desc)
                state.textContent = desc;
            const status = stopped
                ? "hold"
                : off
                    ? "blocked"
                    : worker
                        ? "active"
                        : h.schedule === "Next"
                            ? "next"
                            : "queue";
            if (row.dataset.state !== status)
                row.dataset.state = status;
            const progress = row.querySelector("progress");
            if (progress.value !== h.work)
                progress.value = h.work;
            progress.hidden = !h.work;
            const select = row.querySelector("select");
            select.hidden = !!worker;
            if (select.value !== (h.schedule ?? "Normal"))
                select.value = h.schedule ?? "Normal";
        }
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
