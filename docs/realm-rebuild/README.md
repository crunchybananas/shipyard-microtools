# Realm • Oakmoot Vale

An independent, local settlement study. The world takes its cue from Realm's first hearth, timber economy and named villagers. Brynne starts beside the mill in a high valley. The old toll towers mark the road across the river.

## Play

From the repository root run `python3 -m http.server 8743 --bind 127.0.0.1 --directory docs` and open [Oakmoot Vale](http://127.0.0.1:8743/realm-rebuild/). The compiled modules in build/ run directly. No installation is needed to play. Opening index.html as a file may block module loading. The original /realm/ URL still serves the original game.

1. Pick **Wall**. Keep the center plot or tap the meadow. Green outlines mark a valid selection. Choose **Confirm**. The worker walks to the mill, gathers a bundle, carries it back, unloads and raises the wall.
2. Choose **Cross**. The dots show the remaining path. From the near side to the far side, the intact wall forces eight one-meter steps.
3. Choose **Storm** once to splinter the center. It still blocks. Choose it again to open a gap. **Save**, refresh the tab and choose **Load**. The fallen timbers remain.
4. **Cross** now takes four steps through the center after the worker reaches the start. **Repair** sends Brynne for another load of timber. Cross again to see the detour return.
5. Choose **Cottage** and use another plot. Saving also works mid-trip and mid-construction. Load replaces current progress with the single manual save on this browser origin.

Drag to pan, right-drag or Shift-drag to orbit and change elevation, scroll to zoom. On touch, drag with one finger or pinch with two and slide to turn. **Bridge** travels upriver. **View** returns to the meadow. **Sound** enables synthesized wind and slowly shifting chords. The recording is silent.

## Scope and checks

The buildable area is 7 by 5 lots including the mill and first cottage. One worker, one job at a time and one three-part palisade with a damageable middle. Timber replenishes after a job. The bridge is scenery outside the worker grid. No economy balancing, enemies, combat, terrain alteration or multiplayer. The camera can pass through scenery and clip nearby surfaces. The video predates the final near-plane adjustment for orbiting in foliage. The graphics are original procedural triangle meshes, including structures whose geometry changes during play. No downloaded models or runtime libraries.

From this folder, use Node 25 and run `npm ci`, then `npm test` to compile TypeScript and exercise the simulation. After source changes regenerate build/ with `npm run build`. With the local server running and Google Chrome installed, run `node play.mjs` to exercise the actual page with Playwright. It overwrites the local screenshots. `node play.mjs --film` records the desktop sequence again and requires Playwright's ffmpeg binary. The longer non-recording test also uses a 390 × 844 emulated touch viewport to place a cottage and reload during gathering.

The scene benchmark samples 180 animation frame intervals after startup at 1280 × 800 in headless Chrome with GPU enabled. This measures browser scheduling at the starting view, not GPU time or worst-case load. No physical touchscreen, Safari, Firefox or prolonged soak was verified.

## Simulation and networking plan

sim.ts owns a 20 Hz integer simulation. A meter takes five ticks. Breadth-first search expands neighbors in fixed order. The wall changes the passable cells used by the worker itself. A seeded integer generator selects paint. Site IDs remain stable through repair. The sole worker is a singleton. Version 1 JSON includes tick, RNG, next ID, sites, active job, stage progress, worker position and remaining route. The camera, sound, animation clock and preview stay local. Commands carry their tick and plain data. LocalTransport admits a single pending order and the UI disables saving until it has been applied. There is no network listener.

The original sparse checkout at 2e9ac79 predates Wildhaven’s browser peer work. By f4ba452, docs/realm/wildhaven/js/observed-world.js opens TownPeer through vendor/iroh/town_peer.js and the accompanying WebAssembly module. Wildhaven documents the build in vendor/iroh/README.md. Its separate shared-storehouse feature uses Firebase Authentication and Firestore REST. Neither service was exercised or reused here. Evaluate the browser peer module first for a direct client, checking relay reachability and browser compatibility. A possible future integration follows.

- Add a separate authenticated HTTPS service offering a WebSocket session to the browser. A native process behind that service would own an iroh endpoint, manage peer identity and relay selection, and forward room messages to an authoritative host over a versioned protocol. Browser clients would hold scoped session credentials, never the native peer's private key.
- Replace LocalTransport with a command queue. Include room, player, sequence, protocol version and desired tick. The host validates membership, permissions, lot state, rates and message sizes, rejects duplicates and orders accepted commands by authoritative tick and sequence. Broadcast accepted events and acknowledgments. Do not trust client snapshots.
- Send a versioned snapshot plus subsequent ordered events on join or reconnect. Compare canonical state hashes at intervals, resync from authority on mismatch and keep presentation local. Cap queues and handle disconnects explicitly.
- Before claiming support, test two browsers behind separate networks with a real gateway and host, including failed authentication, delayed messages, duplicate sends, disconnection mid-build and replay across a breach and repair.

## Recorded evidence

- [Playthrough](palisade.webm) from the Chrome page, including page reload. See the [opening view](vale.jpg), [orbit](orbit.jpg), [bridge](bridge.jpg), [worker](worker.jpg), [detour](detour.jpg), [damage](damaged.jpg), [reloaded breach](breach.jpg) and [touch selection](touch.jpg).
- On this Mini, Chrome reported ANGLE Metal on Apple M4 Pro. The final 180-frame sample averaged 60.31 fps, with 16.7 ms median and 16.9 ms p95. Recording was off for that sample.
- The simulation test fills all lots for each of the 33 possible wall locations. At full occupancy it checks eight steps with an intact or damaged center, four after a saved breach and eight after repair, retaining the same wall ID. A separate command replay compares uninterrupted play with snapshots restored every tick and every seven ticks.
