import { chromium } from "playwright";
import assert from "node:assert/strict";
const film = process.argv.includes("--film"),
  shot = process.argv.includes("--shot");
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-gpu"],
});
try {
  const size = { width: 1280, height: 800 };
  const p = await browser.newPage({
    viewport: size,
    hasTouch: true,
    ...(film ? { recordVideo: { dir: "node_modules", size } } : {}),
  });
  p.setDefaultTimeout(15000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await p.goto("http://127.0.0.1:8743/realm-rebuild/");
  await p.getByText("Choose a building", { exact: false }).waitFor();
  const hit = (id) => p.tap("#" + id);
  const wait = (ms) => p.waitForTimeout(ms);
  const status = (text) =>
    p.locator("#status").filter({ hasText: text }).waitFor();
  const picture = async (name) => {
    if (shot) await p.screenshot({ path: name + ".jpg", quality: 92 });
  };
  await hit("stores");
  await p.waitForFunction(
    () =>
      [...document.querySelectorAll("#members img")].filter(
        (a) => a.naturalWidth > 0,
      ).length === 3,
  );
  await wait(580);
  await picture("roster");
  await p.getByRole("button", { name: "Follow Brynne" }).tap();
  await wait(570);
  await p.mouse.move(640, 400);
  await p.mouse.wheel(0, -490);
  await wait(370);
  await p.mouse.down({ button: "right" });
  await p.mouse.move(678, 339, { steps: 12 });
  await p.mouse.up({ button: "right" });
  await wait(400);
  await picture("brynne");
  await hit("reset");
  await hit("farm");
  await wait(500);
  await hit("place");
  await hit("stores");
  await p.getByRole("button", { name: "Follow Brynne" }).tap();
  await status("Gathering timber");
  await status("Carrying timber");
  await wait(520);
  await picture("following");
  await status("Building");
  await wait(740);
  await hit("speed");
  await p.mouse.move(650, 380);
  await p.mouse.down({ button: "right" });
  await p.mouse.move(795, 361, { steps: 34 });
  await p.mouse.up({ button: "right" });
  await status("Harvesting");
  await hit("speed");
  await hit("speed");
  await wait(790);
  await picture("croft");
  await status("Hauling grain");
  await wait(390);
  await picture("reaping");
  await status("Idle");
  await hit("save");
  const s = await p.evaluate(() => JSON.parse(localStorage["oakmoot.v2"]));
  assert.equal(s.sites[2].output, 3);
  assert.equal(s.grain, 11);
  assert.deepEqual(errors, []);
  console.log(
    "Followed Brynne with touch and mouse from planting to the first delivery. Mill has",
    s.grain,
    "grain",
  );
  if (film) {
    await wait(650);
    const video = p.video();
    await p.close();
    await video.saveAs("harvest.webm");
    await video.delete();
  }
} finally {
  await browser.close();
}
