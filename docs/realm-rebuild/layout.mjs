import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
try {
  for (const [width, height] of [
    [568, 320],
    [1280, 800],
    [390, 844],
    [320, 568],
  ]) {
    const p = await b.newPage({ viewport: { width, height }, hasTouch: true });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(11500);
    const desktop = width >= 1000;
    const hit = (id) => (desktop ? p.click("#" + id) : p.tap("#" + id));
    const ready = () =>
      p.getByText("Choose a building", { exact: false }).waitFor();
    const status = (text) =>
      p.locator("#status").filter({ hasText: text }).waitFor();
    const saved = async () => {
      await hit("save");
      return p.evaluate(() => JSON.parse(localStorage["oakmoot.v2"]));
    };
    await p.goto("http://127.0.0.1:8743/realm-rebuild/");
    await ready();
    await hit("home");
    await hit("layout");
    await status("0 plots");
    const view = await p.evaluate(async () => ({
      ...(await import("./build/engine.js")).cam,
    }));
    const tap = async (x, z) => {
      const a = view.pitch;
      const k =
        (height * 1.05) /
        (view.dist + 1.85 * Math.sin(a) - (z - view.z) * Math.cos(a));
      const u = width / 2 + (x - view.x) * k,
        v = height / 2 + ((z - view.z) * Math.sin(a) + 1.85 * Math.cos(a)) * k;
      assert.ok(
        await p.evaluate(
          ([u, v]) => document.elementFromPoint(u, v)?.tagName === "CANVAS",
          [u, v],
        ),
        "Plot hidden at " + x + "," + z + " in " + width,
      );
      if (desktop) await p.mouse.click(u, v);
      else await p.touchscreen.tap(u, v);
    };
    for (const [x, z] of [
      [-18, -6],
      [18, -6],
      [18, 18],
      [-18, 18],
    ]) {
      await tap(x, z);
      await hit("undo");
    }
    if (process.argv.includes("--grains")) {
      await hit("farm");
      const icons = new Set();
      for (const [i, name] of ["Wheat", "Millet", "Oats", "Barley"].entries()) {
        if (i) await hit("design");
        await status(name);
        icons.add(await p.locator("#farm img").getAttribute("src"));
        await tap(i * 6 - 12, 6);
      }
      assert.equal(icons.size, 4);
      await status("4 plots");
      await hit("fill");
      await tap(-12, 12);
      await tap(6, 12);
      await status("8 plots");
      await hit("undo");
      await status("4 plots");
      if (width === 390 && process.argv.includes("--shot"))
        await p.screenshot({ path: "cropland-plan.jpg", quality: 94 });
      await hit("place");
      await p.waitForFunction(() => document.querySelector("#place").hidden);
      const check = async () =>
        assert.deepEqual(
          (await saved()).sites.slice(2).map((h) => h.crop ?? 0),
          [0, 1, 2, 3],
        );
      await check();
      await p.reload();
      await ready();
      await hit("load");
      await check();
      assert.deepEqual(errors, []);
      console.log(width, "four crops, fill, undo, save and reload passed");
      await p.close();
      continue;
    }
    if (process.argv.includes("--fill")) {
      await hit("hall");
      await tap(0, 0);
      await hit("market");
      await tap(0, 6);
      await hit("farm");
      await hit("fill");
      await tap(-12, 6);
      await tap(12, 6);
      await status("6 plots");
      await hit("home");
      await hit("fill");
      await tap(-18, -6);
      await status("opposite");
      assert.ok(await p.isDisabled("#place"));
      await hit("undo");
      await status("first corner");
      assert.ok(await p.isHidden("#anchor"));
      await tap(-18, -6);
      await tap(18, 18);
      await status("33 plots");
      await hit("undo");
      await status("6 plots");
      await hit("fill");
      await tap(18, 18);
      await tap(-18, -6);
      await status("33 plots");
      await hit("boundary");
      await status("23 walls");
      if (!desktop) {
        const variants = await p
          .locator("#lotPins img.home")
          .evaluateAll((imgs) => new Set(imgs.map((i) => i.src)).size);
        assert.equal(variants, 4);
      }
      if (process.argv.includes("--shot") && width === 390) {
        await p.waitForTimeout(350);
        await p.screenshot({ path: "fill-phone.jpg", quality: 93 });
      }
      assert.equal((await saved()).sites.length, 2);
      await hit("place");
      await status("projects");
      const town = await saved();
      assert.equal(town.sites.length, 59);
      assert.equal(town.sites.filter((h) => h.kind === "farm").length, 4);
      assert.equal(town.sites.filter((h) => h.kind === "home").length, 28);
      assert.equal(town.sites[2].kind, "gate");
      const plans = (s) =>
        s.sites.map(({ x, z, kind, paint, facing }) => ({
          x,
          z,
          kind,
          paint,
          facing,
        }));
      await p.reload();
      await ready();
      await hit("load");
      await status("restored");
      assert.deepEqual(plans(await saved()), plans(town));
      assert.deepEqual(errors, []);
      console.log(
        "Two fills, undo, enclosure, 57 orders and restore passed",
        width,
        height,
      );
      await p.close();
      continue;
    }
    await tap(6, 0);
    await status("reserved");
    await tap(-6, 0);
    await hit("design");
    await hit("rotate");
    await tap(-6, 6);
    await hit("farm");
    await tap(0, 6);
    await tap(0, 12);
    await tap(0, 12);
    await status("3 plots");
    await hit("market");
    await tap(0, 6);
    await hit("undo");
    await tap(0, 12);
    await hit("wood");
    await tap(-6, 12);
    await hit("quarry");
    await tap(6, 12);
    await hit("hall");
    await tap(0, 0);
    await tap(6, 6);
    await status("Only one");
    await hit("home");
    await tap(6, 6);
    await hit("boundary");
    await status("11 walls");
    await tap(-9, 6);
    await p.locator("#place").filter({ hasText: "20" }).waitFor();
    if (process.argv.includes("--shot") && (desktop || width === 390)) {
      await p.waitForTimeout(200);
      await p.screenshot({
        path: desktop ? "layout.jpg" : "layout-phone.jpg",
        quality: 93,
      });
    }
    if (!desktop) assert.equal(await p.locator("#lotPins img").count(), 9);
    assert.equal((await saved()).sites.length, 2);
    await hit("place");
    await status("projects");
    assert.equal(await p.locator("#lotPins img").count(), 0);
    const batch = await saved();
    assert.equal(batch.sites.length, 22);
    const gate = batch.sites[2];
    assert.deepEqual([gate.kind, gate.x, gate.z], ["gate", -9, 6]);
    assert.equal(batch.sites.filter((h) => h.kind === "wall").length, 11);
    assert.equal(batch.sites[3].facing, 0);
    assert.equal(batch.sites[4].facing, 1);
    assert.equal(batch.sites[4].paint, (batch.sites[3].paint + 1) % 4);
    assert.equal(batch.sites[5].kind, "farm");
    assert.equal(new Set(batch.workers.map((w) => w.job)).size, 3);
    if (desktop) {
      await p.reload();
      await ready();
      await hit("load");
      await hit("speed");
      await hit("speed");
      await p
        .getByText("Choose a building", { exact: false })
        .waitFor({ timeout: 31000 });
      const built = await saved();
      assert.ok(built.sites.every((h) => h.work === 60));
      assert.ok(built.workers.length > 3);
      assert.ok(built.sites[2].open);
      if (process.argv.includes("--shot")) {
        await hit("reset");
        await ready();
        await p.evaluate(async () =>
          Object.assign((await import("./build/engine.js")).cam, {
            x: 0,
            z: 6,
            pitch: 0.59,
            yaw: -0.57,
            dist: 32,
          }),
        );
        await p.waitForTimeout(550);
        await p.screenshot({ path: "district.jpg", quality: 93 });
      }
      console.log(
        "Completed restored district",
        built.workers.length,
        "workers at tick",
        built.tick,
      );
    }
    assert.deepEqual(errors, []);
    console.log(
      "Eight lots, undo, replacement, moved gate and 20-project order passed",
      width,
      height,
    );
    await p.close();
  }
} finally {
  await b.close();
}
