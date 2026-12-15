import assert from "node:assert/strict";
import { chromium } from "playwright";
import { initial, step, doorstep } from "./build/sim.js";
const village = initial();
step(village, {
  type: "build",
  tick: village.tick,
  plans: [
    { kind: "hall", x: -12, z: 0, vertical: false },
    { kind: "home", x: 0, z: 12, vertical: false, facing: 1, paint: 2 },
  ],
});
while (village.tick < 600) step(village);
assert.equal(village.workers.length, 5);
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
try {
  for (const [width, height] of [
    [1240, 800],
    [390, 844],
    [320, 568],
    [568, 320],
  ]) {
    const p = await b.newPage({ viewport: { width, height }, hasTouch: true });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(9000);
    const hit = async (id) =>
      width > 900 ? p.click("#" + id) : p.tap("#" + id);
    const status = (text) =>
      p.locator("#status").filter({ hasText: text }).waitFor();
    const save = async () => {
      await hit("save");
      return p.evaluate(() => JSON.parse(localStorage["oakmoot.v2"]));
    };
    const ready = () => status("Choose a building");
    await p.goto("http://127.0.0.1:8743/realm-rebuild/");
    await ready();
    await p.evaluate(
      (s) => (localStorage["oakmoot.v2"] = JSON.stringify(s)),
      village,
    );
    await hit("load");
    await hit("speed");
    await hit("speed");
    await hit("stores");
    await p.getByRole("button", { name: "Follow Liana" }).tap();
    await status("Liana · Going home");
    const s = await save();
    assert.equal(s.workers[4].phase, "Going home");
    await p.reload();
    await ready();
    await hit("load");
    await hit("speed");
    await hit("speed");
    await hit("stores");
    await p.locator("#member5 span").filter({ hasText: "At home" }).waitFor();
    assert.ok(
      await p
        .locator("#roster")
        .evaluate((d) => d.clientWidth >= d.scrollWidth),
    );
    if (width === 390 && process.argv.includes("--shot"))
      await p.screenshot({ path: "households.jpg", quality: 93 });
    await p.getByLabel("Visit Liana's home").tap();
    await status("Gallery · 2/2 beds");
    await p.locator("#hint").filter({ hasText: "Aldwin & Liana" }).waitFor();
    const atHome = await save();
    for (const worker of atHome.workers) {
      assert.equal(worker.phase, "At home");
      assert.deepEqual(doorstep(atHome, worker), {
        x: worker.x / 5,
        z: worker.z / 5,
      });
    }
    await hit("stores");
    await p.getByRole("button", { name: "Follow Ivor" }).tap();
    await hit("visit");
    await status("Hearth · 2/2 beds");
    if (width === 1240 && process.argv.includes("--shot")) {
      await p.waitForTimeout(1200);
      await p.screenshot({ path: "doorstep.jpg", quality: 94 });
    }
    await hit("laneView");
    await p.waitForTimeout(1210);
    await p.locator("#hint").filter({ hasText: "Petra & Ivor" }).waitFor();
    assert.equal(
      await p.getAttribute("#resident0", "aria-label"),
      "Follow Petra",
    );
    for (const sel of ["#resident0", "#resident1", "#laneView"]) {
      const rect = await p.locator(sel).boundingBox();
      assert.ok(
        rect.x >= 0 &&
          rect.y >= 0 &&
          rect.x + rect.width <= width &&
          rect.y + rect.height <= height,
      );
    }
    if (width === 1240 && process.argv.includes("--shot"))
      await p.screenshot({ path: "linen.jpg", quality: 94 });
    await hit("resident0");
    await status("Petra · At home");
    await hit("visit");
    await hit("laneView");
    await hit("laneView");
    await p.locator("#hint").filter({ hasText: "Ivor & Petra" }).waitFor();
    await p.waitForTimeout(1240);
    if (width === 320 && process.argv.includes("--shot"))
      await p.screenshot({ path: "linen-door.jpg", quality: 94 });
    await hit("remove");
    await hit("remove");
    await ready();
    await hit("stores");
    await p
      .locator("#member2 .address")
      .filter({ hasText: "Needs a bed" })
      .waitFor();
    assert.ok(await p.getByLabel("Visit Ivor's home").isDisabled());
    await p.getByLabel("Visit Aldwin's home").tap();
    await status("Gallery · 2/2 beds");
    assert.deepEqual(errors, []);
    console.log(
      "Five villagers, mid-walk reload, home visits and loss of beds",
      width,
      height,
    );
    await p.close();
  }
} finally {
  await b.close();
}
