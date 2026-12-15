import { chromium } from "playwright";
import assert from "node:assert/strict";
import { streetTown, pins } from "./street-town.mjs";
import { streetPlan, paved } from "./build/sim.js";
const s = streetTown(),
  q = streetPlan(s, pins);
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
try {
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
    [320, 568],
    [568, 320],
  ]) {
    const p = await b.newPage({ viewport: { width, height }, hasTouch: true });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(5000);
    const hit = (id) => (width >= 1000 ? p.click("#" + id) : p.tap("#" + id));
    const tap = async ({ x, z }) => {
      const [u, v, tag] = await p.evaluate(
        async ([x, z]) => {
          const { x: u, y: v } = (
            await import("./build/engine.js")
          ).groundProjector()(x, z);
          return [u, v, document.elementFromPoint(u, v)?.tagName];
        },
        [x, z],
      );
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
    await p.evaluate(
      (s) => (localStorage["oakmoot.v2"] = JSON.stringify(s)),
      s,
    );
    await hit("load");
    await hit("map");
    await tap({ x: 6, z: 0 });
    await hit("streets");
    await p.getByText("Streets · start", { exact: false }).waitFor();
    await tap({ x: -6, z: 3 });
    await p.getByText("No passage", { exact: false }).waitFor();
    for (const point of pins) await tap(point);
    await p
      .locator("#place")
      .filter({ hasText: "Pave · " + q.cost })
      .waitFor();
    if (width >= 1000) await p.keyboard.press("Backspace");
    else await hit("undo");
    await tap(pins.at(-1));
    await p
      .locator("#place")
      .filter({ hasText: "Pave · " + q.cost })
      .waitFor();
    if (process.argv.includes("--shot") && (width === 1280 || width === 390))
      await p.screenshot({ path: "streets-" + width + ".jpg", quality: 92 });
    await hit("place");
    const paths = (state) =>
      Object.keys(state.tracks).filter((k) => state.tracks[k] === paved);
    const expected = q.cells.map((p) => String(p.x + 64 * p.z)).sort();
    assert.deepEqual(paths(await save()).sort(), expected);
    await p.reload();
    await p.getByText("Choose a building", { exact: false }).waitFor();
    await hit("load");
    assert.deepEqual(paths(await save()).sort(), expected);
    assert.deepEqual(errors, []);
    console.log(width, height, expected.length, "m restored");
    await p.close();
  }
} finally {
  await b.close();
}
