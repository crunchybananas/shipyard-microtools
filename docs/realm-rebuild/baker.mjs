import { chromium } from "playwright";
import { restore, ovenCost, breadPrice, breadExport } from "./build/sim.js";
import assert from "node:assert/strict";
async function town() {
  const { initial, step, restore } = await import("./build/sim.js");
  const s = initial();
  const send = (type, data = {}) => {
    const message = step(s, { type, tick: s.tick, ...data });
    if (message) throw Error(message);
  };
  const until = (f) => {
    while (!f()) {
      if (s.tick > 5000) throw Error("timeout");
      step(s);
    }
  };
  send("build", {
    plans: [
      ["market", 0, 6],
      ["farm", -6, 6],
      ["farm", 6, 6],
    ].map(([kind, x, z]) => ({ kind, x, z, vertical: false })),
  });
  until(() => s.coins >= 12);
  localStorage["oakmoot.v2"] = JSON.stringify(s);
}
const shot = process.argv.includes("--shot"),
  film = process.argv.includes("--film");
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
try {
  for (const [width, height] of [
    [390, 844],
    [1280, 800],
  ]) {
    const desktop = width > 1000,
      size = { width, height };
    const p = await b.newPage({
      viewport: size,
      hasTouch: !desktop,
      ...(desktop && film
        ? { recordVideo: { dir: "node_modules", size } }
        : {}),
    });
    p.setDefaultTimeout(13000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const hit = (id) => (desktop ? p.click("#" + id) : p.tap("#" + id));
    const ready = () =>
      p.waitForFunction(() => !document.querySelector("#arrival"));
    const status = (text) =>
      p.locator("#status").filter({ hasText: text }).waitFor();
    const read = async () => {
      await hit("save");
      return restore(await p.evaluate(() => localStorage["oakmoot.v2"]));
    };
    const snap = async (name) => {
      if (shot) await p.screenshot({ path: name + ".jpg", quality: 93 });
    };
    const select = async () => {
      await hit("map");
      const a = await p.evaluate(async () =>
        (await import("./build/engine.js")).groundProjector()(0, 6),
      );
      if (desktop) await p.mouse.click(a.x, a.y);
      else await p.touchscreen.tap(a.x, a.y);
    };
    const aim = async (x, z, yaw, dist, pitch) =>
      p.evaluate(
        async (view) =>
          Object.assign((await import("./build/engine.js")).cam, view),
        { x, z, yaw, dist, pitch },
      );
    await p.goto("http://127.0.0.1:8743/realm-rebuild/");
    await ready();
    await p.evaluate(town);
    await hit("load");
    await select();
    await status("Market");
    await p.waitForTimeout(330);
    await hit("bakehouse");
    await status("Building bakehouse");
    await hit("speed");
    await hit("speed");
    await aim(0, 6, -0.53, desktop ? 13 : 17, 0.46);
    await status("Baking");
    await hit("speed");
    await p.waitForTimeout(1060);
    await aim(0.18, 6.39, 0.467, desktop ? 9.26 : 14.27, 0.296);
    await p.waitForTimeout(270);
    await snap(desktop ? "bakehouse" : "baker-phone");
    const mid = await read();
    assert.equal(mid.coins, 0);
    assert.equal(mid.sites[2].bakery, "ready");
    const baker = mid.workers.find((w) => w.phase === "Baking");
    assert.ok(baker);
    if (!desktop) {
      await p.reload();
      await ready();
      await hit("load");
      await select();
    } else {
      await aim(0.5, 7.55, 1.06, 4.7, 0.216);
      await p.waitForTimeout(430);
      await snap("baking");
    }
    await status(ovenCost + breadPrice + " crowns earned");
    const local = await read();
    assert.equal(local.coins, breadPrice);
    await hit("tradeRoute");
    await hit("speed");
    await hit("speed");
    await aim(0.24, 6, -0.46, desktop ? 12.6 : 17, 0.32);
    await status("Crossing river");
    const out = await read();
    const runner = out.workers.find((w) => w.bread);
    assert.ok(runner);
    await hit("stores");
    const worker = p.getByRole("button", { name: "Follow " + runner.name });
    if (desktop) await worker.click();
    else await worker.tap();
    await status("Crossing river");
    await hit("speed");
    await p.waitForTimeout(1000);
    if (desktop) await snap("bread-run");
    await hit("speed");
    await hit("speed");
    await status("Bringing crowns");
    await p.waitForFunction(
      (n) =>
        document.querySelector("#stores").textContent.includes(n + " crowns"),
      breadPrice + breadExport,
    );
    const returned = await read();
    assert.equal(returned.coins, breadPrice + breadExport);
    assert.equal(returned.sites[2].output, ovenCost + breadPrice + breadExport);
    assert.deepEqual(errors, []);
    console.log(
      width,
      baker.name,
      "baked",
      mid.tick,
      "local and export proceeds",
      returned.coins,
    );
    await p.waitForTimeout(470);
    const video = p.video();
    await p.close();
    if (video) {
      await video.saveAs("baker.webm");
      await video.delete();
    }
  }
} finally {
  await b.close();
}
