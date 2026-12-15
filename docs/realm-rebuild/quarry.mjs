import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-gpu"],
});
try {
  const width = 1344,
    height = 840;
  const p = await browser.newPage({
    viewport: { width, height },
    hasTouch: true,
  });
  p.setDefaultTimeout(15000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push([m.text(), m.location()]);
  });
  const ready = () =>
    p.waitForFunction(() => !document.querySelector("#arrival"));
  const hit = async (id) => {
    const control = p.locator("#" + id + ":enabled");
    await control.waitFor();
    const r = await control.boundingBox();
    assert.ok(r);
    await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2);
  };
  const state = async () => {
    await hit("save");
    return p.evaluate(() => JSON.parse(localStorage["oakmoot.v2"]));
  };
  const load = async () => {
    await p.reload();
    await ready();
    await hit("load");
    await p.getByText("Vale restored").waitFor();
    await hit("map");
  };
  const tap = (x, z) => {
    const a = 1.37,
      k = (1.05 * height) / (49 + 1.85 * Math.sin(a) - (z - 7) * Math.cos(a));
    return p.touchscreen.tap(
      width / 2 + x * k,
      height / 2 + k * ((z - 7) * Math.sin(a) + 1.85 * Math.cos(a)),
    );
  };
  const shot = async (name, x, z, yaw, dist, pitch) => {
    if (
      !process.argv.includes("--shot") &&
      !(process.argv.includes("--faces") && name.startsWith("ashlar"))
    )
      return;
    await p.evaluate(
      async (view) =>
        Object.assign((await import("./build/engine.js")).cam, view),
      { x, z, yaw, dist, pitch },
    );
    await p.waitForTimeout(360);
    await p.screenshot({ path: name + ".jpg", quality: 93 });
    await hit("map");
  };
  await p.goto("http://127.0.0.1:8743/realm-rebuild/");
  await ready();
  await hit("speed");
  await hit("speed");
  await hit("map");
  for (const [kind, x, z] of [
    ["quarry", 0, 0],
    ["wall", -6, 3],
    ["gate", 0, 3],
    ["wall", 6, 3],
  ]) {
    await hit(kind);
    await tap(x, z);
    await hit("place");
    if (kind === "quarry") {
      await p.getByText("Choose a building", { exact: false }).waitFor();
      await shot("quarry", 0, 0, -0.8, 9.2, 0.45);
    }
  }
  await p.getByText("Choose a building", { exact: false }).waitFor();
  await p
    .locator("#stores")
    .filter({ hasText: /[3-8] stone/ })
    .waitFor({ timeout: 22000 });
  await hit("speed");
  await tap(0, 3);
  await hit("toggle");
  await p.getByText("Open gate", { exact: true }).waitFor();
  await hit("masonry");
  await hit("cancel");
  for (const x of [-6, 6]) {
    await tap(x, 3);
    await hit("masonry");
    await hit("cancel");
  }
  await p.waitForFunction(() =>
    document.getElementById("hint").textContent.includes("Carrying stone"),
  );
  const hauling = await state();
  assert.ok(
    hauling.workers.some((w) => w.stone && w.phase === "Carrying stone"),
  );
  assert.equal(hauling.sites.filter((h) => h.upgrade || h.masonry).length, 3);
  await load();
  await hit("speed");
  await hit("speed");
  await p.getByText("Choose a building", { exact: false }).waitFor();
  await shot("stonewall", -2, 3, -0.32, 18, 0.34);
  await shot("ashlar", -5.8, 3, 0.315, 9.9, 0.205);
  const built = await state();
  assert.ok(built.sites.slice(3).every((h) => h.masonry && h.hp === 3));
  assert.equal(built.sites[4].open, false);
  await tap(-6, 3);
  for (let hp = 2; hp >= 0; hp--) {
    await hit("weather");
    await p
      .locator("#status")
      .filter({ hasText: hp + "/3" })
      .waitFor();
    if (hp === 1) await shot("ashlar-hit", -5.8, 3, 0.315, 9.9, 0.205);
    if (hp === 1) await shot("chipped", -4.1, 3, -0.11, 13.6, 0.31);
    const s = await state();
    assert.equal(s.sites[3].hp, hp);
  }
  await hit("cancel");
  await load();
  await tap(-6, 3);
  await p.locator("#status").filter({ hasText: "Breached" }).waitFor();
  await shot("ashlar-gap", -5.8, 3, 0.315, 9.9, 0.205);
  await shot("stonegap", -4.1, 3, -0.11, 13.6, 0.31);
  await hit("repair");
  await hit("speed");
  await hit("speed");
  await p.locator("#status").filter({ hasText: "3/3" }).waitFor();
  const fixed = await state();
  assert.equal(fixed.sites[3].hp, 3);
  assert.ok(fixed.sites[3].masonry);
  await hit("cancel");
  await hit("map");
  await tap(0, 3);
  for (let hp = 2; hp >= 0; hp--) {
    await hit("weather");
    await p
      .locator("#status")
      .filter({ hasText: hp + "/3" })
      .waitFor();
    if (hp === 1) await shot("arch-damage", 0, 3, -0.387, 13, 0.32);
    if (!hp) await shot("arch-fall", 0, 3, -0.387, 13, 0.32);
  }
  const breach = await state();
  assert.equal(breach.sites[4].hp, 0);
  await load();
  await tap(0, 3);
  await p.locator("#status").filter({ hasText: "Breached" }).waitFor();
  await shot("arch-gap", 0, 3, -0.387, 13, 0.32);
  await hit("repair");
  await p
    .locator("#status")
    .filter({ hasText: "3/3" })
    .waitFor({ timeout: 21000 });
  const repaired = await state();
  assert.equal(repaired.sites[4].hp, 3);
  assert.equal(repaired.sites[4].open, false);
  assert.ok(repaired.sites[4].masonry);
  console.log("Restored breached stone arch, repaired and checked closed gate");
  assert.deepEqual(errors, []);
  console.log(
    "Quarry delivered",
    fixed.sites[2].output,
    "loads. Closed gate and two upgraded walls survived mid-haul reload, three storms, breach reload and repair",
  );
} finally {
  await browser.close();
}
