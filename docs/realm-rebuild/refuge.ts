import {
  approach,
  available,
  connected,
  isolated,
  phase,
  walk,
  same,
  type State,
} from "./sim.js";
import {
  age,
  firstSnow,
  bellEvery,
  fairBells,
  fairMeals,
  lanternTarget,
  pantryGoal,
  unloaded,
  villageDoor,
  villageCapacity,
  winterNeeds,
  winterPack,
  type Frost,
} from "./frost.js";

type Worker = State["workers"][number];
export type BankId = 1 | 2;
export type RefugeOrder = { type: "refuge"; from: 0 | BankId };
// A hot meal for a passing party uses a whole three-grain pack.
// The worker carries actual village stores. Only the delivered packs
// are in the cache, including when the worker changes banks or pauses.
export type Refuge = {
  from: 0 | BankId;
  worker?: number;
  cache: number;
  meals: boolean[];
};
export type Beacon = { year: number; served: number };
export const refugePrice = 76;
export const passSide = (year: number): BankId => (year % 2 ? 1 : 2);
export const passDoor = (side: BankId) => ({ x: side === 1 ? -6 : 24, z: -44 });
export function passShelf(side: BankId) {
  const door = passDoor(side);
  return {
    x: door.x,
    z: door.z + 2.96,
    lift: side === 1 ? 0.72 : 1.73,
    bx: door.x + (side === 1 ? -4.33 : 4.33),
  };
}
export const passName = (side: BankId) =>
  side === 1 ? "Alder Pass" : "East Pass";
export const fed = (r: Refuge) => r.meals.filter(Boolean).length;
export const passUnlocked = (f: Frost) =>
  f.lanterns === 7 && f.year >= 4 && !f.outcome;
export function refugeReason(s: State, from: BankId) {
  const f = s.frost!;
  if (!passUnlocked(f)) return "Light all three market lanterns first";
  if (!f.refuge) {
    if (age(s) >= firstSnow) return "Sponsor the refuge before snow";
    if (s.coins < refugePrice)
      return "Need " + (refugePrice - s.coins) + " more crowns";
  }
  if (!villageDoor(s, from)) return "Open the village road";
  if (!connected(s, passDoor(passSide(f.year)))) return "Open the pass road";
  return "";
}
export function refugeOrder(s: State, c: RefugeOrder) {
  const f = s.frost!;
  if (c.from === 0) {
    if (!f.refuge) return "No refuge to pause";
    f.refuge.from = 0;
    return "";
  }
  if (c.from !== 1 && c.from !== 2) return "Choose a river village";
  const err = refugeReason(s, c.from);
  if (err) return err;
  if (f.refuge) f.refuge.from = c.from;
  else {
    s.coins -= refugePrice;
    f.refuge = { from: c.from, cache: 0, meals: [] };
  }
  return "";
}
function standDown(s: State, r: Refuge) {
  if (!r.worker) return;
  const w = s.workers[r.worker - 1];
  // Any undelivered grain goes back to the mill by the normal return job.
  phase(w, w.x % 5 || w.z % 5 ? "Returning" : "Idle");
  delete r.worker;
}
export function strikeCamp(s: State) {
  const f = s.frost!;
  if (f.refuge) {
    standDown(s, f.refuge);
    delete f.refuge;
  }
}
export function passReserve(s: State, from: BankId) {
  return pantryGoal(s, from, winterNeeds(s)[from]) + winterPack;
}
const needRunner = (r: Refuge) =>
  r.from && r.cache < 2 && r.cache + r.meals.length < fairMeals;
function canStock(s: State, r: Refuge) {
  return !!r.from && passReserve(s, r.from) <= villageCapacity(s, r.from);
}
export function staffPass(s: State) {
  const f = s.frost!,
    r = f.refuge!;
  if (r.worker || !needRunner(r) || !r.from || !canStock(s, r)) return;
  const h = villageDoor(s, r.from);
  if (!h) return;
  const score = (w: Worker) =>
    (w.post ? 5000 : 0) + Math.abs(w.x - h.x * 5) + Math.abs(w.z - h.z * 5);
  let best: Worker | undefined;
  for (const w of s.workers) {
    if (!unloaded(w) || !available(w) || w.x % 5 || w.z % 5 || isolated(s, w))
      continue;
    if (!best || score(w) < score(best)) best = w;
  }
  if (best) {
    r.worker = best.id;
    phase(best, "Collecting for the pass");
  }
}
export function passTrip(s: State, w: Worker) {
  const f = s.frost!,
    r = f.refuge!;
  if (w.cargo) {
    if (walk(s, w, [passDoor(passSide(f.year))])) {
      w.cargo = 0;
      r.cache++;
      if (!needRunner(r)) standDown(s, r);
      else phase(w, "Collecting for the pass");
    }
    return;
  }
  if (!needRunner(r) || !r.from || !canStock(s, r)) {
    standDown(s, r);
    return;
  }
  // Orders given mid-stride take effect on the next grid crossing.
  if (w.x % 5 || w.z % 5) {
    walk(s, w, []);
    return;
  }
  const h = villageDoor(s, r.from);
  if (!h) {
    w.path = [];
    w.blocked = true;
    w.revision = -1;
    return;
  }
  const goals = approach(h);
  if (w.path.length && !goals.some((p) => same(p, w.path.at(-1)!)))
    phase(w, "Collecting for the pass");
  if (!walk(s, w, goals) || r.cache >= 2) return;
  const home = f.homes[r.from];
  if (home.store < passReserve(s, r.from)) return;
  home.store -= winterPack;
  w.cargo = winterPack;
  phase(w, "Supplying the pass");
}
// Keep the same meal on the table while this party eats. A pack which
// arrives after the bell belongs to the following party.
export function atTable(s: State) {
  const r = s.frost?.refuge;
  if (!r?.meals.length || age(s) % bellEvery >= 114) return;
  return r.meals.at(-1);
}
export function passMeal(s: State) {
  const f = s.frost!,
    r = f.refuge!;
  if (age(s) < firstSnow) return;
  r.meals.push(r.cache > 0);
  if (r.cache) r.cache--;
  if (f.outcome !== "spring") return;
  const served = fed(r);
  if (served < lanternTarget) return;
  const records = (f.beacons ??= []);
  const old = records.find((a) => passSide(a.year) === passSide(f.year));
  if (!old) records.push({ year: f.year, served });
  else if (served > old.served) Object.assign(old, { year: f.year, served });
}
export function checkPass(s: State, crew: Set<number>) {
  const f = s.frost!,
    r = f.refuge;
  if (f.beacons !== undefined) {
    const a = f.beacons;
    if (
      f.lanterns !== 7 ||
      !Array.isArray(a) ||
      !a.length ||
      a.length > 2 ||
      a.some(
        (b) =>
          !b ||
          !Number.isSafeInteger(b.year) ||
          b.year < 4 ||
          b.year > f.year ||
          !Number.isSafeInteger(b.served) ||
          b.served < lanternTarget ||
          b.served > fairMeals ||
          (b.year === f.year &&
            (f.outcome !== "spring" ||
              !r ||
              !Array.isArray(r.meals) ||
              fed(r) !== b.served)),
      ) ||
      (a.length === 2 && passSide(a[0].year) === passSide(a[1].year))
    )
      throw Error("Invalid pass beacons");
  }
  if (r === undefined) return;
  if (
    !r ||
    f.lanterns !== 7 ||
    f.year < 4 ||
    ![0, 1, 2].includes(r.from) ||
    !Number.isSafeInteger(r.cache) ||
    r.cache < 0 ||
    r.cache > 2 ||
    !Array.isArray(r.meals) ||
    r.meals.length !== fairBells(s) ||
    r.meals.some((m) => typeof m !== "boolean") ||
    r.cache + r.meals.length > fairMeals
  )
    throw Error("Invalid refuge");
  if (r.worker === undefined) return;
  const id = r.worker,
    w = s.workers[id - 1];
  if (
    !Number.isSafeInteger(id) ||
    !w ||
    crew.has(id) ||
    w.time ||
    w.visit ||
    w.job ||
    w.payment ||
    w.cart ||
    w.timber ||
    w.stone ||
    w.bread ||
    w.source ||
    !(w.phase === "Supplying the pass"
      ? w.cargo === winterPack && r.cache < 2
      : w.phase === "Collecting for the pass" && !w.cargo)
  )
    throw Error("Invalid refuge runner");
  crew.add(id);
}
