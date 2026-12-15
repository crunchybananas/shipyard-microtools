import { chromium } from "playwright";
import assert from "node:assert/strict";
import { isDeepStrictEqual } from "node:util";
import { morning, west, east, close } from "./crossroads.mjs";
import { step, restore } from "./build/sim.js";
const origin = JSON.stringify(morning()),
  size = { width: 1280, height: 800 };
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-gpu"],
});
const film = process.argv.includes("--film"),
  shot = process.argv.includes("--shot");
try {
  const p = await browser.newPage({
    viewport: size,
    ...(film ? { recordVideo: { dir: "node_modules", size } } : {}),
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(10000);
  const hit = (id) => p.click("#" + id);
  const save = async () => {
    await hit("save");
    return restore(await p.evaluate(() => localStorage["oakmoot.v2"]));
  };
  await p.goto("http://127.0.0.1:8743/realm-rebuild/");
  await p.waitForFunction(() => !document.querySelector("#arrival"));
  await p.evaluate((raw) => (localStorage["oakmoot.v2"] = raw), origin);
  await hit("load");
  await hit("map");
  await p.waitForTimeout(150);
  const pt = await p.evaluate(async () =>
    (await import("./build/engine.js")).groundProjector()(-6, 3, 4),
  );
  await p.mouse.click(pt.x, pt.y);
  await hit("inspect");
  await p.waitForTimeout(1120);
  await hit("traffic");
  const start = await save();
  await p.waitForTimeout(Math.max(0, (close - start.tick) * 50 - 55));
  await hit("toggle");
  await p.locator('#gatePins [data-focus][data-state="Closed"]').waitFor();
  await p.waitForTimeout(495);
  const name = await p.locator("#journeys text:visible").textContent();
  assert.ok(["Brynne", "Sibyl"].includes(name), name);
  assert.equal(await p.innerText("#ride"), "Follow " + name);
  await hit("ride");
  await p.locator("#status").filter({ hasText: name }).waitFor();
  assert.equal(await p.locator("#journeys text").count(), 0);
  await p.waitForTimeout(name === "Sibyl" ? 2050 : 2910);
  if (shot) await p.screenshot({ path: "ride.jpg", quality: 94 });
  await p.waitForTimeout(name === "Sibyl" ? 2480 : 4890);
  const saved = await save();
  let found = false;
  for (let t = close - 10; t <= close + 10; t++) {
    const s = restore(origin);
    while (s.tick < t) step(s);
    const w = s.workers.find((a) => a.name === name);
    if (
      !w.cargo ||
      !w.path.some((a) => a.z === 3 && Math.abs(a.x - west(s).x) <= 1)
    )
      continue;
    step(s, { tick: t, type: "closeWhenClear", id: west(s).id });
    let crossed = false,
      delivered = false;
    while (s.tick < saved.tick) {
      step(s);
      if (w.cargo && w.z === 15 && Math.abs(w.x / 5 - east(s).x) <= 1)
        crossed = true;
      if (crossed && !w.cargo) delivered = true;
    }
    if (isDeepStrictEqual(s, saved)) {
      assert.ok(delivered);
      console.log(name, "west to east through open gate, delivered", t, s.tick);
      found = true;
      break;
    }
  }
  assert.ok(found);
  await hit("cancel");
  await p.waitForTimeout(1250);
  assert.equal(await p.innerText("#toggle"), "Open gate");
  assert.equal(await p.innerText("#traffic"), "Close-up");
  await hit("inspect");
  await p.waitForTimeout(1050);
  assert.equal(await p.innerText("#inspect"), "Inspect");
  assert.deepEqual(errors, []);
  const video = p.video();
  await p.close();
  if (film) {
    await video.saveAs("ride.webm");
    await video.delete();
  }
} finally {
  await browser.close();
}
