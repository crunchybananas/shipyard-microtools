import { passAt, passStart, passEnd } from "./passroad.js";
import { groundAt } from "./terrain.js";
import { freightTicks } from "./sim.js";
import { shaftReach } from "./cart.js";

// Tabulate distance along the actual graded road, so a cart rolls just
// as fast around a bend as on the straight. Never integrate by render frame.
const sample = (x: number) => {
  const z = passAt(x);
  return { x, z, y: groundAt(x, z) };
};
const step = 1 / 8;
const stations = [0];
let last = sample(passStart);
for (let x = passStart + step; x <= passEnd; x += step) {
  const p = sample(x);
  stations.push(
    stations.at(-1)! + Math.hypot(step, p.y - last.y, p.z - last.z),
  );
  last = p;
}
const length = stations.at(-1)!;
function at(d: number) {
  let a = 0,
    b = stations.length - 1;
  while (b - a > 1) {
    const m = (a + b) >> 1;
    if (stations[m] < d) a = m;
    else b = m;
  }
  return sample(
    passStart + step * (a + (d - stations[a]) / (stations[b] - stations[a])),
  );
}
export function freightPose(age: number) {
  const distance =
    Math.min(1, Math.max(0, age / freightTicks)) * (length - shaftReach);
  const bed = at(distance),
    driver = at(distance + shaftReach);
  const angle = Math.atan2(bed.x - driver.x, driver.z - bed.z);
  const pitch = Math.atan2(
    bed.y - driver.y,
    Math.hypot(driver.x - bed.x, driver.z - bed.z),
  );
  const dissolve = Math.max(0, 1 - age / 8, 1 - (freightTicks - age) / 96);
  return { bed, driver, distance, angle, pitch, dissolve };
}
