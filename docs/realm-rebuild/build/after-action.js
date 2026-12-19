import { step, restore } from "./sim.js";
import { waves } from "./siege.js";
// Keep one in-memory command journal. A loaded save starts a new journal,
// so commands from storage are never executed. A review runs through the
// same tick function and local transport as ordinary play.
export class RaidReview {
    base = "";
    orders = [];
    at = 0;
    end;
    rewind = "";
    get active() {
        return !!this.end;
    }
    get available() {
        return !!this.base;
    }
    start(s) {
        this.base = s.siege && !s.siege.result ? JSON.stringify(s) : "";
        this.at = 0;
        this.orders = [];
        this.end = undefined;
    }
    record(s, order) {
        if (!this.active && order)
            this.orders.push(order);
        if (!this.active && waves.some((w) => s.tick === w.at - 800))
            this.start(s);
    }
    begin(end, rewind) {
        const start = restore(this.base);
        this.end = end;
        this.rewind = rewind;
        this.at = 0;
        // Skip the lull, including every order that set up the defence.
        const until = waves[end.siege.wave - 1]?.at ?? start.tick;
        while (start.tick < until - 100 &&
            start.tick < end.tick &&
            !start.siege?.result)
            step(start, this.next(start));
        return start;
    }
    next(s) {
        const next = this.orders[this.at];
        if (next && next.tick === s.tick) {
            this.at++;
            return next;
        }
    }
    get bookmark() {
        return this.rewind;
    }
    get original() {
        return this.end;
    }
    branch() {
        this.orders.length = this.at;
        this.end = undefined;
    }
    finish(s) {
        if (!this.end || (s.tick < this.end.tick && !s.siege?.result))
            return;
        if (JSON.stringify(s) !== JSON.stringify(this.end))
            throw Error("Raid replay diverged");
        this.end = undefined;
    }
}
