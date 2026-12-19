import { assigned, cartDriver } from "./convoy.js";
import { night, nextBridgeRaid } from "./siege.js";
import { available, crewRoute, hz, mill, paved, toll, trackAt, } from "./sim.js";
const seconds = (n) => Math.ceil(n / hz) + "s";
// Walk checks for arrival on the update *after* the last step. Paving
// moves two fifths at once, clamped at each turn and each whole cell.
function travel(s, path, w) {
    let ticks = 1;
    for (const [i, p] of path.entries()) {
        const dist = !i && w ? Math.abs(w.x - 5 * p.x) + Math.abs(w.z - 5 * p.z) : 5;
        ticks += Math.ceil(dist / (trackAt(s, p.x, p.z) === paved ? 2 : 1));
    }
    return ticks;
}
function leg(s, w, goal) {
    if (w.revision === s.revision && w.blocked)
        return;
    const mid = !!(w.x % 5 || w.z % 5);
    const start = mid ? w.path[0] : { x: w.x / 5, z: w.z / 5 };
    if (!start)
        return;
    let path = w.path;
    if (w.revision !== s.revision || !path.length || !assigned(w)) {
        const route = crewRoute(s, start, [goal]);
        if (!route)
            return;
        path = mid ? [start, ...route] : route;
    }
    return travel(s, path, w);
}
export class RoadWatch {
    state;
    tick = -1;
    revision = -1;
    path = null;
    report;
    preview = "";
    fetch;
    read(s) {
        if (this.state === s && this.tick === s.tick && this.report)
            return this.report;
        if (this.state !== s || this.revision !== s.revision) {
            this.state = s;
            this.revision = s.revision;
            this.preview = "";
            this.path = crewRoute(s, mill, [toll]);
        }
        this.tick = s.tick;
        const d = s.siege, run = d.convoy;
        const driver = run.driver ? s.workers[run.driver - 1] : undefined;
        const home = driver?.phase === "Returning from the pass";
        const out = driver?.phase === "Winter convoy";
        const candidate = driver ?? cartDriver(s, d);
        const waiting = candidate && !assigned(candidate) && !available(candidate);
        const crossing = this.path ? travel(s, this.path) : undefined;
        let remaining;
        if (driver && (home || out))
            remaining = leg(s, driver, home ? mill : toll);
        else if (candidate && !waiting && crossing) {
            if (driver) {
                this.preview = "";
                this.fetch = leg(s, driver, mill);
            }
            else {
                // Forecast an idle worker at most once per game second. Never
                // advance the world or speculate about a busy worker's release.
                const key = candidate.id + "/" + Math.floor(s.tick / hz);
                if (key !== this.preview) {
                    this.preview = key;
                    this.fetch = leg(s, candidate, mill);
                }
            }
            if (this.fetch)
                remaining = this.fetch + crossing;
        }
        const busy = !!waiting || !candidate;
        const blocked = (!crossing && !home && !out) || (remaining === undefined && !busy);
        const eta = remaining ? seconds(remaining) : "";
        const complete = d.relief === 18;
        const recalled = run.homeward === "recalled";
        const next = home && !recalled && !complete;
        const overlap = next && remaining && crossing
            ? remaining + 1 + crossing
            : (remaining ?? crossing);
        const raid = nextBridgeRaid(s);
        const route = out ? driver.path : this.path;
        const danger = d.foes.some((f) => f.z <= -50 ||
            route?.some((p) => (5 * p.x - f.x) ** 2 + (5 * p.z - f.z) ** 2 <= 49));
        const warning = complete
            ? ""
            : blocked || (next && !crossing)
                ? "Road blocked"
                : recalled
                    ? danger
                        ? "Raiders nearby"
                        : ""
                    : overlap && s.tick + overlap > night
                        ? "Past dusk"
                        : danger
                            ? "Raiders nearby"
                            : raid && overlap && raid < s.tick + overlap
                                ? "Raid in " + seconds(raid - s.tick)
                                : "";
        let action;
        let label;
        if (driver && !home) {
            action = "recall";
            label = out ? "Turn back" : "Cancel trip";
        }
        else if (next) {
            action = run.reserved ? "cancel" : "reserve";
            label = run.reserved ? "Cancel 6" : "Queue 6";
        }
        const cost = blocked
            ? "Blocked"
            : home
                ? (run.reserved ? "Next " : "Home ") + eta
                : busy
                    ? driver
                        ? "On duty"
                        : "Crew busy"
                    : (driver ? "Pass " : "Trip ~") + eta;
        const status = home
            ? recalled
                ? "Bringing 6 back"
                : run.homeward === "raided"
                    ? "Cart raided"
                    : run.homeward === "delivered"
                        ? "Delivered 6"
                        : "Returning empty"
            : out
                ? "To the pass"
                : driver
                    ? busy
                        ? "Finishing a job"
                        : "Fetching 6 grain"
                    : complete
                        ? "Pass supplied"
                        : "Winter Road";
        const detail = home
            ? recalled
                ? "6 grain back at the mill on arrival"
                : run.reserved
                    ? "Next 6 reserved"
                    : next
                        ? "Queue 6 to leave on return"
                        : "Empty cart"
            : out
                ? "6 grain · At risk until arrival"
                : driver
                    ? "Cancel to free 6 grain"
                    : complete
                        ? "All 3 carts delivered"
                        : "Send 6 grain to the pass";
        return (this.report = {
            status,
            detail,
            action,
            label,
            warning,
            cost,
            remaining,
        });
    }
}
