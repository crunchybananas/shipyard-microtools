import { annexes } from "./build/annex.js";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { Layout } from "./build/layout.js";
import { initial, complete, step } from "./build/sim.js";
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
try {
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
    [320, 568],
    [568, 320],
  ]) {
    const size = { width, height },
      desktop = width === 1280;
    const p = await b.newPage({
      viewport: size,
      hasTouch: !desktop,
    });
    const errors = [];
    try {
      p.on("pageerror", (e) => errors.push(e.message));
      p.setDefaultTimeout(22000);
      const ready = () =>
        p.waitForFunction(() => !document.querySelector("#arrival"));
      const hit = (id) => (desktop ? p.click("#" + id) : p.tap("#" + id));
      await p.goto("http://127.0.0.1:8743/realm-rebuild/");
      await ready();

      const fresh = initial();
      const l = new Layout();
      l.marketQuarter();
      assert.equal(
        step(fresh, { type: "build", tick: 0, plans: l.plans(fresh) }),
        "",
      );
      while (fresh.tick < 3490) step(fresh);
      assert.ok(fresh.sites.every(complete));
      const send = (type, id, data = {}) =>
        assert.equal(step(fresh, { type, id, tick: fresh.tick, ...data }), "");
      send("pave", 6);
      send("charter", 6);
      const a = annexes(fresh, fresh.sites[5])[0];
      send("build", 0, { plans: a.plans, link: a.draft.link });

      while (fresh.tick < 5894) step(fresh);
      const sites = fresh.sites;
      await p.evaluate(
        (raw) => (localStorage["oakmoot.v2"] = raw),
        JSON.stringify(fresh),
      );
      await hit("load");
      await hit("map");
      await p.waitForTimeout(460);
      const measure = async () =>
        p.evaluate(async (sites) => {
          const { groundProjector, cam } = await import("./build/engine.js");
          const project = groundProjector();
          const top = Math.max(
            ...["header", "nav"].map(
              (q) => document.querySelector(q).getBoundingClientRect().bottom,
            ),
          );
          const bottom = document
            .querySelector("#controls")
            .getBoundingClientRect().top;
          const coords = sites.map(({ id, x, z }) => ({
            id,
            ...project(x, z),
          }));
          return { top, bottom, cam, coords };
        }, sites);
      const { top, bottom, cam, coords } = await measure();
      for (const { id, x, y } of coords)
        assert.ok(
          x > 0 && x < width && y > top && y < bottom,
          JSON.stringify({ width, height, id, x, y, top, bottom, cam }),
        );
      const tap = async (id, button) => {
        const { x, y } = coords.find((p) => p.id === id);
        await (desktop ? p.mouse.click(x, y) : p.touchscreen.tap(x, y));
        await p.locator("#" + button).waitFor({ timeout: 2900 });
        await hit("cancel");
      };
      for (const h of sites.filter((h) => h.kind === "gate"))
        await tap(h.id, "toggle");
      await tap(40, "fitGate");
      await tap(29, "cart");
      await tap(20, "fitGate");
      await tap(32, "remove");
      assert.deepEqual(errors, []);
      console.log(
        width,
        cam.dist,
        coords.length,
        "sites in bounds, all gates and four edge picks passed",
      );
    } finally {
      if (!p.isClosed()) await p.close();
    }
  }
} finally {
  await b.close();
}
