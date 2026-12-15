import assert from "node:assert/strict";
import { chromium } from "playwright";
import { morning } from "./crossroads.mjs";
import { step, restore } from "./build/sim.js";
const s = morning();
while (s.tick < 3707) step(s);
const film = process.argv.includes("--film"),
  size = { width: 1280, height: 800 };
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
try {
  const p = await b.newPage({
    viewport: size,
    hasTouch: true,
    ...(film ? { recordVideo: { dir: "node_modules", size } } : {}),
  });
  p.setDefaultTimeout(10000);
  const errors = [];
  p.on("pageerror", (err) => errors.push(err.message));
  const hit = (id) => p.tap("#" + id);
  const follow = async (name) => {
    await hit("stores");
    await p.getByRole("button", { name: "Follow " + name }).tap();
  };
  const status = (text) =>
    p.locator("#status").filter({ hasText: text }).waitFor();
  await p.goto("http://127.0.0.1:8743/realm-rebuild/");
  await status("Choose a building");
  await p.evaluate(
    (raw) => (localStorage["oakmoot.v2"] = raw),
    JSON.stringify(s),
  );
  await hit("load");
  await follow("Sibyl");
  await status("Supplying market");
  await p.waitForTimeout(1100);
  const yaw = () =>
    p.evaluate(async () => (await import("./build/engine.js")).cam.yaw);
  const before = await yaw();
  await status("Trading");
  if (process.argv.includes("--shot"))
    await p.screenshot({ path: "delivery-lane.jpg", quality: 93 });
  assert.ok(
    Math.abs(before - (await yaw())) < 0.02,
    "Follow turned without player input",
  );
  await p.waitForTimeout(580);
  await hit("save");
  const saved = restore(await p.evaluate(() => localStorage["oakmoot.v2"]));
  let crossed = false;
  while (s.tick < saved.tick) {
    step(s);
    const w = s.workers[6];
    if (w.z === 15 && w.x === -25 && w.cargo === 2) crossed = true;
  }
  assert.ok(crossed);
  assert.deepEqual(saved, s);
  if (film) {
    const video = p.video();
    await p.close();
    await video.saveAs("delivery-lane.webm");
    await video.delete();
  } else {
    for (const [width, height] of [
      [568, 320],
      [320, 568],
      [390, 844],
      [1280, 800],
    ]) {
      await p.setViewportSize({ width, height });
      await follow("Hestia");
      await status("Hestia");
      await p.waitForTimeout(620);
      const frame = await p.evaluate(async () => {
        const { cam, groundProjector } = await import("./build/engine.js");
        const project = groundProjector();
        return {
          foot: project(cam.x, cam.z, 0).y,
          arrow: project(cam.x, cam.z, 2.3).y,
          top: Math.max(
            ...["header", "nav"].map(
              (t) => document.querySelector(t).getBoundingClientRect().bottom,
            ),
          ),
          bottom: document.querySelector("#controls").getBoundingClientRect()
            .top,
        };
      });
      assert.ok(
        frame.foot <= frame.bottom && frame.arrow >= frame.top,
        JSON.stringify(frame),
      );
      console.log(
        width,
        "visible between controls",
        Math.round(frame.arrow),
        Math.round(frame.foot),
      );
    }
    await p.mouse.move(630, 330);
    const original = await yaw();
    await p.mouse.down({ button: "right" });
    await p.mouse.move(770, 330, { steps: 7 });
    await p.mouse.up({ button: "right" });
    await p.waitForTimeout(320);
    assert.ok(Math.abs(original - (await yaw()) - 0.84) < 0.02);
    assert.ok(await p.locator("#refocus").isHidden());
  }
  assert.deepEqual(errors, []);
  console.log("Followed Sibyl through the gate to market", saved.tick);
} finally {
  await b.close();
}
