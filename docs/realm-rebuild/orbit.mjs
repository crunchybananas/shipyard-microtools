import { chromium } from "playwright";
import { plazaTown } from "./commons.mjs";
import { cartTown } from "./cart-town.mjs";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
try {
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
    [568, 320],
  ]) {
    const touch = width !== 1280;
    const p = await b.newPage({ viewport: { width, height }, hasTouch: touch });
    const errors = [];
    p.setDefaultTimeout(6500);
    p.on("pageerror", (e) => errors.push(e.message));
    const hit = (id) => (touch ? p.tap("#" + id) : p.click("#" + id));
    await p.goto("http://127.0.0.1:8743/realm-rebuild/");
    await p.waitForFunction(() => !document.querySelector("#arrival"));
    const load = async (s) => {
      await p.evaluate(
        (raw) => (localStorage["oakmoot.v2"] = raw),
        JSON.stringify(s),
      );
      await hit("load");
    };
    const aim = async (x, z, yaw, dist, pitch) => {
      await p.evaluate(
        async (view) =>
          Object.assign((await import("./build/engine.js")).cam, view),
        { x, z, yaw, dist, pitch },
      );
      await p.waitForTimeout(305);
    };
    const check = async (x, z, h, id) => {
      const q = await p.evaluate(
        async (a) =>
          (await import("./build/engine.js")).groundProjector()(...a),
        [x, z, h],
      );
      assert.equal(
        await p.evaluate(
          ({ x, y }) => document.elementFromPoint(x, y)?.tagName,
          q,
        ),
        "CANVAS",
      );
      if (touch) await p.touchscreen.tap(q.x, q.y);
      else await p.mouse.click(q.x, q.y);
      await p.locator("#" + id).waitFor();
      if (id === "remove")
        await p.locator("#status").filter({ hasText: "Cottage" }).waitFor();
      await hit("cancel");
    };
    await load(plazaTown(true));
    await aim(-9, 2, 2.68, 10, 0.38);
    if (!touch && process.argv.includes("--shot"))
      await p.screenshot({ path: "street-orbit.jpg", quality: 94 });
    await aim(-6, 0, Math.PI, 9, 0.28);
    if (!touch) {
      await p.mouse.move(650, 415);
      await p.mouse.down({ button: "right" });
      await p.mouse.move(605, 414, { steps: 12 });
      await p.mouse.up({ button: "right" });
      await p.waitForTimeout(265);
    }
    await check(-6, 0, 0.68, "cart");
    await aim(-6, -6, 0, 10, 0.36);
    await check(-6, -6, 1.47, "reserveGrain");
    await load(cartTown());
    await aim(0, 3, Math.PI, 10, 0.38);
    await check(0, 3, 2, "toggle");
    await aim(0, 0, 0, 10, 0.38);
    await check(0, 0, 1.45, "remove");
    await hit("reset");
    assert.equal(
      await p.evaluate(
        async () => (await import("./build/engine.js")).cam.dist >= 22,
      ),
      true,
    );
    assert.deepEqual(errors, []);
    console.log(
      width,
      "selected croft through mill, mill, gate through cottage and cottage",
    );
    await p.close();
  }
} finally {
  await b.close();
}
