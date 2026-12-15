import assert from "node:assert/strict";
import { morning } from "./crossroads.mjs";
import { readFileSync } from "node:fs";
import {
  sceneTarget,
  wallMesh,
  marketMesh,
  bellMesh,
} from "./build/picking.js";
import { step } from "./build/sim.js";
import { orbitLevel } from "./build/terrain.js";
import { Itinerary, frameTrip } from "./build/itinerary.js";
function mesh(name) {
  const bytes = readFileSync(
    new URL("./models/" + name + ".bin", import.meta.url),
  );
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
}
for (let i = 0; i < 4; i++) {
  wallMesh(i, mesh("ashlar" + i));
  marketMesh(mesh("market" + (i || "")), i);
}
for (const name of ["belfry", "gatebell"]) bellMesh(name, mesh(name));
const s = morning();
// Compare the two camera poses against building collision shapes before any shader cutaway.
const old = { x: 0, z: 5, dist: 38, pitch: 0.56, yaw: -0.35 };
function blocked(p, v) {
  const { x, z, dist, pitch, yaw } = v;
  const h = dist * Math.cos(pitch),
    eye = [
      x + h * Math.sin(yaw),
      orbitLevel(x, z, dist) + dist * Math.sin(pitch),
      z + h * Math.cos(yaw),
    ];
  const ray = { eye, d: [p.x - eye[0], 0.92 - eye[1], p.z - eye[2]] };
  return sceneTarget(s, ray, 0, [p]).worker === -1;
}
const cameras = s.workers.map(() => new Itinerary());
let after = 0;
let count = 0,
  before = 0;
for (let t = 0; t < 600; t++) {
  step(s);
  if (t % 5) continue;
  for (const w of s.workers) {
    const c = cameras[w.id - 1];
    c.update(w);
    if (!w.path.length || !w.cargo) continue;
    const p = { x: w.x / 5, z: w.z / 5 };
    after += +blocked(p, frameTrip(c.line, 1280, 800, 504));
    count++;
    before += +blocked(p, old);
  }
}
console.log("Hauling sightlines against building pick volumes", {
  count,
  before,
  after,
});
assert.ok(count >= 200 && before > 0 && after < before * 0.65);
