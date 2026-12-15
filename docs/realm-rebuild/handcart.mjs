import { chromium } from "playwright";
import assert from "node:assert/strict";
import { cartTown } from "./cart-town.mjs";
import { step, restore, cartCost, cartLoad } from "./build/sim.js";
const town = cartTown();
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
try {
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
    [320, 568],
    [568, 320],
  ]) {
    const size = { width, height },
      desktop = width === 1280,
      film = desktop && process.argv.includes("--film");
    const p = await b.newPage({
      viewport: size,
      hasTouch: !desktop,
      ...(film ? { recordVideo: { dir: "node_modules", size } } : {}),
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(13000);
    const hit = (id) => (desktop ? p.click("#" + id) : p.tap("#" + id));
    const save = async () => {
      await hit("save");
      return restore(await p.evaluate(() => localStorage["oakmoot.v2"]));
    };
    const ready = () =>
      p.waitForFunction(() => !document.querySelector("#arrival"));
    const aim = async (x, z, yaw, dist, pitch) =>
      p.evaluate(
        async (view) =>
          Object.assign((await import("./build/engine.js")).cam, view),
        { x, z, yaw, dist, pitch },
      );
    const tap = async (x, z) => {
      const pt = await p.evaluate(
        async ([x, z]) =>
          (await import("./build/engine.js")).groundProjector()(x, z),
        [x, z],
      );
      if (desktop) await p.mouse.click(pt.x, pt.y);
      else await p.touchscreen.tap(pt.x, pt.y);
    };
    await p.goto("http://127.0.0.1:8743/realm-rebuild/");
    await ready();
    await p.evaluate(
      (raw) => (localStorage["oakmoot.v2"] = raw),
      JSON.stringify(town),
    );
    await hit("load");
    await hit("map");
    await p.waitForTimeout(130);
    await tap(-6, 12);
    await p.locator("#cart:enabled").waitFor();
    assert.match(await p.innerText("#cart"), /9 crowns/);
    await hit("cart");
    await p.locator("#cart").waitFor({ state: "hidden" });
    const order = await save();
    assert.equal(order.coins, town.coins - cartCost);
    assert.equal(order.sites[2].cart, true);
    const farm = order.sites[2],
      amount = farm.output;
    const until = async (t) => {
      const s = await save();
      await p.waitForTimeout(Math.max(0, (t - s.tick) * 50));
    };
    if (desktop) {
      await hit("cancel");
      await aim(-6, 3, 0.37, 9.2, 0.32);
      await until(1530);
      await aim(-6, 11, 0.85, 8.8, 0.52);
      await until(1618);
      await aim(-6, 8, 1.96, 5, 0.34);
      await p.waitForTimeout(470);
      if (process.argv.includes("--shot"))
        await p.screenshot({ path: "handcart.jpg", quality: 94 });
      await hit("map");
      await tap(-6, 3);
      await hit("toggle");
    } else {
      await hit("speed");
      await untilMobile();
    }
    async function untilMobile() {
      await p.waitForFunction(() =>
        document.querySelector("#status").textContent.includes("Hauling grain"),
      );
      await hit("speed");
      await hit("speed");
    }
    const mid = await save();
    const driver = mid.workers.find((w) => w.cart && w.cargo === cartLoad);
    assert.ok(
      driver,
      JSON.stringify([width, mid.tick, mid.workers.map((w) => w.phase)]),
    );
    if (desktop) assert.equal(mid.sites[9].open, false);
    await p.reload();
    await ready();
    await hit("load");
    if (desktop) {
      await aim(-2, 4, 0.28, 12, 0.77);
      await until(1661);
      await aim(-0.76, 3.25, 0.15, 8.4, 0.32);
      await p.waitForTimeout(1530);
      await aim(-5, -2, -0.91, 11, 0.47);
    }
    await hit("speed");
    await p.waitForTimeout(2500);
    const final = await save();
    let crossing = false;
    while (mid.tick < final.tick) {
      step(mid);
      if (
        driver.cargo === cartLoad &&
        driver.z === 15 &&
        Math.abs(driver.x / 5) <= 1
      )
        crossing = true;
    }
    assert.deepEqual(mid, final);
    assert.ok(final.sites[2].output >= amount + cartLoad);
    if (desktop) {
      assert.ok(crossing);
      assert.ok(final.ruts[-1 + 64 * 3]);
      assert.ok(final.ruts[-6 + 64 * 3]);
      if (process.argv.includes("--tracks")) {
        await aim(-3, 4.9, 0.24, 10.8, 0.97);
        await p.waitForTimeout(500);
        await p.screenshot({ path: "cart-tracks.jpg", quality: 94 });
      }
    }
    assert.deepEqual(errors, []);
    console.log(
      width,
      driver.name,
      "restored cart delivery",
      final.tick,
      final.sites[2].output - amount,
    );
    const video = p.video();
    await p.close();
    if (film) {
      await video.saveAs("handcart.webm");
      await video.delete();
    }
  }
} finally {
  await b.close();
}
