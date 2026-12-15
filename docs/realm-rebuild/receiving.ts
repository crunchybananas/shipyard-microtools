import { bays, unloading, unloadTicks, type State } from "./sim.js";
type Load = { name: string; field: number; amount: number; output: number };
export class Receiving {
  private world?: State;
  private last = -1;
  private pending = new Map<number, Load>();
  private credits = new Map<number, Load & { until: number }>();
  // Watch each tick, including those between frames at 6×. Trade or an
  // arrival can spend grain in the very same tick as a delivery.
  observe(s: State, now: number) {
    if (this.world !== s || s.tick !== this.last + 1) {
      this.credits.clear();
    } else {
      for (const [i, load] of this.pending) {
        const h = s.sites.find((h) => h.id === load.field);
        if (h && h.output === load.output + load.amount)
          this.credits.set(i, { ...load, until: now + 1950 });
      }
    }
    this.world = s;
    this.last = s.tick;
    this.pending.clear();
    for (const w of s.workers) {
      if (!unloading(w) || w.time !== unloadTicks - 1) continue;
      const h = s.sites.find((h) => h.id === w.job);
      if (h)
        this.pending.set(
          bays.findIndex((b) => b.x * 5 === w.x),
          { name: w.name, field: h.id, output: h.output, amount: w.cargo },
        );
    }
  }
  rows(s: State, now: number) {
    return bays.map((b, i) => {
      const driver = s.workers.find((w) => unloading(w) && b.x * 5 === w.x);
      const credit = this.world === s ? this.credits.get(i) : undefined;
      const paid = credit && credit.until > now ? credit : undefined;
      return {
        label: ["West", "Middle", "East"][i],
        name: driver?.name ?? paid?.name,
        field: driver?.job ?? paid?.field,
        progress: driver ? driver.time / unloadTicks : 0,
        paid,
      };
    });
  }
}
export class Hoists extends Receiving {
  private nodes: HTMLElement[];
  constructor(private panel: HTMLElement) {
    super();
    this.nodes = bays.map(() => {
      const cell = document.createElement("div");
      cell.append(
        document.createElement("span"),
        document.createElement("strong"),
        document.createElement("small"),
      );
      panel.append(cell);
      return cell;
    });
  }
  show(s: State, on: boolean, now: number) {
    this.panel.hidden = !on;
    if (!on) return;
    this.rows(s, now).forEach(({ name, label, progress, paid, field }, i) => {
      const node = this.nodes[i];
      const lines = [
        label + (field ? " · #" + field : ""),
        name ?? "Free",
        progress ? "Lifting" : paid ? "+" + paid.amount + " grain" : "Waiting",
      ];
      lines.forEach((v, k) => {
        const el = node.children[k];
        if (el.textContent !== v) el.textContent = v;
      });
      node.className = progress ? "lifting" : paid ? "received" : "";
      node.style.setProperty("--lift", String(progress));
    });
  }
}
