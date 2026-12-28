// Bake the optional starting save from the same orders available to players.
import { twoWards } from "./mill-yard.mjs";
import { avenue } from "./avenue-town.mjs";
import { streetPlan, complete, restore } from "./build/sim.js";
import { standards } from "./build/banners.js";
import { writeFileSync, readFileSync } from "node:fs";
import assert from "node:assert/strict";
const { s, send, wait } = twoWards(true);
send("charter", 24);
const { revision, next } = streetPlan(s, avenue, true);
send("street", 0, { pins: avenue, wide: true, revision, next });
send("bakehouse", 11);
for (const id of [5, 25, 29]) send("cart", id);
send("masonry", 3);
wait(600);
for (const id of [12, 13, 22, 21]) send("masonry", id);
for (const id of [27, 29, 30]) send("pave", id);
wait(640);
assert.equal(s.workers.length, 15);
assert.ok(s.sites.every(complete));
assert.equal(s.sites.filter((h) => h.masonry).length, 5);
assert.equal(standards(s).filter((f) => f.active).length, 4);
const raw = JSON.stringify(s) + "\n",
  path = new URL("./town.json", import.meta.url);
if (process.argv.includes("--write")) writeFileSync(path, raw);
assert.deepEqual(restore(readFileSync(path, "utf8")), restore(raw));
console.log(
  "Two working wards from the first tick",
  s.tick,
  s.workers.length,
  s.sites.length,
);
