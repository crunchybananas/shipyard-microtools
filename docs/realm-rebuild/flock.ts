import {
  approach,
  available,
  complete,
  cropWait,
  isolated,
  phase,
  reachable,
  same,
  walk,
  type State,
  type Site,
} from "./sim.js";
import { expanded, bankAt } from "./crossings.js";
import {
  firstSnow,
  age,
  cold,
  bellEvery,
  district,
  fairMarket,
  villageDoor,
  sheltered,
  unloaded,
  thaw,
  type Destination,
} from "./frost.js";

// One seasonal grazing lease. A resident leaves other work and carries
// each batch to a real door. Milk keeps only until the next village meal.
export const leasePrice = 24;
export const cheesePrice = 4;
export const milkPortions = 2;
export const milkingTicks = 70;
export type Flock = { site: number; worker?: number; mode: "milk" | "cheese" };
export type FlockOrder = {
  type: "flock";
  id: number;
  action: Flock["mode"] | "release";
};
type Worker = State["workers"][number];

// Separate the last delivery from the lease. Releasing a flock can't take
// back served food or allow a second cheese sale before the next bell.
export type Dairy = {
  bell: number;
  to: Destination;
  milk: boolean;
  batches: number;
  earned: number;
};
export function pasture(s: State, h: Site) {
  return s.frost?.flock?.site === h.id;
}
export function upperCroft(s: State, h: Site) {
  const b = bankAt(h);
  return (
    !!b && h.kind === "farm" && h.z <= -60 && complete(h) && expanded(s, b)
  );
}
export function leaseReason(s: State, h: Site) {
  const f = s.frost;
  if (!f || !upperCroft(s, h)) return "Choose a finished upland croft";
  if (f.flock) return "One flock at a time";
  if (age(s) >= firstSnow) return "The drovers left at first snow";
  if (!reachable(s, h)) return "Reopen the road to the croft";
  if (!villageDoor(s, district(h))) return "Connect a cottage with a resident";
  if (s.coins < leasePrice)
    return "Need " + (leasePrice - s.coins) + " more crowns";
  return "";
}
export function releaseFlock(s: State) {
  const f = s.frost!,
    a = f.flock;
  if (!a) return;
  const field = s.sites.find((h) => h.id === a.site)!;
  if (a.worker) {
    const w = s.workers[a.worker - 1];
    phase(w, w.x % 5 || w.z % 5 ? "Returning" : "Idle");
  }
  field.ready = Math.max(field.ready, s.tick + cropWait(s, field));
  delete f.flock;
}
export function flockOrder(s: State, c: FlockOrder) {
  const f = s.frost!,
    h = s.sites.find((h) => h.id === c.id);
  if (!h) return "Choose an upland croft";
  if (c.action === "release") {
    if (!pasture(s, h)) return "No sheep here";
    releaseFlock(s);
    return "";
  }
  if (c.action !== "milk" && c.action !== "cheese")
    return "Choose milk or cheese";
  if (f.flock && !pasture(s, h)) return "One flock at a time";
  if (!f.flock) {
    const why = leaseReason(s, h);
    if (why) return why;
  }
  if (c.action === "cheese" && !fairMarket(s, district(h)))
    return "Connect a market here to sell cheese";
  if (f.flock) f.flock.mode = c.action;
  else {
    f.flock = { site: h.id, mode: c.action };
    s.coins -= leasePrice;
  }
  return "";
}

export function staffFlock(s: State) {
  const a = s.frost!.flock!;
  if (a.worker) return;
  const h = s.sites.find((h) => h.id === a.site)!;
  // A standing harvest finishes before the field is turned over.
  if (
    !reachable(s, h) ||
    s.workers.some((w) => w.job === a.site && w.phase !== "Hauling grain")
  )
    return;
  const score = (w: Worker) =>
    (w.post === a.site ? -5000 : w.post ? 5000 : 0) +
    Math.abs(w.x - 5 * h.x) +
    Math.abs(w.z - 5 * h.z);
  let best: Worker | undefined;
  for (const w of s.workers) {
    if (!unloaded(w) || !available(w) || w.x % 5 || w.z % 5 || isolated(s, w))
      continue;
    if (!best || score(w) < score(best)) best = w;
  }
  if (best) {
    a.worker = best.id;
    phase(best, "To the flock");
  }
}
export function dairySupplied(s: State, at: number, i: number) {
  const d = s.frost?.dairy;
  return d && d.bell === at && d.to === i && d.milk ? milkPortions : 0;
}
export function foldBlocked(s: State, h: Site) {
  if (!reachable(s, h)) return "Road to pasture closed";
  if (cold(s) && !sheltered(s, h)) return "No milk · Shelter the north edge";
  return "";
}
export function dairyDoor(s: State, h: Site, mode: Flock["mode"]) {
  return mode === "milk"
    ? villageDoor(s, district(h))
    : fairMarket(s, district(h));
}
export function dairyStops(s: State, h: Site, mode: Flock["mode"]) {
  // Find the closest open door on foot, not the first house by ID.
  // An occupied cottage beside a pasture can save the walk around a wall.
  const to = district(h);
  return s.sites.filter(
    (p) =>
      (mode === "milk"
        ? p.kind === "home" && s.workers.some((v) => v.home === p.id)
        : p.kind === "market") &&
      district(p) === to &&
      complete(p) &&
      reachable(s, p),
  );
}
export function shepherdTrip(s: State, w: Worker) {
  const f = s.frost!,
    a = f.flock!,
    h = s.sites.find((h) => h.id === a.site)!;
  const t = age(s);
  if (w.phase === "To the flock") {
    if (walk(s, w, approach(h))) phase(w, "Tending sheep");
    return;
  }
  const carrying = a.mode === "milk" ? "Carrying milk" : "Selling cheese";
  if (w.phase === "Tending sheep") {
    if (
      !t ||
      (f.dairy?.bell ?? 0) >= t ||
      foldBlocked(s, h) ||
      !dairyDoor(s, h, a.mode)
    )
      return;
    if (++w.time === milkingTicks) phase(w, carrying);
    return;
  }
  // A gate may close or a market may disappear during a trip. A new
  // order reroutes the undelivered jug at the next walkable cell.
  if (w.x % 5 || w.z % 5) {
    walk(s, w, []);
    return;
  }
  const goals = dairyStops(s, h, a.mode).flatMap(approach);
  if (
    w.phase !== carrying ||
    (w.path.length && !goals.some((p) => same(p, w.path.at(-1)!)))
  )
    phase(w, carrying);
  if (!goals.length) {
    w.blocked = true;
    w.revision = -1;
    return;
  }
  if (!walk(s, w, goals)) return;
  const milk = a.mode === "milk";
  const earned = milk ? 0 : cheesePrice;
  s.coins += earned;
  f.dairy = {
    bell: Math.ceil(t / bellEvery) * bellEvery,
    to: district(h),
    milk,
    batches: (f.dairy?.batches ?? 0) + Number(milk),
    earned: (f.dairy?.earned ?? 0) + earned,
  };
  phase(w, "To the flock");
}

export function flockStatus(s: State, h: Site) {
  const f = s.frost!,
    a = f.flock!;
  const w = a.worker ? s.workers[a.worker - 1] : undefined;
  const delivered =
    f.dairy && f.dairy.bell > age(s) && f.dairy.to === district(h);
  if (delivered)
    return f.dairy!.milk
      ? "Milk ready for supper"
      : "Cheese sold · +" + cheesePrice + " crowns";
  if (w?.blocked) return "Reopen a delivery route";
  if (w?.phase === "Selling cheese" || w?.phase === "Carrying milk")
    return w.phase;
  const why = foldBlocked(s, h);
  if (why) return why;
  if (!w) return "Waiting for a worker";
  if (!dairyDoor(s, h, a.mode))
    return a.mode === "milk"
      ? "Needs an occupied cottage"
      : "Needs a connected market";
  if (w.phase === "To the flock") return "Walking to pasture";
  if (f.summer) return "Ready at harvest";
  return a.mode === "milk" ? "Milking the flock" : "Making cheese";
}
export function checkFlock(s: State, crew: Set<number>) {
  const f = s.frost!,
    a = f.flock,
    d = f.dairy;
  const nat = (n: number) => Number.isSafeInteger(n) && n >= 0;
  if (
    d !== undefined &&
    (!d ||
      !nat(d.bell) ||
      !d.bell ||
      d.bell % bellEvery ||
      d.bell > thaw ||
      d.bell > Math.ceil(age(s) / bellEvery) * bellEvery ||
      (d.to !== 1 && d.to !== 2) ||
      typeof d.milk !== "boolean" ||
      !nat(d.batches) ||
      !nat(d.earned) ||
      d.earned % cheesePrice ||
      !(d.milk ? d.batches : d.earned) ||
      d.batches + d.earned / cheesePrice > d.bell / bellEvery)
  )
    throw Error("Invalid dairy deliveries");
  if (a === undefined) return;
  const field = s.sites.find((h) => h.id === a?.site);
  if (
    !a ||
    !field ||
    !upperCroft(s, field) ||
    (a.mode !== "milk" && a.mode !== "cheese")
  )
    throw Error("Invalid pasture");
  if (a.worker === undefined) return;
  const id = a.worker,
    w = s.workers[id - 1];
  if (
    !nat(id) ||
    !w ||
    crew.has(id) ||
    !unloaded(w) ||
    w.visit ||
    !(w.phase === "Tending sheep"
      ? w.time < milkingTicks &&
        !w.path.length &&
        !w.blocked &&
        approach(field).some((p) => p.x * 5 === w.x && p.z * 5 === w.z)
      : !w.time &&
        (w.phase === "To the flock" ||
          (!f.summer &&
            (w.phase === "Carrying milk" || w.phase === "Selling cheese"))))
  )
    throw Error("Invalid shepherd");
  crew.add(id);
}
