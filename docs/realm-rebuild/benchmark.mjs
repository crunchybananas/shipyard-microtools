import { chromium } from "playwright";
async function measureTown({
  woods,
  night,
  streets,
  squares,
  masonry,
  bells,
  districts,
}) {
  const { initial, step, complete, enclosure } = await import("./build/sim.js");
  const { cam, groundProjector } = await import("./build/engine.js");
  const canvas = document.querySelector("canvas");
  const gl = canvas.getContext("webgl2");
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const result = {
    gpu: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : "unreported",
    width: canvas.width,
    height: canvas.height,
  };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const click = (id) => document.getElementById(id).click();
  const measure = async (name, frames) => {
    await sleep(350);
    const times = [];
    for (let i = 0; i <= frames; i++)
      times.push(await new Promise((r) => requestAnimationFrame(r)));
    const gaps = times
      .slice(1)
      .map((t, i) => t - times[i])
      .sort((a, b) => a - b);
    result[name] = {
      frames,
      fps: Math.round((frames * 1000) / (times.at(-1) - times[0])),
      medianMs: +gaps[Math.floor(frames * 0.5)].toFixed(1),
      p95Ms: +gaps[Math.floor(frames * 0.95)].toFixed(1),
      over32ms: gaps.filter((v) => v > 32).length,
    };
    if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR)
      throw Error("WebGL failure in " + name);
  };
  if (night) {
    for (let i = 0; i < 3; i++) click("light");
    await sleep(100);
    if (document.querySelector("#light").textContent !== "Night")
      throw Error("Night override missing");
  }
  await measure("opening", 180);
  if (woods) {
    const origin = { ...cam };
    Object.assign(cam, { x: 16, z: -11, yaw: 0.32, pitch: 0.127, dist: 10 });
    await measure("grove", 180);
    Object.assign(cam, { x: 32, z: -30, yaw: -1.57, pitch: 0.16, dist: 43 });
    await measure("river", 180);
    Object.assign(cam, origin);
  }
  if (districts) {
    const s = districts;
    result.workers = s.workers.length;
    result.sites = s.sites.length;
    result.gates = s.sites.filter((h) => h.kind === "gate").length;
    result.charters = s.sites.filter((h) => h.charter !== undefined).length;
    localStorage["oakmoot.v2"] = JSON.stringify(s);
    click("load");
    click("map");
    click("speed");
    click("speed");
    await measure("threeWards6x", 360);
    click("speed");
    click("load");
    click("map");
    await sleep(580);
    click("milestone");
    const list = document.querySelector("#charterMarkets");
    list.value = "24";
    list.dispatchEvent(new Event("change"));
    await sleep(100);
    click("charterFarm");
    await sleep(900);
    click("watch");
    const wait = async (selector, needle) => {
      const start = performance.now();
      while (!document.querySelector(selector).textContent.includes(needle)) {
        if (performance.now() - start > 13000)
          throw Error(needle + " timed out");
        await sleep(25);
      }
    };
    await wait("#status", "Handcart to mill");
    if (document.querySelector("#passageMap").hidden) throw Error("Map absent");
    await measure("movingCart", 300);
    await wait("#hint", "#14 → #12 → #41 → Mill");
    result.receipt = document.querySelector("#status").textContent;
    return result;
  }
  const town = initial(185);
  const plans = [
    ["hall", 0, 0],
    ["farm", -6, 6],
    ["farm", 6, 6],
    ["farm", 12, 6],
    ["farm", -12, 6],
    ["market", 0, 6],
    ["market", 12, -6],
    ["farm", -12, -6],
    [masonry ? "quarry" : "farm", 0, -6],
  ];
  for (let x = -18; x <= 18; x += 6) plans.push(["home", x, 12]);
  function build(plans) {
    const why = step(town, { type: "build", tick: town.tick, plans });
    if (why) throw Error(why);
  }
  const advance = (n) => {
    for (let i = 0; i < n; i++) step(town);
  };
  function show() {
    localStorage["oakmoot.v2"] = JSON.stringify(town);
    click("load");
    click("map");
  }
  build(plans.map(([kind, x, z]) => ({ kind, x, z, vertical: false })));
  advance(10000);
  const rim = enclosure(town, { x: -18, z: -6 }, { x: 18, z: 12 }).plans;
  if (bells) {
    if (masonry) throw Error("Stone replaces timber bell towers");
    for (const h of rim)
      if (
        h.kind === "gate" ||
        (h.vertical && h.z === 6) ||
        (h.z === -9 && Math.abs(h.x) === 12)
      )
        Object.assign(h, { kind: "gate", belfry: true });
  }
  build(rim);
  // Workers may start at different cottages. Sample actual concurrent
  // construction rather than a fixed delay after the job order.
  for (let ticks = 0; ticks < 600; ticks++) {
    advance(1);
    result.activeBuilders = town.workers.filter(
      (w) => w.phase === "Building",
    ).length;
    if (result.activeBuilders >= 3) break;
  }
  if (result.activeBuilders < 3) throw Error("No parallel builds in progress");
  show();
  await measure("construction", 120);
  advance(2000);
  result.workers = town.workers.length;
  result.sites = town.sites.length;
  if (
    result.workers !== 16 ||
    result.sites !== 40 ||
    !town.sites.every(complete)
  )
    throw Error("Incomplete town");
  if (streets || squares) {
    const { lamps } = await import("./build/lighting.js");
    const { paved } = await import("./build/sim.js");
    const pins = [
      [-18, -4],
      [-18, 2],
      [18, 2],
      [18, 8],
      [-18, 8],
      [-18, 14],
      [18, 14],
      [0, 14],
      [0, 20],
    ].map(([x, z]) => ({ x, z }));
    const why = step(town, {
      type: "street",
      revision: town.revision,
      next: town.next,
      pins,
      tick: town.tick,
    });
    if (why) throw Error(why);
    if (squares) {
      const { square } = await import("./build/sim.js");
      result.squares = 0;
      for (const site of town.sites) {
        const q = square(town, site);
        if (!q) continue;
        if (q.cost) {
          while (town.coins < q.cost && town.tick < 15000) advance(100);
          const issue = step(town, {
            type: "square",
            id: site.id,
            tick: town.tick,
          });
          if (issue) throw Error(issue);
        }
        result.squares++;
      }
      if (result.squares !== 18) throw Error("Missing squares");
    }
    result.streetLights = lamps(town).filter((l) => l.post).length;
    result.paved = Object.values(town.tracks).filter((v) => v === paved).length;
    if (!result.streetLights || result.paved < 100)
      throw Error("No paved district");
  }
  if (bells) {
    const towers = town.sites.filter((h) => h.belfry);
    result.bells = towers.length;
    if (result.bells !== 5) throw Error("Missing bell towers");
    for (const h of towers)
      if (h.z !== 15) {
        const error = step(town, {
          type: "closeWhenClear",
          tick: town.tick,
          id: h.id,
        });
        if (error) throw Error(error);
      }
    advance(100);
    if (towers.some((h) => h.open !== (h.z === 15)))
      throw Error("Gate not clear");
  }
  if (masonry) {
    const { edge, linkedWalls, wallTargets } = await import("./build/sim.js");
    const id = town.sites.find(edge).id;
    const targets = wallTargets(town, linkedWalls(town, id), "Stone");
    const why = step(town, {
      type: "walls",
      id,
      action: "Stone",
      tick: town.tick,
      ids: targets.map((h) => h.id),
    });
    if (why) throw Error(why);
    for (let j = 0; j < 100 && targets.some((h) => !h.masonry); j++)
      advance(100);
    result.stone = town.sites.filter((h) => h.masonry && h.hp === 3).length;
    if (result.stone !== 22) throw Error("Wall unfinished " + result.stone);
  }
  show();
  Object.assign(cam, { x: 0, z: 5, pitch: 0.56, yaw: -0.35, dist: 38 });
  click("speed");
  click("speed");
  await measure("town6x", 360);
  click("save");
  const end = JSON.parse(localStorage["oakmoot.v2"]);
  if (
    end.tick <= town.tick ||
    end.workers.length !== 16 ||
    end.sites.length !== 40 ||
    document.getElementById("speed").textContent !== "6×"
  )
    throw Error("Simulation did not advance at requested setting");
  result.ticks = end.tick - town.tick;
  click("speed");
  click("map");
  await sleep(150);
  const tap = async (x, z) => {
    const pt = groundProjector()(x, z);
    canvas.dispatchEvent(
      new PointerEvent("pointerup", {
        clientX: pt.x,
        clientY: pt.y,
        pointerId: 9,
      }),
    );
    await sleep(110);
  };
  const record = async () => {
    click("save");
    await sleep(90);
    return JSON.parse(localStorage["oakmoot.v2"]);
  };
  const { route } = await import("./build/sim.js");
  const pass = (s) => !!route(s, { x: -6, z: 14 }, [{ x: -6, z: 16 }]);
  const wall = (s) => s.sites.find((h) => h.x === -6 && h.z === 15);
  const action = async (id) => {
    const el = document.getElementById(id);
    if (!el || el.hidden || el.disabled)
      throw Error(
        "Unavailable " +
          id +
          " " +
          document.getElementById("status").textContent,
      );
    click(id);
    await sleep(140);
  };
  await tap(0, 15);
  await action("toggle");
  const before = await record();
  await tap(-6, 15);
  await action("weather");
  const damaged = await record();
  await action("weather");
  const brokenCoping = masonry ? await record() : null;
  if (masonry) await action("weather");
  const breach = await record();
  await action("inspect");
  await sleep(730);
  await measure("squall", 180);
  click("load");
  click("map");
  await sleep(160);
  const again = await record();
  await tap(-6, 15);
  click("speed");
  click("speed");
  await action("repair");
  let after = await record();
  for (let i = 0; i < 35 && wall(after).repair; i++) {
    await sleep(120);
    after = await record();
  }
  const stages = [before, damaged, breach, again, after];
  if (brokenCoping) stages.splice(2, 0, brokenCoping);
  result.hp = stages.map((s) => wall(s).hp);
  result.pass = stages.map(pass);
  if (
    String(result.hp) !== (masonry ? "3,2,1,0,0,3" : "2,1,0,0,2") ||
    String(result.pass) !==
      (masonry
        ? "false,false,false,true,true,false"
        : "false,false,true,true,false")
  )
    throw Error(JSON.stringify(result));

  return result;
}
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
try {
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e));
  await p.goto("http://127.0.0.1:8743/realm-rebuild/");
  await p.getByText("Choose a building", { exact: false }).waitFor();
  const night = process.argv.includes("--night");
  console.log(
    await p.evaluate(measureTown, {
      night,
      districts: process.argv.includes("--districts")
        ? (await import("./three-gates.mjs")).threeGates()
        : undefined,
      woods: process.argv.includes("--woods"),
      masonry: process.argv.includes("--masonry"),
      bells: process.argv.includes("--bells"),
      squares: process.argv.includes("--squares"),
      streets: process.argv.includes("--streets"),
    }),
  );
  if (night && process.argv.includes("--shots")) {
    await p.click("#cancel");
    await p.evaluate(async () => {
      const { cam } = await import("./build/engine.js");
      Object.assign(cam, { x: 0, z: 5, pitch: 0.56, yaw: -0.35, dist: 38 });
    });
    for (const [name, presses] of [
      ["night", 0],
      ["dusk", 3],
    ]) {
      for (let i = 0; i < presses; i++) await p.click("#light");
      await p.waitForTimeout(2500);
      await p.screenshot({
        path:
          (process.argv.includes("--masonry") ? "court-" : "") + name + ".jpg",
        quality: 90,
      });
    }
  }
  await p.close();
  if (errors.length) throw errors[0];
} finally {
  await b.close();
}
