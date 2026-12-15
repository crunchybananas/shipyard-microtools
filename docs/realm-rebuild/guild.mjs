import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-gpu"],
});
try {
  for (const width of [1280, 390]) {
    const p = await browser.newPage({
      viewport: { width, height: 820 },
      hasTouch: true,
    });
    p.setDefaultTimeout(12000);
    const errors = [];
    p.on("requestfailed", (r) => console.error(r.url(), r.failure()));
    p.on("console", (m) => {
      if (m.type() === "error") console.error(m.text());
    });
    p.on("pageerror", (e) => console.error(e.message));
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto("http://127.0.0.1:8743/realm-rebuild/");
    await p.getByText("Choose a building", { exact: false }).waitFor();
    const click = (id) => p.tap("#" + id);
    await click("speed");
    await click("speed");
    await click("map");
    await click("hall");
    await click("place");
    await p.getByText("Choose a building", { exact: false }).waitFor();
    const a = 1.37,
      d = (width < 820 ? 44 : 49) + 1.85 * Math.sin(a) + 7 * Math.cos(a);
    await p.touchscreen.tap(
      width / 2,
      410 + (861 * (-7 * Math.sin(a) + 1.85 * Math.cos(a))) / d,
    );
    await click("crew");
    const priority = p.getByLabel("Petra priority");
    await priority.selectOption("Build");
    await p.getByText("Done", { exact: true }).click();
    await click("save");
    await p.reload();
    await p.getByText("Choose a building", { exact: false }).waitFor();
    await click("load");
    await p.getByText("Vale restored").waitFor();
    await click("map");
    await p.touchscreen.tap(
      width / 2,
      410 + (861 * (-7 * Math.sin(a) + 1.85 * Math.cos(a))) / d,
    );
    await click("crew");
    assert.equal(await priority.inputValue(), "Build");
    const fits = await p
      .locator("#roster")
      .evaluate((r) => r.scrollWidth <= r.clientWidth + 1);
    assert.ok(fits);
    assert.deepEqual(errors, []);
    console.log("Guildhall and restored priorities passed", width);
    await p.close();
  }
} finally {
  await browser.close();
}
