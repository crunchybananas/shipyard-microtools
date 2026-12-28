import { mill, unloadTicks, type State, type Point } from "./sim.js";
export const shaftReach = 1.06;
type Worker = State["workers"][number];
// With the axle behind the shafts, the previous metre sets the bearing
// through a corner. An empty trail occurs while collecting or parking.
export function pullAngle(w: Worker) {
  if (!w.cart || w.phase === "Harvesting") return;
  const p = w.cart.trail[0];
  if (p && (p.x !== w.x || p.z !== w.z))
    return Math.atan2(p.x - w.x, w.z - p.z);
  const ahead = w.path[0];
  if (ahead) return Math.atan2(w.x / 5 - ahead.x, ahead.z - w.z / 5);
}
export class Wheels {
  private turns = new Map<
    number,
    { distance: number; time: number; cart: Worker["cart"] }
  >();
  clear() {
    this.turns.clear();
  }
  pose(w: Worker, p: Point, angle: number, time: number, field?: Point) {
    const cart = w.cart;
    if (!cart) {
      this.turns.delete(w.id);
      return;
    }
    const old = this.turns.get(w.id);
    const distance =
      old?.cart === cart
        ? cart.travel +
          (old.distance - cart.travel) *
            Math.exp(-Math.max(0, time - old.time) * 24)
        : cart.travel;
    this.turns.set(w.id, { distance, time, cart });
    const parked = w.phase === "Harvesting";
    if (parked && field) {
      // The gatherer works inside the field. Point the shafts into the field.
      const x = w.x / 5,
        z = w.z / 5;
      angle = Math.atan2(x - field.x, field.z - z);
      // The worker's entry is fixed, even as the reaping pose moves.
    }
    const x = parked ? w.x / 5 : p.x + Math.sin(angle) * shaftReach;
    const z = parked ? w.z / 5 : p.z - Math.cos(angle) * shaftReach;
    return { x, z, angle, spin: distance / (5 * 0.322), full: !!w.cargo };
  }
}

// Clear the driver's hat before traversing the receiving apron.
// The last part of the swing takes the sacks through the hatch.
export function sling(w: Worker, bed: Point, subtick: number) {
  const a = ((w.x / 5 - mill.x) * Math.PI) / 8;
  const u = Math.sin(a),
    v = Math.cos(a);
  const reach = (a === 0 ? 3.13 : 3.48) - 0.152;
  const progress = (w.time + subtick) / unloadTicks;
  const smooth = (n: number) => {
    const q = Math.max(0, Math.min(1, n));
    return q * q * (3 - 2 * q);
  };
  const lift = smooth(progress / 0.43);
  const travel = smooth((progress - 0.39) / 0.61);
  const radius = reach + (1.54 - reach) * travel;
  const cx = mill.x,
    cz = mill.z - 2;
  return {
    x: bed.x + (cx + u * radius - bed.x) * travel,
    z: bed.z + (cz + v * radius - bed.z) * travel,
    lift: 1.126 * lift,
    still: 1 - lift,
    tip: { x: cx + u * reach, z: cz + v * reach },
  };
}
