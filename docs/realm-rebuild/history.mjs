import assert from "node:assert/strict";
import { chromium } from "playwright";
import { court } from "./gate-access.mjs";
import { restore } from "./build/sim.js";
const village = court();
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
try {
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
    [320, 568],
    [568, 320],
  ]) {
    const p = await b.newPage({ viewport: { width, height }, hasTouch: true });
    p.setDefaultTimeout(12000);
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(e.message);
    });
    p.on("console", (m) => {
      if (m.type() === "error") console.error(m.text().slice(0, 320));
    });
    p.on("requestfailed", (r) =>
      console.error(r.url(), r.failure()?.errorText),
    );
    const hit = (id) => (width > 900 ? p.click("#" + id) : p.tap("#" + id));
    const ready = async () => {
      await p.waitForFunction(
        () =>
          !document.getElementById("arrival") ||
          document.querySelector("#arrival button"),
      );
      assert.equal(await p.locator("#arrival").count(), 0);
      await p.getByText("Choose a building", { exact: false }).waitFor();
    };
    const status = (text) =>
      p.locator("#status").filter({ hasText: text }).waitFor();
    const history = async () => {
      await hit("stores");
      await hit("savesTab");
      assert.ok(
        await p
          .locator("#roster")
          .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      );
    };
    const raw = () => p.evaluate(() => localStorage["oakmoot.v2"]);
    const open = async (label) => {
      await history();
      await p
        .getByRole("button", { name: "Open " + label })
        .first()
        .tap();
      await status("Vale restored");
    };
    const gate = async () => {
      await hit("map");
      const pt = await p.evaluate(async () =>
        (await import("./build/engine.js")).groundProjector()(0, 9),
      );
      await p.touchscreen.tap(pt.x, pt.y);
      await p
        .locator("#weather,#repair")
        .filter({ visible: true })
        .first()
        .waitFor();
    };
    await p.goto("http://127.0.0.1:8743/realm-rebuild/");
    await ready();
    await p.evaluate(
      (s) => (localStorage["oakmoot.v2"] = JSON.stringify(s)),
      village,
    );
    await hit("load");
    await gate();
    await hit("toggle");
    await status("Gate · Closed");
    await hit("save");
    await hit("weather");
    await status("Damaged");
    await hit("save");
    await hit("weather");
    await status("Breached");
    await hit("save");
    const broken = await raw();
    assert.equal(restore(broken).sites[2].hp, 0);
    await p.reload();
    await ready();
    await hit("load");
    await history();
    assert.equal(await p.locator(".snapshot").count(), 5);
    const records = await p.locator(".snapshot").allTextContents();
    assert.match(records[1], /1 breach/);
    assert.match(records[2], /Previous save.*1 damaged/);
    assert.match(records[3], /2 saves ago.*1 closed gate/);
    assert.match(records[4], /3 saves ago/);
    if (process.argv.includes("--shot") && [1280, 390].includes(width))
      await p.screenshot({ path: "history-" + width + ".jpg", quality: 93 });
    await p.getByRole("button", { name: "Open Previous save" }).tap();
    await gate();
    await status("Damaged");
    assert.equal(await raw(), broken);
    await open("Undo load");
    await gate();
    await status("Breached");
    assert.equal(await raw(), broken);
    await p.evaluate(() => (localStorage["oakmoot.v2"] = "broken"));
    await hit("load");
    await status("Cannot open save");
    await open("Previous save");
    await gate();
    await status("Damaged");
    await hit("save");
    assert.equal(restore(await raw()).sites[2].hp, 1);
    await history();
    await hit("projectsTab");
    await hit("villagersTab");
    await p.locator("#member1").waitFor();
    assert.deepEqual(errors, []);
    console.log(
      width,
      "saved gate, earlier damage, undo load and corrupted primary recovery passed",
    );
    await p.close();
  }
} finally {
  await b.close();
}
