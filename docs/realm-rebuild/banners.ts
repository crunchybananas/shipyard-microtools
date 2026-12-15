import { charterReport, type State, type Site, type Banner } from "./sim.js";
export const colors: Record<Banner, string> = {
  Sheaf: "#bb371d",
  Heron: "#096c73",
  Sun: "#523788",
};
export const device = (h: Site) => h.banner ?? "Sheaf";
export type Standard = {
  gate: Site;
  market: Site;
  angle: number;
  active: boolean;
  banner: Banner;
};
// Read the flooded interior rather than the vector to the market. A
// concave ward may wrap around its own gate. Each face belongs to the
// district being entered, so a shared passage can advertise both wards.
export function standards(s: State) {
  const result = new Map<number, Standard>();
  for (const market of s.sites) {
    if (market.charter === undefined) continue;
    const r = charterReport(s, market);
    if (!r.enclosed) continue;
    for (const gate of r.rim) {
      if (gate.kind !== "gate") continue;
      const westOrNorth = r.lots.some(
        (l) =>
          l.x === gate.x - (gate.vertical ? 3 : 0) &&
          l.z === gate.z - (gate.vertical ? 0 : 3),
      );
      const angle =
        (gate.vertical ? -Math.PI / 2 : 0) + (westOrNorth ? 0 : Math.PI);
      const key = gate.id * 2 + Number(westOrNorth);
      const old = result.get(key);
      const distance = (p: Site) => (p.x - gate.x) ** 2 + (p.z - gate.z) ** 2;
      if (
        old &&
        (distance(old.market) < distance(market) ||
          (distance(old.market) === distance(market) &&
            old.market.id < market.id))
      )
        continue;
      result.set(key, {
        gate,
        market,
        angle,
        banner: device(market),
        active: r.active && !market.exporting,
      });
    }
  }
  return [...result.values()];
}
export class Standards {
  private world?: State;
  private tick = -1;
  private flags: Standard[] = [];
  read(s: State) {
    if (this.world !== s || this.tick !== s.tick) {
      this.world = s;
      this.tick = s.tick;
      this.flags = standards(s);
    }
    return this.flags;
  }
}
export function crossbar(f: Standard, side: number) {
  const { gate, angle } = f;
  const u = side * (gate.masonry ? (gate.hp ? 2.31 : 2.47) : 2.475),
    v = gate.masonry ? (gate.hp ? 1.21 : 1.277) : 0.792;
  return {
    x: gate.x + u * Math.cos(angle) - v * Math.sin(angle),
    z: gate.z + u * Math.sin(angle) + v * Math.cos(angle),
    angle,
    lift: gate.masonry ? (gate.hp ? 4.37 : 2.593) : 3.016,
  };
}

export const heraldry = new Standards();
export function gateView(f: Standard, prev: number) {
  const yaw = -f.angle + 0.186;
  return {
    x: f.gate.x,
    z: f.gate.z,
    pitch: 0.419,
    yaw: prev + Math.atan2(Math.sin(yaw - prev), Math.cos(yaw - prev)),
    dist: 10.75,
  };
}
export function overGate(s: State, h: Site) {
  return heraldry
    .read(s)
    .filter((f) => f.market === h)
    .sort(
      (a, b) =>
        Number(!b.gate.hp) - Number(!a.gate.hp) ||
        Number(b.gate.open) - Number(a.gate.open) ||
        a.gate.id - b.gate.id,
    );
}
