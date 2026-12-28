import { benchmark } from "./expansion.mjs";
import { step, complete } from "./build/sim.js";
export function circuit() {
  const s = benchmark(true).state;
  const send = (type, data) => {
    const why = step(s, { tick: s.tick, type, ...data });
    if (why) throw Error(why);
  };
  const plans = [-18, -12, -6, 0, 6, 12, 18].map((x) => ({
    x,
    z: 3,
    vertical: false,
    kind: [-6, 6].includes(x) ? "gate" : "wall",
  }));
  send("build", { plans });
  while (!s.sites.every(complete) && s.tick < 4500) step(s);
  if (!s.sites.every(complete)) throw Error("unfinished circuit");
  return s;
}
export const start = 3666,
  close = 3728;
export function morning() {
  const s = circuit();
  if (s.tick > start) throw Error("The partition took too long");
  while (s.tick < start) step(s);
  return s;
}
export const west = (s) =>
  s.sites.find((h) => h.kind === "gate" && h.x === -6 && h.z === 3);
export const east = (s) =>
  s.sites.find((h) => h.kind === "gate" && h.x === 6 && h.z === 3);

export function ringRoad() {
  const s = morning();
  while (s.coins < 50 && s.tick < 10000) step(s);
  const pins = [
    { x: -6, z: 3 },
    { x: -6, z: 6 },
    { x: 0, z: 6 },
    { x: 6, z: 6 },
    { x: -6, z: -4, loop: true },
  ];
  return { s, pins };
}

export function restDay() {
  const s = morning();
  const why = step(s, { tick: s.tick, type: "grainTarget", id: 1, target: 0 });
  if (why) throw Error(why);
  for (let i = 0; i < 510; i++) step(s);
  return s;
}
