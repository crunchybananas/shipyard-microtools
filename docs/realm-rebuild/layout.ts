import {
  edge,
  enclosure,
  forecastTown,
  reachable,
  reason,
  same,
  snap,
  type Kind,
  type Plan,
  type Point,
  type State,
} from "./sim.js";

export type Brush = Exclude<Kind, "mill" | "wall" | "gate">;
type Draft = { lots: Plan[]; enclosed: boolean; entrance?: Point };
// A layout belongs to the local player. Only Build commits it as one order.
export class Layout {
  private history: Draft[] = [{ lots: [], enclosed: false }];
  get draft() {
    return this.history.at(-1)!;
  }
  get canUndo() {
    return this.history.length > 1;
  }
  undo() {
    if (this.canUndo) this.history.pop();
  }
  private revise(next: Draft) {
    this.history.push(next);
    if (this.history.length > 128) this.history.shift();
  }
  surround() {
    const { lots, enclosed } = this.draft;
    if (lots.length) this.revise({ lots, enclosed: !enclosed });
  }
  private boundary(s: State) {
    const { lots, enclosed, entrance } = this.draft;
    if (!lots.length || !enclosed) return;
    const xs = lots.map((a) => a.x),
      zs = lots.map((a) => a.z);
    return enclosure(
      s,
      { x: Math.min(...xs), z: Math.min(...zs) },
      { x: Math.max(...xs), z: Math.max(...zs) },
      entrance,
    );
  }
  plans(s: State) {
    const rim = this.boundary(s)?.plans ?? [];
    return [
      ...rim.filter((p) => p.kind === "gate"),
      ...this.draft.lots,
      ...rim.filter((p) => p.kind === "wall"),
    ];
  }
  tap(
    s: State,
    point: Point,
    kind: Brush,
    paint: number,
    facing: number,
    vertical = false,
  ) {
    const draft = this.draft;
    const rim = this.boundary(s);
    const onEdge = (a: Plan) => {
      const u = Math.abs(point.x - a.x),
        v = Math.abs(point.z - a.z);
      return (a.vertical ? u : v) < 1.1 && (a.vertical ? v : u) < 2.97;
    };
    const side = rim?.plans.find(onEdge);
    if (side) {
      if (side.kind !== "gate")
        this.revise({ ...draft, entrance: { x: side.x, z: side.z } });
      return "";
    }
    if (rim?.existing.some(onEdge))
      return "Shared edge · fit a gate after building";
    const lot = snap(
      point,
      kind,
      (kind === "quarry" || kind === "wood") && vertical,
    );
    if (kind === "home") Object.assign(lot, { paint, facing });
    const why = reason(s, lot);
    if (why) return why;
    const lots = draft.lots.slice();
    const i = lots.findIndex((p) => same(p, lot));
    const old = lots[i];
    if (
      old &&
      old.kind === kind &&
      old.vertical === lot.vertical &&
      old.paint === lot.paint &&
      old.facing === lot.facing
    )
      lots.splice(i, 1);
    else {
      if (kind === "hall" && lots.some((p) => p.kind === "hall"))
        return "Only one guildhall · tap it to remove";
      if (i < 0) lots.push(lot);
      else lots[i] = lot;
    }
    this.revise(lots.length ? { ...draft, lots } : { lots, enclosed: false });
    return "";
  }
}

// Check the final approach cells, including closed gates and unfinished work.
export function layoutReport(s: State, plans: Plan[]) {
  const future = forecastTown(s, plans);
  const cut = future.sites
    .slice(s.sites.length)
    .filter((h) => !reachable(future, h));
  const lots = plans.filter((p) => !edge(p));
  const homes = lots.filter((p) => p.kind === "home").length;
  const walls = plans.filter((p) => p.kind === "wall").length;
  const gate = plans.some((p) => p.kind === "gate");
  return { cut, homes, walls, gate };
}
