import { chromium } from "playwright";
import assert from "node:assert/strict";
import { avenueTown } from "./avenue-town.mjs";
import { step, restore } from "./build/sim.js";
const s = avenueTown(true, true);
const set = (target) =>
  assert.equal(
    step(s, { tick: s.tick, id: 1, type: "grainTarget", target }),
    "",
  );
set(0);
for (let i = 0; i < 700; i++) step(s);
const crops = (s) => s.sites.filter((h) => h.kind === "farm");
assert.ok(crops(s).every((h) => h.ready <= s.tick));
set(null);
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
const film = process.argv.includes("--film"),
  size = { width: 1280, height: 800 };
const p = await b.newPage({
  viewport: size,
  ...(film ? { recordVideo: { dir: "node_modules", size } } : {}),
});
const errors = [],
  v = p.video();
p.on("pageerror", (e) => errors.push(e.message));
try {
  p.setDefaultTimeout(9000);
  await p.goto("http://127.0.0.1:8743/realm-rebuild/");
  await p.getByText("Choose a building", { exact: false }).waitFor();
  await p.evaluate(
    (raw) => (localStorage["oakmoot.v2"] = raw),
    JSON.stringify(s),
  );
  await p.click("#load");
  await p.click("#light");
  const aim = async (x, z, yaw, dist, pitch) => {
    await p.evaluate(
      async (view) =>
        Object.assign((await import("./build/engine.js")).cam, view),
      { x, z, yaw, dist, pitch },
    );
    await p.waitForTimeout(250);
  };
  const shot = async (name) => {
    if (process.argv.includes("--shot"))
      await p.screenshot({ path: name + ".jpg", quality: 94 });
  };
  if (process.argv.includes("--yards")) {
    await aim(-7.95, 16.9, 0.76, 7.6, 0.53);
    await shot("drying-rack");
    await p.waitForTimeout(950);
    await aim(-0.9, 11.1, -0.82, 6.1, 0.51);
    await shot("straw-stand");
  }
  await aim(-6, 12, 0.1, 18, 0.58);
  await shot("cropland");
  await p.waitForTimeout(1250);
  await aim(-6, 12, 0.46, 6.9, 0.31);
  await shot("millet");
  await p.waitForTimeout(3200);
  await aim(-12, 12, -0.57, 7, 0.39);
  await p.waitForTimeout(2500);
  await aim(-6, 12, -0.33, 20, 0.67);
  await p.click("#speed");
  await p.waitForTimeout(5500);
  await p.click("#save");
  const saved = restore(await p.evaluate(() => localStorage["oakmoot.v2"]));
  const before = crops(s).map((h) => h.output);
  while (s.tick < saved.tick) step(s);
  assert.deepEqual(saved, s);
  const changes = crops(s).map((h, i) => h.output - before[i]);
  assert.ok(changes.some((n) => n > 0));
  console.log("Mixed crops and mill deliveries", changes, "tick", s.tick);
  assert.deepEqual(errors, []);
  await p.close();
  if (v) await v.saveAs("cropland.webm");
} finally {
  if (!p.isClosed()) await p.close();
  if (v) await v.delete();
  await b.close();
}
