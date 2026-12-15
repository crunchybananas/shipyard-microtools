import { chromium } from "playwright";
import { restore, linkedWalls, projectDue } from "./build/sim.js";
import assert from "node:assert/strict";
async function crewCity() {
  const { initial, step, enclosure } = await import("./build/sim.js");
  const s = initial();
  function send(type, data) {
    const err = step(s, { type, ...data, tick: s.tick });
    if (err) throw Error(err);
  }
  send("build", {
    plans: [
      ...enclosure(s, { x: -12, z: -6 }, { x: 12, z: 6 }).plans,
      { kind: "gate", x: 12, z: 3, vertical: false },
      { kind: "wall", x: 18, z: 21, vertical: false },
      { kind: "farm", x: 0, z: 0, vertical: false },
      { kind: "home", x: 0, z: 6, vertical: false },
      { kind: "home", x: -6, z: 6, vertical: false },
    ],
  });
  for (let i = 0; i < 2400; i++) step(s);
  localStorage["oakmoot.v2"] = JSON.stringify(s);
}
const shot = process.argv.includes("--shot"),
  film = process.argv.includes("--film");
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
try {
  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [568, 320],
    [1280, 800],
  ]) {
    const desktop = width === 1280,
      size = { width, height };
    const p = await b.newPage({
      viewport: size,
      hasTouch: !desktop,
      ...(desktop && film
        ? { recordVideo: { dir: "node_modules", size } }
        : {}),
    });
    p.setDefaultTimeout(9500);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const hit = (id) => (desktop ? p.click("#" + id) : p.tap("#" + id));
    const read = async () => {
      await hit("save");
      return restore(await p.evaluate(() => localStorage["oakmoot.v2"]));
    };
    const status = async (text, timeout = 9500) =>
      p.locator("#status").filter({ hasText: text }).waitFor({ timeout });
    const tap = async (x, z) => {
      const point = await p.evaluate(
        async ({ x, z }) =>
          (await import("./build/engine.js")).groundProjector()(x, z),
        { x, z },
      );
      if (desktop) await p.mouse.click(point.x, point.y);
      else await p.touchscreen.tap(point.x, point.y);
    };
    const snap = async (name) => {
      if (shot) await p.screenshot({ path: name + ".jpg", quality: 93 });
    };
    await p.goto("http://127.0.0.1:8743/realm-rebuild/");
    await status("Choose a building");
    await p.evaluate(crewCity);
    await hit("load");
    await hit("map");
    await tap(0, 9);
    await hit("wallCrew");
    await p.getByText("Upgrade · 17").waitFor();
    assert.ok(
      await p.evaluate(() => {
        const d = document.querySelector("#wallBook");
        return (
          d.scrollHeight <= d.clientHeight + 1 &&
          d.scrollWidth <= d.clientWidth + 1
        );
      }),
    );
    if (width === 390 || desktop) await snap("walls-" + width);
    if (desktop) await p.waitForTimeout(990);
    await hit("wallApply");
    await status("17 projects");
    const pending = await read();
    assert.equal(pending.sites.filter((h) => h.request === "Stone").length, 17);
    if (!desktop) {
      await hit("load");
      await hit("map");
      await tap(0, 9);
      await hit("orders");
      assert.equal(await p.locator(".project").count(), 17);
      assert.equal(await p.locator(".project progress:visible").count(), 0);
      assert.equal(
        await p
          .locator(".project span")
          .filter({ hasText: "Waiting for stone" })
          .count(),
        17,
      );
      await p.locator("#project4 select").selectOption("Hold");
      await p.locator('#project4[data-state="hold"]').waitFor();
      await p.getByRole("button", { name: "Done" }).tap();
      await hit("wallCrew");
      await p.getByText("Unqueue · 17").waitFor();
      await hit("wallApply");
      await status("Choose a building");
      assert.ok(
        (await read()).sites.every((h) => !projectDue(h) && !h.schedule),
      );
      await tap(0, 9);
      await hit("toggle");
      await status("Closed");
      await hit("weather");
      await status("Damaged");
      await hit("weather");
      await status("Breached");
      await hit("wallCrew");
      await p
        .locator("#wallInfo")
        .filter({ hasText: "the bridge and 20 plots" })
        .waitFor();
      if (width === 390) await snap("walls-risk");
      await hit("wallStone");
      await p.locator("#wallInfo.risk").waitFor();
      await hit("wallExit");
      await status("Breached");
    } else {
      await hit("speed");
      await hit("speed");
      for (const [x, z] of [
        [-6, 0],
        [6, 6],
        [-12, -6],
      ]) {
        await hit("quarry");
        await tap(x, z);
        await hit("place");
        await p.waitForTimeout(150);
      }
      await p.waitForTimeout(4100);
      const mid = await read();
      assert.ok(
        mid.sites.some((h) => h.request) &&
          mid.sites.some((h) => h.upgrade || h.masonry),
      );
      await p.reload();
      await status("Choose a building");
      await hit("load");
      await hit("speed");
      await hit("speed");
      const aim = (view) =>
        p.evaluate(
          async (view) =>
            Object.assign((await import("./build/engine.js")).cam, view),
          view,
        );
      await aim({ x: 0, z: 1, yaw: -0.38, dist: 39, pitch: 0.72 });
      await status("Choose a building", 51000);
      await p.waitForTimeout(450);
      await snap("masonry-town");
      const city = await read();
      assert.ok(linkedWalls(city, 3).every((h) => h.masonry && h.hp === 3));
      assert.equal(city.sites.filter((h) => h.masonry).length, 17);
      await hit("map");
      for (const x of [-6, 0, 6]) {
        await tap(x, 9);
        for (let hp = 2; hp >= 0; hp--) {
          await hit("weather");
          await status(hp + "/3");
        }
      }
      await hit("wallCrew");
      await p.getByText("Repair · 3").waitFor();
      await p.waitForTimeout(690);
      await hit("wallApply");
      await status("Choose a building");
      const fixed = await read();
      assert.ok(linkedWalls(fixed, 3).every((h) => h.masonry && h.hp === 3));
      assert.ok(fixed.sites[2].open);
      console.log(
        "Built all 17 stone sections after mid-job reload, then repaired three breaches",
        fixed.tick,
      );
      await aim({ x: 0, z: 6, yaw: -0.31, dist: 24, pitch: 0.49 });
      await p.waitForTimeout(1090);
    }
    assert.deepEqual(errors, []);
    console.log("Wall order passed", width, height);
    const clip = p.video();
    await p.close();
    if (clip) {
      await clip.saveAs("walls.webm");
      await clip.delete();
    }
  }
} finally {
  await b.close();
}
