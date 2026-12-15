import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
try {
  const p = await b.newPage({ hasTouch: true });
  p.setDefaultTimeout(9000);
  const url = "http://127.0.0.1:8743/realm-rebuild/";
  await p.route("**/models/cottage.bin", (r) => r.abort(), { times: 1 });
  await p.goto(url);
  await p.getByRole("button", { name: "Reload" }).tap();
  await p.getByText("Choose a building", { exact: false }).waitFor();
  for (const n of [0, 48]) {
    await p.route(
      "**/models/hall.bin",
      (r) =>
        r.fulfill({
          status: 200,
          contentType: "application/octet-stream",
          body: Buffer.alloc(n),
        }),
      { times: 1 },
    );
    await p.reload();
    await p.getByRole("button", { name: "Reload" }).tap();
    await p.getByText("Choose a building", { exact: false }).waitFor();
  }
  console.log("Missing, empty and partial model recovery passed");
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [568, 320],
    [740, 360],
    [1024, 768],
    [1280, 800],
  ]) {
    await p.setViewportSize({ width, height });
    await p.reload();
    await p.getByText("Choose a building", { exact: false }).waitFor();
    const tap = (id) => p.tap("#" + id);
    await p.waitForFunction(
      () =>
        [...document.querySelectorAll(".lot img")].filter(
          (im) => im.naturalWidth > 0,
        ).length === 8,
    );
    const check = async () =>
      assert.deepEqual(
        await p.evaluate(() =>
          [...document.querySelectorAll("nav button,footer button")]
            .filter((b) => !b.hidden)
            .filter((b) => {
              const r = b.getBoundingClientRect();
              return (
                r.left < 0 ||
                r.top < 0 ||
                r.right > innerWidth ||
                r.bottom > innerHeight ||
                !b.contains(
                  document.elementFromPoint(
                    r.left + r.width / 2,
                    r.top + r.height / 2,
                  ),
                )
              );
            })
            .map((b) => b.id),
        ),
        [],
      );
    await check();
    assert.equal(
      await p
        .locator("footer .lot")
        .evaluateAll((lots) => new Set(lots.map((b) => b.offsetTop)).size),
      1,
      "Keep the building palette on one row",
    );
    if (width === 390 && process.argv.includes("--shot"))
      await p.screenshot({ path: "phone.jpg", quality: 90 });
    await tap("home");
    await check();
    await tap("design");
    await tap("rotate");
    await tap("place");
    await tap("wall");
    await check();
    await tap("enclose");
    await check();
    await tap("place");
    await tap("save");
    const s = await p.evaluate(() => JSON.parse(localStorage["oakmoot.v2"]));
    assert.equal(s.sites[2].facing, 1);
    assert.equal(s.sites.filter((h) => h.kind === "gate").length, 1);
    assert.equal(s.sites.filter((h) => h.kind === "wall").length, 9);
    console.log("Touch palette and enclosure passed", width, height);
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
