import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
try {
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
    [568, 320],
  ]) {
    const desktop = width > 1000;
    const p = await b.newPage({
      viewport: { width, height },
      hasTouch: !desktop,
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(9500);
    const hit = (id) => (desktop ? p.click("#" + id) : p.tap("#" + id));
    const ready = () =>
      p.getByText("Choose a building", { exact: false }).waitFor();
    const status = (text) =>
      p.locator("#status").filter({ hasText: text }).waitFor();
    const shot = async (name) => {
      if (process.argv.includes("--shot"))
        await p.screenshot({ path: name + ".jpg", quality: 94 });
    };
    const select = async () => {
      const { x, y } = await p.evaluate(async () => {
        const { groundProjector } = await import("./build/engine.js");
        return groundProjector()(-6, -5.35);
      });
      assert.equal(
        await p.evaluate(
          ([x, y]) => document.elementFromPoint(x, y).tagName,
          [x, y],
        ),
        "CANVAS",
      );
      if (desktop) await p.mouse.click(x, y);
      else await p.touchscreen.tap(x, y);
      await p.locator("#reserveGrain").waitFor();
    };
    const save = async () => {
      await hit("save");
      return p.evaluate(() => JSON.parse(localStorage["oakmoot.v2"]));
    };
    await p.goto("http://127.0.0.1:8743/realm-rebuild/");
    await ready();
    await select();
    assert.equal(await p.isDisabled("#square"), true);
    await hit("cancel");
    await p.locator("#reserveGrain").waitFor({ state: "hidden" });
    await p.evaluate(async () => {
      const { initial, step } = await import("./build/sim.js");
      const s = initial();
      step(s, {
        type: "build",
        tick: s.tick,
        plans: [{ kind: "market", x: 0, z: 6, vertical: false }],
      });
      while (s.coins < 6 && s.tick < 2500) step(s);
      if (s.coins !== 6) throw Error("missing income");
      localStorage["oakmoot.v2"] = JSON.stringify(s);
    });
    await hit("load");
    await select();
    assert.match(await p.innerText("#square"), /6 crowns/);
    await hit("square");
    await p.locator("#square").waitFor({ state: "hidden" });
    const a = await save();
    assert.equal(a.coins, 0);
    assert.equal(Object.values(a.tracks).filter((n) => n === 255).length, 16);
    await p.reload();
    await ready();
    await hit("load");
    await select();
    assert.ok(await p.isHidden("#square"));
    await hit("cancel");
    await p.evaluate(
      async (desktop) =>
        Object.assign((await import("./build/engine.js")).cam, {
          x: -6,
          z: -5.3,
          yaw: 0.41,
          dist: desktop ? 9.45 : 15.7,
          pitch: 0.632,
        }),
      desktop,
    );
    await ready();
    if (desktop) await shot("square");
    if (width === 390) await shot("square-phone");
    const reloaded = await save();
    for (const [k, n] of Object.entries(a.tracks))
      if (n === 255) assert.equal(reloaded.tracks[k], 255);
    assert.deepEqual(errors, []);
    console.log(
      width,
      height,
      "Market income spent on paving the mill, then restored",
    );
    await p.close();
  }
} finally {
  await b.close();
}
