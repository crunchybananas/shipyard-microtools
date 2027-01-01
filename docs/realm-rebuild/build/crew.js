import { complete, available, reachable, isolated, projectDue, harvestOpen, hz, } from "./sim.js";
import { summerCrops } from "./frost.js";
import { projectTitle } from "./projects.js";
export function crewReport(s, projects = false) {
    const cut = s.workers.filter((w) => isolated(s, w));
    const free = s.workers.filter((w) => !cut.includes(w) &&
        !w.job &&
        !w.cargo &&
        !w.payment &&
        !w.timber &&
        !w.stone &&
        available(w));
    const working = s.workers.length - free.length - cut.length;
    const counts = working + " working · " + free.length + " available";
    const due = s.sites.filter((h) => projectDue(h) && h.schedule !== "Hold");
    const lost = due.filter((h) => !reachable(s, h));
    const issue = (h, detail) => ({
        counts,
        title: projectTitle(h),
        detail,
        target: { site: h.id },
    });
    const h = lost.find((a) => a.schedule === "Next") ?? lost[0];
    if (h && (projects || !cut.length))
        return issue(h, lost.length === 1
            ? "No route to the mill"
            : lost.length + " projects cut off");
    if (cut.length) {
        const first = cut.find((w) => w.cargo || w.timber || w.stone || w.payment) ?? cut[0];
        return {
            counts,
            title: cut.length === 1
                ? first.name + " is cut off"
                : cut.length + " workers cut off",
            detail: "Mill to " +
                first.name +
                (first.cargo && !first.bread ? " · " + first.cargo + " grain" : ""),
            target: { worker: first.id },
        };
    }
    const stone = !s.stone && due.find((h) => h.request === "Stone");
    if (stone) {
        const quarries = s.sites.filter((a) => a.kind === "quarry" && complete(a));
        if (quarries.length && !quarries.some((a) => reachable(s, a)))
            return issue(quarries[0], "Stone supply cut off");
        const detail = quarries.length
            ? "Waiting for stone"
            : s.sites.some((h) => h.kind === "quarry")
                ? "Finish a quarry for stone"
                : "Build a quarry for stone";
        return { counts, title: projectTitle(stone), detail };
    }
    if (!projects && free.length) {
        if (!due.length) {
            const crops = s.sites.filter((h) => h.kind === "farm" && complete(h) && reachable(s, h));
            if (crops.length && crops.every((h) => summerCrops(s, h) === 0))
                return {
                    counts,
                    detail: "Summer crops cut · Start harvest to grow more",
                };
            if (crops.length && !harvestOpen(s))
                return {
                    counts,
                    detail: s.grainTarget === 0
                        ? "Harvest paused at the mill"
                        : "Harvest target covered",
                };
            const next = Math.min(...crops.map((h) => h.ready));
            if (next > s.tick && Number.isFinite(next))
                return {
                    counts,
                    detail: "Next crop in " + Math.ceil((next - s.tick) / hz) + "s",
                };
        }
    }
    return { counts };
}
