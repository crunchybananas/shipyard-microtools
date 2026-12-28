import { duration } from "./staging.js";
import {
  complete,
  edge,
  gateCrew,
  route,
  type Point,
  type Site,
  type State,
} from "./sim.js";
type Worker = State["workers"][number];
const passable = (h: Site) => !h.hp || (h.kind === "gate" && h.open);
const lane = (h: Site, p: Point) =>
  h.vertical
    ? p.x === h.x && Math.abs(p.z - h.z) < 2
    : p.z === h.z && Math.abs(p.x - h.x) < 2;

// Find the route around a selected wall, including while a breach is being
// repaired. The trial closure never changes the real road or any worker.
export function bypass(s: State, h: Site) {
  const a = { x: h.x + Number(h.vertical), z: h.z + Number(!h.vertical) };
  const b = { x: 2 * h.x - a.x, z: 2 * h.z - a.z };
  const shut = {
    ...s,
    sites: s.sites.map((p) =>
      p === h ? { ...p, work: duration, open: false, hp: 2, repair: false } : p,
    ),
  };
  const path = route(shut, a, [b]);
  return path ? [a, ...path] : null;
}

function report(label: string, group: Worker[]) {
  return (
    (group.length > 1 ? group.length + " " + label.toLowerCase() : label) +
    " · " +
    names(group)
  );
}
function names(group: Worker[]) {
  const [a, b] = group;
  if (!a) return "";
  if (!b) return a.name;
  return (
    a.name +
    " & " +
    b.name +
    (group.length > 2 ? " +" + (group.length - 2) : "")
  );
}
type Trip = { id: number; job: number; phase: string; through: boolean };
type Change = { trip: Trip; via?: Site; blocked?: boolean; changed?: boolean };
function direction(a: Site, b: Site) {
  const x = b.x - a.x,
    z = b.z - a.z;
  return Math.abs(x) >= Math.abs(z)
    ? x > 0
      ? "east"
      : "west"
    : z > 0
      ? "south"
      : "north";
}

// A route remains valid up to the next cell. Do not announce a detour
// until the worker has actually accepted a replacement path. Keep the
// report briefly in real time so fast-forward doesn't make it unreadable.
export class PassageReport {
  private site?: Site;
  private tick = -1;
  private open = false;
  private trips: Trip[] = [];
  private changes: Change[] = [];
  private until = 0;
  private live = "";
  private result = "";
  private regular: number[] = [];
  private changed: number[] = [];
  preferred: number[] = [];
  private revision = -1;
  reset() {
    this.site = undefined;
    this.changes = [];
    this.trips = [];
    this.live = this.result = "";
    this.tick = -1;
    this.preferred = this.changed = this.regular = [];
  }
  read(s: State, h: Site, now: number) {
    if (this.site !== h) {
      this.reset();
      this.site = h;
      this.open = passable(h);
    }
    if (this.tick !== s.tick) {
      this.tick = s.tick;
      const open = passable(h);
      if (this.revision !== s.revision && open === this.open) {
        this.result = "";
        this.changes = [];
      }
      this.revision = s.revision;
      if (open !== this.open) {
        this.changes = this.trips
          .filter((t) => t.through !== open)
          .map((trip) => ({ trip }));
        this.open = open;
        this.until = now + 3800;
        this.result = "";
      }
      const through: Worker[] = [],
        trips: Trip[] = [];
      const clearing = gateCrew(s, h);
      for (const w of s.workers) {
        if (!w.path.length || clearing.includes(w)) continue;
        const direct = w.path.some((p) => lane(h, p));
        if (direct && w.revision === s.revision) through.push(w);
        trips.push({ id: w.id, job: w.job, phase: w.phase, through: direct });
      }
      this.trips = trips;
      this.regular = through.map((w) => w.id);
      this.live = through.length
        ? report(
            h.closing
              ? "Approaching"
              : !h.hp
                ? "Using breach"
                : "Heading through",
            through,
          )
        : "";
      if (now < this.until && this.changes.length) {
        const diverted: Worker[] = [],
          blocked: Worker[] = [];
        const via = new Set<Site>();
        for (const entry of this.changes) {
          const { trip } = entry;
          const w = s.workers[trip.id - 1];
          if (!w) continue;
          if (
            !entry.changed &&
            !entry.blocked &&
            w.revision === s.revision &&
            w.job === trip.job &&
            w.phase === trip.phase
          ) {
            if (w.blocked && !open) entry.blocked = true;
            else if (w.path.length && w.path.some((p) => lane(h, p)) === open) {
              entry.changed = true;
              if (!open)
                for (const p of w.path) {
                  const next = s.sites.find(
                    (a) =>
                      a !== h &&
                      edge(a) &&
                      complete(a) &&
                      passable(a) &&
                      lane(a, p),
                  );
                  if (next) {
                    entry.via = next;
                    break;
                  }
                }
            }
          }
          if (entry.blocked) blocked.push(w);
          if (entry.changed) diverted.push(w);
          if (entry.via) via.add(entry.via);
        }
        const exit =
          via.size === 1 && this.changes.every((c) => !c.changed || c.via)
            ? [...via][0]
            : undefined;
        this.changed = (blocked.length ? blocked : diverted).map((w) => w.id);
        if (blocked.length) this.result = report("Stopped", blocked);
        else if (diverted.length) {
          const label = open
            ? h.hp
              ? "Via gate"
              : "Via breach"
            : exit
              ? "Via " + direction(h, exit) + (exit.hp ? " gate" : " breach")
              : "Rerouted";
          this.result = report(label, diverted);
        }
      }
    }
    const recent = now < this.until && !!this.result;
    this.preferred = recent ? this.changed : this.regular;
    return recent ? this.result : this.live;
  }
}
