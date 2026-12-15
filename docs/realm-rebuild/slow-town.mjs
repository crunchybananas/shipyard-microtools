import { chromium } from "playwright";
import { restore } from "./build/sim.js";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
try {
  const p = await b.newPage({
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const url = "http://127.0.0.1:8743/realm-rebuild/";
  const tap = (id) => p.tap("#" + id);
  const ready = () =>
    p.waitForFunction(() => !document.querySelector("#arrival"));
  const text = (word) =>
    p.locator("#status").filter({ hasText: word }).waitFor({ timeout: 11000 });
  const raw = () => p.evaluate(() => localStorage["oakmoot.v2"]);
  await p.goto(url);
  await ready();
  await tap("save");
  const manual = await raw();
  for (const fault of ["missing", "corrupt", "timeout"]) {
    let route;
    await p.route(
      "**/town.json",
      (r) => {
        if (fault === "timeout") {
          route = r;
          return;
        }
        return r.fulfill({
          status: fault === "missing" ? 404 : 200,
          body: "{bad",
        });
      },
      { times: 1 },
    );
    await p.goto(url + "?town", { waitUntil: "commit" });
    await ready();
    await text("Town unavailable");
    if (route) await route.abort().catch(() => {});
    assert.equal(await raw(), manual);
    await tap("visitTown");
    await text("Two wards");
    assert.equal(await raw(), manual);
    await tap("load");
    await text("Vale restored");
    assert.equal(await p.isVisible("#visitTown"), true);
    console.log(fault, "fallback, retry and prior save passed");
  }
  let unlock;
  const held = new Promise((resolve) => (unlock = resolve));
  await p.route(
    "**/town.json",
    async (route) => {
      await held;
      await route.continue();
    },
    { times: 1 },
  );
  await tap("visitTown");
  await tap("farm");
  await tap("place");
  await p.waitForFunction(() => document.querySelector("#place").hidden);
  unlock();
  await p.waitForFunction(() => !document.querySelector("#visitTown").disabled);
  await tap("save");
  const town = restore(await raw());
  assert.equal(town.sites.length, 3);
  assert.equal(town.sites[2].kind, "farm");
  assert.deepEqual(errors, []);
  console.log("Delayed visit preserved a new croft order");
  await p.close();
} finally {
  await b.close();
}
