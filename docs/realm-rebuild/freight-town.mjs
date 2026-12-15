import { initial, step, ovenCost, complete } from "./build/sim.js";
export function freightTown(bread = true, age = 0) {
  const s = initial();
  const send = (type, fields) => {
    const error = step(s, { type, tick: s.tick, ...fields });
    if (error) throw Error(error);
  };
  send("build", {
    plans: [
      [-12, -6, "market"],
      [-6, 0, "farm"],
      [0, -6, "farm"],
    ].map(([x, z, kind]) => ({ x, z, kind, vertical: false })),
  });
  const stall = s.sites[2];
  while (s.tick < 6000) {
    if (bread && !stall.bakery && s.coins >= ovenCost)
      send("bakehouse", { id: 3 });
    else if (
      !stall.exporting &&
      complete(stall) &&
      (!bread || stall.bakery === "ready")
    )
      send("tradeRoute", { id: 3 });
    else step(s);
    if (s.freight.some((f) => f.bread === bread && s.tick - f.tick === age))
      return s;
  }
  throw Error("No export");
}
