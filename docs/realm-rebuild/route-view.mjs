import { chromium } from "playwright";
import assert from "node:assert/strict";
import { restore, step } from "./build/sim.js";
import { morning, close, west, east } from "./crossroads.mjs";
const s = morning();
while (s.tick < close) step(s);
assert.equal(
  step(s, { type: "closeWhenClear", tick: s.tick, id: west(s).id }),
  "",
);
while (s.tick < close + 9) step(s);
const raw = JSON.stringify(s);
assert.ok(
  !west(s).open &&
    s.workers[0].path.some((p) => p.z === 3 && Math.abs(p.x - east(s).x) <= 1),
);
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
    const video = p.video(),
      errors = [];
    try {
      p.on("pageerror", (e) => errors.push(e.message));
      p.setDefaultTimeout(11000);
      const ready = () =>
        p.waitForFunction(() => !document.querySelector("#arrival"));
      const hit = (id) => (desktop ? p.click("#" + id) : p.tap("#" + id));
      const save = async () => {
        await hit("save");
        return restore(await p.evaluate(() => localStorage["oakmoot.v2"]));
      };
      const shot = async (name) => {
        if (process.argv.includes("--shot"))
          await p.screenshot({ path: name + ".jpg", quality: 94 });
      };
      await p.goto("http://127.0.0.1:8743/realm-rebuild/");
      await ready();
      await p.evaluate((raw) => (localStorage["oakmoot.v2"] = raw), raw);
      await hit("load");
      await hit("stores");
      const person = p.getByRole("button", { name: "Follow Brynne" });
      if (desktop) await person.click();
      else await person.tap();
      await hit("trail");
      await p.locator('#trail[aria-pressed="true"]').waitFor();
      await p.waitForTimeout(1060);
      const inside = async () => {
        const frame = await p.evaluate(() => {
          const box = document.querySelector("#routeLine").getBBox();
          const top = Math.max(
            ...["header", "nav"].map(
              (t) => document.querySelector(t).getBoundingClientRect().bottom,
            ),
          );
          const bottom = document
            .querySelector("#controls")
            .getBoundingClientRect().top;
          return [
            box.x,
            innerWidth - box.x - box.width,
            box.y - top,
            bottom - box.y - box.height,
          ].map(Math.round);
        });
        assert.ok(Math.min(...frame) >= 0, JSON.stringify({ width, frame }));
        return frame;
      };
      const bounds = await inside();
      if (desktop || width === 390) await shot("route-view-" + width);
      const start = await save();
      assert.ok(start.workers[0].cargo);
      if (desktop) {
        await p.waitForTimeout(2700);
        await inside();
        await p.waitForTimeout(4010);
        await inside();
        await p.waitForTimeout(1160);
      } else {
        await hit("next");
        await p.locator("#status").filter({ hasText: "Ivor" }).waitFor();
        assert.equal(
          await p.locator("#trail").getAttribute("aria-pressed"),
          "true",
        );
        await p.waitForTimeout(930);
        await inside();
      }
      await hit("trail");
      await p.locator('#trail[aria-pressed="false"]').waitFor();
      await p.waitForTimeout(880);
      const final = await save();
      let crossed = false,
        delivered = false;
      while (start.tick < final.tick) {
        step(start);
        const courier = start.workers[0];
        if (courier.z === 15 && Math.abs(courier.x - 30) <= 5 && courier.cargo)
          crossed = true;
        if (crossed && !courier.cargo) delivered = true;
      }
      if (desktop) assert.ok(delivered);
      assert.deepEqual(final, start);
      assert.deepEqual(errors, []);
      console.log(
        width,
        "route margins, close-up and replay passed",
        bounds,
        final.tick,
      );
      if (film) {
        await p.close();
        await video.saveAs("route-view.webm");
      }
    } finally {
      if (!p.isClosed()) await p.close();
      if (video) await video.delete();
    }
  }
} finally {
  await b.close();
}
