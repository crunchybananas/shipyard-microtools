import { chromium } from "playwright";
import { morning, west, east } from "./crossroads.mjs";
import { restore, step } from "./build/sim.js";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
const s = morning(),
  left = west(s).id,
  right = east(s).id;
try {
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
    [320, 568],
    [568, 320],
  ]) {
    const desktop = width > 1000;
    const p = await b.newPage({
      viewport: { width, height },
      hasTouch: !desktop,
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("requestfailed", (r) =>
      console.error(width, r.url(), r.failure()?.errorText),
    );
    p.on("console", (m) => {
      if (m.type() === "error") console.error(width, m.text().slice(0, 260));
    });
    p.setDefaultTimeout(7500);
    const hit = (sel) => (desktop ? p.click(sel) : p.tap(sel));
    const marker = (id) => '.gateMark[data-site="' + id + '"]';
    const check = async (id, state) =>
      p.waitForSelector(marker(id) + '[data-state="' + state + '"]');
    const choose = async (id) => {
      await hit(marker(id));
      await p.waitForSelector(marker(id) + "[aria-pressed=true]");
      assert.equal(await p.inputValue(".gateDetail select"), String(id));
    };
    const action = ".gateActions button:last-child";
    const expect = async (text) =>
      p.locator(action).filter({ hasText: text }).waitFor();
    const save = async () => {
      await hit("#save");
      return restore(await p.evaluate(() => localStorage["oakmoot.v2"]));
    };
    const start = async (world) => {
      await p.evaluate(
        (raw) => (localStorage["oakmoot.v2"] = raw),
        JSON.stringify(world),
      );
      await hit("#load");
      await hit("#stores");
      await hit("#gatesTab");
    };
    const shot = async (name) => {
      if (process.argv.includes("--shot"))
        await p.screenshot({ path: name + ".jpg", quality: 93 });
    };
    await p.goto("http://127.0.0.1:8743/realm-rebuild/");
    await p.waitForFunction(() => !document.querySelector("#arrival"));
    await hit("#stores");
    await hit("#gatesTab");
    await p.getByText("No gates or breaches").waitFor();
    await hit("#roster form button");
    await start(s);
    for (const gate of s.sites.filter((h) => h.kind === "gate"))
      await choose(gate.id);
    for (const id of [left, right, 3]) await check(id, "Open");
    await choose(left);
    await p.locator(".effect").filter({ hasText: "24 m around" }).waitFor();
    if (desktop) await shot("gate-map");
    await hit(action);
    await check(left, "Closed");
    await choose(right);
    await p.locator(".warning").filter({ hasText: "Cuts off" }).waitFor();
    await hit(action);
    await expect("Confirm close");
    await check(right, "Open");
    if (width === 390) await shot("gate-map-risk");
    const visible = await p.evaluate(() => {
      const r = document.querySelector("#roster");
      return [
        r.scrollWidth <= r.clientWidth,
        ...Array.from(
          r.querySelectorAll("button:not([hidden]),select:not([hidden])"),
        )
          .filter((el) => el.offsetWidth > 0)
          .map((el) => {
            const b = el.getBoundingClientRect();
            return (
              b.top >= 0 &&
              b.bottom <= innerHeight &&
              b.left >= 0 &&
              b.right <= innerWidth
            );
          }),
      ];
    });
    assert.ok(visible.every(Boolean), JSON.stringify({ width, visible }));
    await p.selectOption(".gateDetail select", String(left));
    await expect("Open");
    await choose(right);
    assert.doesNotMatch(await p.innerText(action), /Confirm/);
    await hit(action);
    await expect("Confirm close");
    await hit(action);
    await check(right, "Closed");
    await p.locator(".effect").filter({ hasText: "Reconnects" }).waitFor();
    await hit(action);
    await check(right, "Open");
    await hit("#savesTab");
    await hit("#projectsTab");
    await hit("#gatesTab");
    await choose(left);
    await hit(".gateActions button:first-child");
    await p.waitForSelector("#traffic");
    await hit("#weather");
    await p.locator("#status").filter({ hasText: "Damaged" }).waitFor();
    await hit("#weather");
    await p.waitForSelector("#weather", { state: "hidden" });
    await hit("#stores");
    await hit("#gatesTab");
    await check(left, "Breached");
    assert.ok(await p.isHidden(action));
    await hit("#roster form button");
    const broken = await save();
    assert.equal(west(broken).hp, 0);
    assert.ok(east(broken).open);
    await p.reload();
    await p.waitForFunction(() => !document.querySelector("#arrival"));
    await hit("#load");
    await hit("#stores");
    await hit("#gatesTab");
    await check(left, "Breached");
    await choose(left);
    if (width === 320) await shot("gate-map-gap");
    await hit(".gateActions button:first-child");
    await hit("#repair");
    await p.waitForSelector("#repair", { state: "hidden" });
    const replay = await save();
    assert.ok(west(replay).repair);
    if (desktop) {
      await hit("#speed");
      await hit("#speed");
      await hit("#stores");
      await hit("#gatesTab");
      await check(left, "Closed");
      await hit("#roster form button");
      const finished = await save();
      while (replay.tick < finished.tick) step(replay);
      assert.deepEqual(replay, finished);
      assert.equal(west(finished).hp, 2);
      assert.ok(!west(finished).open && !west(finished).repair);
      console.log(
        "Live repair and restored blocking match replay",
        finished.tick,
      );
    }

    assert.deepEqual(errors, []);
    console.log(
      width,
      "select, risk, cancel, confirm, reopen, inspect, breach, reload and repair order passed",
    );
    await p.close();
  }
} finally {
  await b.close();
}
