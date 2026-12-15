import { chromium } from "playwright";
import assert from "node:assert/strict";
async function court() {
  const { initial, step, enclosure, complete, edge } =
    await import("./build/sim.js");
  const { lookouts } = await import("./build/trace.js");
  const s = initial(347);
  const cmd = (type, data) => {
    const error = step(s, { type, tick: s.tick, ...data });
    if (error) throw Error(error);
  };
  const wait = (n) => {
    for (let i = 0; i < n; i++) step(s);
  };
  cmd("build", {
    plans: [
      ["quarry", -12, -6],
      ["hall", 0, 0],
      ["farm", -12, 0],
      ["home", -6, 0],
      ["home", 6, 6],
      ["home", 6, -6],
      ["wood", 0, -6],
      ["market", 0, 6],
      ["farm", -6, 6],
      ["farm", -12, 6],
    ].map(([kind, x, z]) => ({ kind, x, z, vertical: false })),
  });
  wait(3900);
  cmd("build", enclosure(s, { x: -6, z: -6 }, { x: 6, z: 6 }, { x: 0, z: 9 }));
  wait(1600);
  if (!s.sites.every(complete)) throw Error("Construction unfinished");
  for (const h of s.sites.filter(
    (h) => edge(h) && (h.x === 9 || (h.z === 9 && h.x >= 0)),
  ))
    cmd("masonry", { id: h.id });
  wait(850);
  if (!s.sites.every(complete)) throw Error("Masonry unfinished");
  localStorage["oakmoot.v2"] = JSON.stringify(s);
  document.getElementById("load").click();
  document.getElementById("map").click();
  return { posts: lookouts(s), people: s.workers.length };
}
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
try {
  const p = await b.newPage({
    hasTouch: true,
    viewport: { width: 1440, height: 900 },
  });
  p.setDefaultTimeout(9500);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("http://127.0.0.1:8743/realm-rebuild/");
  await p.getByText("Choose a building", { exact: false }).waitFor();
  const { posts, people } = await p.evaluate(court);
  assert.equal(posts.length, 4);
  assert.equal(posts.filter((h) => h.stone).length, 2);
  assert.equal(people, 9);
  const aim = async (x, z, yaw, dist, pitch) => {
    await p.evaluate(
      async (view) =>
        Object.assign((await import("./build/engine.js")).cam, view),
      { x, z, yaw, dist, pitch },
    );
    await p.waitForTimeout(300);
  };
  await aim(0, 3, 0.54, 34, 0.51);
  await p.getByText("Choose a building", { exact: false }).waitFor();
  if (process.argv.includes("--shot"))
    await p.screenshot({ path: "watch.jpg", quality: 93 });
  for (const { x, z, stone } of posts.filter((j) => j.z > 0)) {
    // Select an upper gallery above eye level. This camera has no ground hit through that pixel.
    const pitch = 0.16,
      dist = 12,
      dy = (stone ? 4.82 : 4.06) - 1.85;
    await aim(x, z, 0, dist, pitch);
    const y =
      450 - (945 * dy * Math.cos(pitch)) / (dist - dy * Math.sin(pitch));
    if (stone) await p.touchscreen.tap(720, y);
    else await p.mouse.click(720, y);
    await p
      .locator("#status")
      .filter({ hasText: stone ? /Stone Wall/ : /^Wall/ })
      .waitFor();
    await p.click("#cancel");
  }
  const project = async (x, z, y = 0) =>
    p.evaluate(
      async ([x, z, y]) =>
        (await import("./build/engine.js")).groundProjector()(x, z, y),
      [x, z, y],
    );
  const focus = async (stone) => {
    const x = stone ? 9 : -9;
    await aim(x, 9, stone ? 0.32 : -0.27, 13.6, 0.18);
    return project(x, 9, stone ? 4.81 : 4.026);
  };
  for (const stone of [false, true]) {
    await focus(stone);
    const point = stone
      ? await project(9.72, 9.072, 6.43)
      : await project(-9, 9, 6.547);
    await p.touchscreen.tap(point.x, point.y);
    await p
      .locator("#status")
      .filter({ hasText: stone ? /Stone Wall/ : /^Wall/ })
      .waitFor();
    await p.click("#cancel");
  }
  for (let k = 0; k < 3; k++) await p.tap("#light");
  const gate = async (close) => {
    await p.tap("#map");
    const { x, y } = await project(0, 9);
    await p.touchscreen.tap(x, y);
    const button = p.locator("#toggle");
    await button.waitFor();
    for (let i = 0; i < 24; i++) {
      if ((await button.textContent()) === (close ? "Open gate" : "Close gate"))
        break;
      await button.tap();
      await p.waitForTimeout(120);
    }
    assert.equal(
      await button.textContent(),
      close ? "Open gate" : "Close gate",
    );
    await p.tap("#cancel");
  };
  async function glass(stone, name) {
    const pt = await focus(stone);
    const clip = {
      x: Math.round(pt.x) - 20,
      y: Math.round(pt.y) - 20,
      width: 40,
      height: 40,
    };
    const pic = await p.screenshot({ clip });
    if (name && process.argv.includes("--shot"))
      await p.screenshot({
        clip: { x: 498, y: 32, width: 444, height: 528 },
        path: name + ".jpg",
        quality: 94,
      });
    return p.evaluate(
      async (src) => {
        const pic = new Image();
        pic.src = src;
        await pic.decode();
        const c = document.createElement("canvas");
        c.width = pic.width;
        c.height = pic.height;
        const ctx = c.getContext("2d");
        ctx.drawImage(pic, 0, 0);
        const px = ctx.getImageData(0, 0, c.width, c.height).data;
        let amber = 0;
        for (let i = 0; i < px.length; i += 4)
          if (px[i] > 231 && px[i + 1] > 139 && px[i + 2] < 125) amber++;
        return amber;
      },
      "data:image/png;base64," + pic.toString("base64"),
    );
  }
  const bright = [await glass(true, "signal"), await glass(false, "slate")];
  await gate(true);
  const dim = [await glass(true, "silent"), await glass(false)];
  await gate(false);
  const restored = [await glass(true), await glass(false)];
  console.log({ bright, dim, restored });
  for (let k = 0; k < 2; k++) {
    assert.ok(bright[k] > 120);
    assert.ok(dim[k] < bright[k] * 0.1);
    assert.ok(restored[k] > bright[k] * 0.85);
  }
  assert.deepEqual(errors, []);
  console.log(
    "Four joined towers and nine workers restored. Picked timber and stone galleries above the horizon with mouse and touch.",
  );
} finally {
  await b.close();
}
