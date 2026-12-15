import { initial, step, enclosure, complete } from "./build/sim.js";
import assert from "node:assert/strict";
const command = (s, type, data) => step(s, { tick: s.tick, type, ...data });
const wait = (s, n) => {
  while (n-- > 0) step(s);
};
export function court(second = false) {
  const s = initial();
  const plans = enclosure(
    s,
    { x: 0, z: 0 },
    { x: 6, z: 6 },
    { x: 0, z: 9 },
  ).plans;
  if (second) plans.find((h) => h.x === 6 && h.z === 9).kind = "gate";
  assert.equal(command(s, "build", { plans }), "");
  wait(s, 1200);
  assert.ok(s.sites.every(complete));
  return s;
}

export function nested(second = false) {
  const s = initial();
  const outer = enclosure(
    s,
    { x: 0, z: -6 },
    { x: 12, z: 6 },
    { x: 0, z: 9 },
  ).plans;
  const inner = enclosure(
    s,
    { x: 6, z: 0 },
    { x: 6, z: 0 },
    { x: 6, z: 3 },
  ).plans;
  if (second) outer.at(-1).kind = "gate";
  const send = (type, data) =>
    assert.equal(step(s, { type, tick: s.tick, ...data }), "");
  send("build", { plans: [...outer, ...inner] });
  for (let i = 0; i < 2400; i++) step(s);
  assert.ok(s.sites.every(complete));
  for (const g of s.sites.filter((h) => h.kind === "gate"))
    send("toggle", { id: g.id });
  return s;
}
export function supplies() {
  const s = initial();
  const send = (type, data) =>
    assert.equal(step(s, { type, tick: s.tick, ...data }), "");
  const wait = (n) => {
    while (n-- > 0) step(s);
  };
  const plans = enclosure(
    s,
    { x: 0, z: -6 },
    { x: 12, z: 6 },
    { x: 0, z: -9 },
  ).plans;
  send("build", { plans });
  wait(1800);
  send("build", {
    plans: [
      ["quarry", 0, 0],
      ["farm", 6, -6],
      ["quarry", 12, 6],
    ].map(([kind, x, z]) => ({ kind, x, z, vertical: false })),
  });
  return s;
}
export function strandedCrew() {
  const s = supplies();
  wait(s, 538);
  assert.equal(command(s, "toggle", { id: 3 }), "");
  wait(s, 300);
  return s;
}
