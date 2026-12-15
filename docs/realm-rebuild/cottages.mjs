import { chromium } from "playwright";
import assert from "node:assert/strict";
import { designs, complete } from "./build/sim.js";

const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
try {
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
  ]) {
    const p = await b.newPage({ viewport: { width, height }, hasTouch: true });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(5000);
    const hit = (id) => (width >= 1000 ? p.click("#" + id) : p.tap("#" + id));
    const touch = await p.context().newCDPSession(p);
    const tap = async ({ x, z }, panned = false) => {
      const [u, v, tag] = await p.evaluate(
        async ([x, z]) => {
          const { x: u, y: v } = (
            await import("./build/engine.js")
          ).groundProjector()(x, z);
          return [u, v, document.elementFromPoint(u, v)?.tagName];
        },
        [x, z],
      );
      if (!panned && width === 390 && u > width - 12) {
        for (const [type, x] of [
          ["touchStart", 300],
          ["touchMove", 140],
          ["touchEnd", 0],
        ]) {
          await touch.send("Input.dispatchTouchEvent", {
            type,
            touchPoints: x ? [{ x, y: 400 }] : [],
          });
        }
        await p.waitForTimeout(180);
        return tap({ x, z }, true);
      }
      assert.equal(tag, "CANVAS", JSON.stringify({ x, z, u, v, width }));
      if (width >= 1000) await p.mouse.click(u, v);
      else await p.touchscreen.tap(u, v);
    };
    const save = async () => {
      await hit("save");
      return p.evaluate(() => JSON.parse(localStorage["oakmoot.v2"]));
    };
    await p.goto("http://127.0.0.1:8743/realm-rebuild/");
    await p.getByText("Choose a building", { exact: false }).waitFor();
    await hit("speed");
    await hit("speed");
    await hit("map");
    for (const [i, name] of designs.entries()) {
      await hit("home");
      const design = p.locator("#design");
      await design.waitFor();
      for (
        let j = 0;
        j < 4 && !(await design.textContent()).includes(name);
        j++
      ) {
        const current = await design.textContent();
        await hit("design");
        await p.waitForFunction(
          (previous) =>
            document.querySelector("#design").textContent !== previous,
          current,
        );
      }
      assert.ok((await design.textContent()).includes(name));
      await tap({ x: 6 * (i - 1), z: 6 });
      await hit("place");
      await p.locator("#place").waitFor({ state: "hidden" });
    }
    const row = (s) =>
      s.sites.slice(2).map((h) => [h.x, h.z, h.paint, h.facing]);
    const expected = designs.map((_, i) => [6 * (i - 1), 6, i, 0]);
    let state = await save();
    assert.deepEqual(row(state), expected);
    for (let i = 0; i < 45 && !state.sites.every(complete); i++) {
      await p.waitForTimeout(500);
      state = await save();
    }
    assert.ok(state.sites.every(complete));
    await p.reload();
    await p.getByText("Choose a building", { exact: false }).waitFor();
    await hit("load");
    assert.deepEqual(row(await save()), expected);
    if (width === 1280 && process.argv.includes("--shot")) {
      await p.evaluate(async () =>
        Object.assign((await import("./build/engine.js")).cam, {
          x: 3,
          z: 6,
          yaw: 0.12,
          dist: 22.2,
          pitch: 0.33,
        }),
      );
      for (const file of ["cottages", "hearths"]) {
        if (file === "hearths") for (let i = 0; i < 3; i++) await hit("light");
        await p.waitForTimeout(400);
        await p.screenshot({
          path: file + ".jpg",
          clip: { x: 32, y: 128, width: 1216, height: 480 },
          quality: 94,
        });
      }
    }
    await hit("map");
    for (const [i, name] of designs.entries()) {
      await tap({ x: 6 * (i - 1), z: 6 });
      await p.locator("#status").filter({ hasText: name }).waitFor();
    }
    assert.deepEqual(errors, []);
    console.log(
      width,
      height,
      "four cottage styles placed, built, reloaded and selected",
    );
    await p.close();
  }
} finally {
  await b.close();
}
