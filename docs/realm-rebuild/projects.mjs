import { chromium } from "playwright";
import assert from "node:assert/strict";
async function town() {
  const { initial, step, enclosure } = await import("./build/sim.js");
  const s = initial();
  const send = (type, data) => {
    const msg = step(s, { type, tick: s.tick, ...data });
    if (msg) throw Error(msg);
  };
  send("build", {
    plans: [
      ["farm", -6, 0],
      ["wood", -12, 0],
      ["quarry", 0, 0],
      ["home", 0, 6],
      ["hall", 6, 6],
      ["market", 12, 0],
    ].map(([kind, x, z]) => ({ kind, x, z, vertical: false })),
  });
  send("build", enclosure(s, { x: -12, z: -6 }, { x: 12, z: 6 }));
  localStorage["oakmoot.v2"] = JSON.stringify(s);
}
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
try {
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
    [320, 568],
    [568, 320],
  ]) {
    const p = await b.newPage({ viewport: { width, height }, hasTouch: true });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(12000);
    const hit = (id) => (width > 1000 ? p.click("#" + id) : p.tap("#" + id));
    const ready = () =>
      p.getByText("Choose a building", { exact: false }).waitFor();
    const open = async () => {
      await hit("stores");
      await hit("projectsTab");
    };
    const done = () => p.getByRole("button", { name: "Done" }).click();
    const select = async (id, choice) => {
      await p.locator("#project" + id + " select").selectOption(choice);
      const state = { Next: "next", Hold: "hold", Normal: "queue" }[choice];
      await p
        .locator("#project" + id + '[data-state="' + state + '"]')
        .waitFor();
    };
    await p.goto("http://127.0.0.1:8743/realm-rebuild/");
    await ready();
    await p.evaluate(town);
    await hit("load");
    await open();
    assert.equal(await p.locator(".project").count(), 22);
    assert.equal(await p.locator(".project[data-state=active]").count(), 3);
    // Exercise two changes from the very same browser event loop turn.
    await p.evaluate(() => {
      for (const id of [6, 8]) {
        const s = document.querySelector("#project" + id + " select");
        s.value = "Hold";
        s.dispatchEvent(new Event("change", { bubbles: true }));
      }
    });
    await p.locator("#project6[data-state=hold]").waitFor();
    await p.locator("#project8[data-state=hold]").waitFor();
    await select(8, "Next");
    await select(7, "Next");
    assert.equal(await p.locator("#project8 select").inputValue(), "Normal");
    assert.ok(
      await p
        .locator("#roster")
        .evaluate(
          (r) =>
            r.scrollWidth <= r.clientWidth + 1 &&
            r.querySelector("#workList").scrollWidth <=
              r.querySelector("#workList").clientWidth + 1,
        ),
    );
    await done();
    await hit("save");
    const data = () => p.evaluate(() => JSON.parse(localStorage["oakmoot.v2"]));
    const saved = await data();
    assert.equal(saved.sites[6].schedule, "Next");
    assert.equal(saved.sites[5].schedule, "Hold");
    await p.reload();
    await ready();
    await hit("load");
    await open();
    await p.locator("#project7[data-state=next]").waitFor();
    if (process.argv.includes("--shot") && (width === 1280 || width === 390))
      await p.screenshot({
        path: width === 1280 ? "projects.jpg" : "orders-phone.jpg",
        quality: 93,
      });
    await p.locator("#project6 button").click();
    await p.locator("#status").filter({ hasText: "On hold" }).waitFor();
    await p.waitForFunction(async () => {
      const { cam } = await import("./build/engine.js");
      return Math.abs(cam.z - 6) < 0.15 && Math.abs(cam.x) < 0.15;
    });
    await hit("orders");
    await p.locator("#project6.chosen").waitFor();
    if (width === 1280) {
      await p.locator("#project7[data-state=active]").waitFor();
      assert.equal(await p.locator("#project6 select").inputValue(), "Hold");
      await select(6, "Next");
      await done();
      await hit("speed");
      await hit("speed");
      await open();
      await p.locator("#project6[data-state=active]").waitFor();
      await p.locator("#project6").waitFor({ state: "detached" });
    } else {
      await select(6, "Normal");
      await done();
      await hit("save");
      assert.equal((await data()).sites[5].schedule, undefined);
    }
    assert.deepEqual(errors, []);
    console.log(
      "22 projects, scheduling, reload and focus passed",
      width,
      height,
    );
    await p.close();
  }
} finally {
  await b.close();
}
