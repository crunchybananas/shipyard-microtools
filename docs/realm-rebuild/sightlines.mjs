import assert from "node:assert/strict";
import { ForegroundFade } from "./build/picking.js";
import { plazaTown } from "./commons.mjs";
import { cartTown } from "./cart-town.mjs";
import { foreground, sceneTarget, marketMesh } from "./build/picking.js";
import { orbitLevel, orbitPitch } from "./build/terrain.js";
import { readFileSync } from "node:fs";
const b = readFileSync(new URL("./models/market.bin", import.meta.url));
marketMesh(new DataView(b.buffer, b.byteOffset, b.byteLength));
const samples = {};
for (const s of [plazaTown(true), cartTown()])
  for (const h of s.sites) {
    const a = (samples[h.kind] ??= {
      total: 0,
      before: 0,
      after: 0,
      seen: 0,
      fail: 0,
    });
    for (const dist of [6, 10, 14, 17.5])
      for (let i = 0; i < 32; i++) {
        const yaw = (i * Math.PI) / 16,
          level = orbitLevel(h.x, h.z, dist),
          pitch = orbitPitch(h.x, h.z, yaw, 0.29, dist, level),
          r = dist * Math.cos(pitch);
        const eye = [
          h.x + r * Math.sin(yaw),
          level + dist * Math.sin(pitch),
          h.z + r * Math.cos(yaw),
        ];
        const mask = foreground(s, { ...h, dist }, eye);
        const ray = {
          eye,
          d: [
            h.x - eye[0],
            (h.kind === "farm" ? 0.48 : 1.27) - eye[1],
            h.z - eye[2],
          ],
        };
        const before = sceneTarget(s, ray, 0.8, []).site,
          after = sceneTarget(s, ray, 0.8, [], mask).site;
        a.total++;
        if (before !== h.id) a.before++;
        if (after !== h.id) a.after++;
        if (mask.has(h.id)) a.fail++;
        if (before === h.id && after !== h.id) a.seen++;
      }
  }
const rows = Object.values(samples);
assert.ok(rows.every((a) => !a.after && !a.seen && !a.fail));
const before = rows.reduce((n, a) => n + a.before, 0),
  count = rows.reduce((n, a) => n + a.total, 0);
assert.ok(before > 1000 && count >= 3328);
const mask = new ForegroundFade(),
  state = plazaTown(true);
mask.update(state, 0, new Set([1]));
mask.update(state, 40, new Set([1]));
assert.ok(mask.opacity.get(1) > 0.5 && !mask.hidden.has(1));
mask.update(state, 120, new Set([1]));
assert.ok(mask.hidden.has(1));
mask.update(state, 240, new Set([1]));
assert.equal(mask.opacity.get(1), 0);
mask.update(state, 410, new Set());
assert.equal(mask.opacity.size, 0);
mask.update(state, 650, new Set([1]));
mask.update(cartTown(), 660, new Set());
assert.equal(mask.hidden.size, 0);
assert.equal(foreground(state, { x: 0, z: 0, dist: 22 }, [-6, 2, -6]).size, 0);
console.log("Free orbit click tests passed", { before, count });
