import { benchmark } from "./expansion.mjs";
import { restore, step } from "./build/sim.js";
import assert from "node:assert/strict";
import { chromium } from "playwright";
const s = benchmark(true).state;
while (s.tick < 4630) step(s);
const w = s.workers.find((w) => w.name === "Dahlia");
assert.ok(w.phase === "At home" && w.time >= 1200);
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
try {
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(16000);
  const hit = (id) => p.tap("#" + id);
  const ready = () =>
    p.waitForFunction(() => !document.querySelector("#arrival"));
  const save = async () => {
    await hit("save");
    const state = restore(await p.evaluate(() => localStorage["oakmoot.v2"]));
    while (s.tick < state.tick) step(s);
    assert.deepEqual(state, s);
  };
  await p.goto("http://127.0.0.1:8743/realm-rebuild/");
  await ready();
  await p.evaluate(
    (raw) => (localStorage["oakmoot.v2"] = raw),
    JSON.stringify(s),
  );
  await hit("load");
  await hit("stores");
  const row = p.locator("#member" + w.id);
  await row.scrollIntoViewIfNeeded();
  assert.match(await row.locator("span").textContent(), /At home · 1h/);
  assert.ok(await row.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
  await p.locator("#roster form button").tap();
  await save();
  assert.equal(w.phase, "At home");
  await p.reload();
  await ready();
  await hit("load");
  await hit("stores");
  await p.getByRole("button", { name: "Follow Dahlia" }).tap();
  await hit("speed");
  const wait = (phase) =>
    p.locator("#status").filter({ hasText: phase }).waitFor();
  await wait("To the croft");
  await hit("trail");
  await wait("Harvesting");
  const rect = await p.locator("#save").boundingBox();
  await save();
  assert.equal(w.phase, "Harvesting");
  // Let the one-pixel button:active press lift before comparing positions.
  await p.waitForFunction(() => !document.querySelector("#save:active"));
  assert.deepEqual(await p.locator("#save").boundingBox(), rect);
  assert.equal(
    await p
      .locator("#save.saved")
      .evaluate((el) => getComputedStyle(el, "::after").content),
    '"✓"',
  );
  assert.match(await p.locator("#status").innerText(), /Dahlia/);
  const farm = s.sites.find((h) => h.id === w.job),
    output = farm.output;
  await wait("Hauling grain");
  await save();
  assert.equal(w.cargo, 3);
  await wait("Idle");
  await save();
  assert.equal(farm.output, output + 3);
  assert.deepEqual(errors, []);
  console.log(
    "Dahlia returned from home, picked up and delivered three grain after reload",
    s.tick,
  );
} finally {
  await b.close();
}
