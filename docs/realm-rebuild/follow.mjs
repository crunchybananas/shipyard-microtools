import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
try {
  const p = await b.newPage({
    viewport: { width: 1152, height: 720 },
    hasTouch: true,
  });
  p.setDefaultTimeout(10000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("http://127.0.0.1:8743/realm-rebuild/");
  await p.getByText("Choose a building", { exact: false }).waitFor();
  const hit = (id) => p.tap("#" + id);
  await hit("home");
  await hit("place");
  await hit("stores");
  assert.equal(await p.locator("#roster select:visible").count(), 0);
  await p.getByRole("button", { name: "Follow Brynne" }).tap();
  await p.locator("#status").filter({ hasText: "Carrying timber" }).waitFor();
  await p.waitForTimeout(650);
  if (process.argv.includes("--shot"))
    await p.screenshot({ path: "following.jpg", quality: 91 });
  await p.locator("#status").filter({ hasText: "Building" }).waitFor();
  await p.mouse.move(580, 350);
  await p.mouse.down();
  await p.mouse.move(640, 300, { steps: 5 });
  await p.mouse.up();
  await hit("refocus");
  await hit("next");
  await p.locator("#status").filter({ hasText: "Ivor" }).waitFor();
  await hit("cancel");
  await hit("reset");
  await hit("save");
  await hit("load");
  await p.getByText("Vale restored").waitFor();
  await p.setViewportSize({ width: 360, height: 740 });
  await hit("stores");
  await p.getByRole("button", { name: "Follow Petra" }).tap();
  await p.locator("#status").filter({ hasText: "Petra" }).waitFor();
  await p.waitForTimeout(600);
  assert.equal(
    await p.evaluate(() =>
      document.querySelector("canvas").getContext("webgl2").getError(),
    ),
    0,
  );
  assert.deepEqual(errors, []);
  console.log(
    "Followed a builder through delivery, panned, refocused, switched workers and restored the mobile roster",
  );
} finally {
  await b.close();
}
