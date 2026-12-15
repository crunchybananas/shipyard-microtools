# Realm • Oakmoot Vale

An independent, local settlement study. The world takes its cue from Realm's first hearth, timber economy and named villagers. Brynne starts beside the mill in a high valley. The old toll towers mark the road across the river.

[The mill and founding road](opening.jpg) · [Cart ruts by the bridge](wheel-ruts.jpg) · [Paving and footpaths](roads.jpg)

## Play

From the repository root, start the local server. The compiled game is included.

```sh
python3 -m http.server 8743 --bind 127.0.0.1 --directory docs
```

| Starting point | First action |
| --- | --- |
| [Explore the working town](http://127.0.0.1:8743/realm-rebuild/?town) with 15 workers | Tap the stone arch beside the mill, then **Inspect**. To expand, open **Charter** at market #6 and choose **Next ward**. [Expansion guide](#visit-a-working-town) |
| [Build from the mill](http://127.0.0.1:8743/realm-rebuild/) with three workers | Choose **Gate tour** to learn the controls or **Town plan** to lay out the first district. [Founding guide](#founding-a-market-district) |

[Desktop view](visit-1280.jpg) · [Dusk](wards-dusk.jpg) · [Night](wards-night.jpg) · [Phone view](visit-390.jpg) · [Third ward construction](visit-town.webm) · [Three-gate delivery](passage.webm) · [Storm with stereo sound](squall.webm)

Use a browser with WebGL2 and native gzip DecompressionStream support. Saves stay in that browser and origin. Keep the address and port the same when you return.

## Controls for either start

1. Choose **Plan** or press M for the overhead view. Drag to pan, right-drag or Shift-drag to orbit, and scroll to zoom. On touch, drag with one finger or pinch and slide with two. **View** returns to the mill. **Bridge** visits the toll towers.
2. Pick **Cottage**, **Croft**, **Yard** or **Market**, tap an empty lot and choose **Build**. The tinted preview shows the finished shape. For a cottage, tap **Design** to cycle through Hearth, Slate loft, Gallery and Porch. **Rotate** turns the entrance marked in gold. Each style houses two workers. Keep placing orders while crews work. The speed control cycles among 1×, 3× and 6×.
3. Use **Wall** on the boundary of a lot. The plus button extends a run east or south. Rotate or press R to turn 90 degrees. Leave a section free for a **Gate**. Gate leaves start open.
4. Select a gate to open or close it. **Send through** tests direct access. **Send around** sends a free worker along a detour. **Storm** damages one selected section. Two storms breach timber. Stone takes three. **Repair** sends a worker for timber. Jobs outside the mill's connected area wait until access returns. Select an unwanted structure and confirm removal to clear it.
5. Select a completed building to see its route to the mill. Spend crowns on **Pave** to surface the route. The price covers only unpaved ground, one crown per three meters rounded up. Workers also wear paths through grass as they travel.
6. **Save** writes a manual snapshot on this browser origin. Refresh, then **Load** to open it. Tap the worker count and choose **Saves** to return to an earlier version.

## Visit a working town

Choose **Visit town** on the starting screen or open [the two wards](http://127.0.0.1:8743/realm-rebuild/?town) on the local server. Both open an editable settlement at 15:12 with 15 workers, 40 sites, three carts, a bakery, a paved square and a bell gate. Opening it leaves your manual saves untouched. **Save** records changes as usual. Refreshing the town link restarts the visit. Use **Load** to continue your save.

Try the stone gate beside the mill. Tap the arch, **Inspect**, then **Close gate**. Once traffic clears, the 2 m direct crossing becomes a 26 m detour. Choose **Storm** three times. The arch collapses, the Sheaf banner rolls up, and workers use the gap. **Save** and **Load**, then select the breach in **Plan** and order **Repair**. The rebuilt doors are still closed. Open them for the direct crossing.

[Close, breach, reload, repair and reopen](welcome.webm) · [Storm](welcome-storm.jpg) · [Gap](welcome-breach-1280.jpg) · [Phone](welcome-breach-390.jpg) · [Restored](welcome-open.jpg)

To add a third ward, choose **Charter** and select market #6. Choose **Next ward → Edit plan → Build 12**. Workers fit a gate to the existing stone wall while others raise the cottages. Tap **1×** twice to speed up. Once the new market has opened, choose #42 in **Charter**. Pave its route and sign when the cottage has a resident and the croft has sent in grain. **Gate view** shows the new approach.

[The extension](third-plan.jpg) · [Three wards](three-wards-1280.jpg) · [Mobile overview](three-wards-390.jpg) · [The shared passage](third-passage.jpg)

Run `node visit.mjs` to reproduce the 7,150 ticks of construction, trade and settlement behind `town.json`. Add `--write` to regenerate it after a simulation change. Run `node visit-town.mjs --film --shot` to test both starting paths, the 51-site expansion, all three charters and an exact replay across save and load. Rebuild the detachable oak cloth on stone arches with `blender -b -t 4 --python-exit-code 1 -P models/craft.py -- --stone-only`.

## Try the mill gate

[Watch the tour and town grow](lesson.webm) · [Closed route](lesson-detour.jpg) · [Folding panels](lesson-fold.jpg) · [Through the arch](lesson-open.jpg)

Choose **Gate tour** on a fresh meadow. **Build gate & walls** commits three ordinary projects. You can exit before building to discard the preview or leave later to keep the work. When the crew finishes, **Close gate → Send around** shows the worker taking the 22 m bypass. **Open gate → Send through** brings the camera down to the arch for the 2 m crossing at quarter speed. The guide also slows the swing so you can see the red edges stack beside the posts. Tap the speed control to resume normal speed early.

Choose **Town plan → Build 17** to complete the district around that entrance. Adding more gates is optional. Save and reload keep your structures, gate state and workers. The guide itself resets. If the three sections are still your only additions and intact, choose **Gate tour** again to practice. **Town plan** is available with the starter gate open.

Run `node lesson.mjs --shot --film` with the server running for the desktop recording, three emulated touch sizes, a closed-gate reload, settlement construction and replay comparisons.

### Gatehouse and street materials

The outer court and bell gate have recessed mortar courses. Their folding panels have madder edges, gilt borders, diamond studs and wrapped iron straps. To rebake both from the shared pier design, run `blender -b --python-exit-code 1 -t 4 -P models/craft.py -- --court-only` followed by `blender -b --python-exit-code 1 -t 4 -P models/craft.py -- --belfry-only`.

`surfaces.ts` assigns finish codes from the Blender palette and board orientation as each building loads. The shader works in model coordinates for timber and limewash, so grain stays with the opening panels. Metal reflects the sun and sky. Masonry takes on mineral stains and lichen near the ground. Keep palette changes in sync with the finish list. Unassigned colours use the general shading, including the glass that lights up at dusk.

[Storm, reload, crossing and repair](hinges.webm) · [Damaged panels](hinges-damaged.jpg) · [First crossing](hinges-cross-1280.jpg) · [Repaired](hinges-restored.jpg)

After a second storm hits a timber gate, the red-edged boards tear free at the upper straps and fall on the bottom hinge. Tap a visible villager through the opening to follow them. Tapping the empty opening selects the gate for repair. Reloading shows the settled boards without repeating the fall.

Run `node hinges.mjs --shot --film` with the server running. It closes the only entrance to an enclosure, damages it twice, reloads the breach, sends Ivor through, follows him and checks that a worker restores the closed gate. The vertex test in `npm test` checks both sides of the falling boards from three starting folds. They stay within 0.83 m of the wall and leave a central lane wider than 2.3 m. Bake this part with `blender -b --python-exit-code 1 -t 4 -P models/craft.py -- --fallen-only`.

## Founding a market district

[Watch the founding crew build](quarter.webm) · [Phone plan](quarter-plan.jpg) · [Finished quarter](quarter.jpg)

Before placing your first order, choose **Town plan**. The plan reserves an open space between two markets, just inside a gate facing the mill. Use the building palette to replace lots, tap a wall to move the gate or choose **No wall** to keep only the eight buildings. **Undo** reverses one change. **Back** leaves the meadow untouched.

**Build 20** sends the original plan to the three founding workers. Tap **1×** twice for the fastest speed. Watch for deliveries through the gate and new workers as the cottages fill. The draft gives you no extra funds, supplies or workers. Once the markets have earned enough crowns, try **Streets** from the mill and use **Plaza** on the empty plot.

Run `node quarter.mjs --shot --film` with the local server running to test the opening screen, build, refresh and reload on desktop and three emulated touch layouts. The desktop run waits for the sale of grain. The touch runs edit the draft and reload during construction. The simulation suite follows the crew to seven workers with repeated restores.

### Read a new district

[Preview lanes](survey-plan-1280.jpg) · [After placing](survey-yard-1280.jpg) · [Phone plan](survey-plan-390.jpg) · [Phone works](survey-yard-390.jpg) · [Watch the quarter grow](survey.webm)

The lighter strips of earth mark possible routes from the mill to unfinished plots, assuming the whole plan gets built. Shared approaches stand out. A disconnected plot gets no route. Workers can still take shorter paths while a wall is unfinished. These temporary guides confer no speed bonus and leave the saved wear map untouched. Foot traffic and purchased paving remain after the job ends.

Look for furrows at crofts, rolled canvas at markets and a pair of blue and gold pennants marking a new gate. The openings in the footing strings face the chosen frontage. A survey uses the same timber footing for cottages, yards and quarries.

[Shared gate plan](survey-ward-1280.jpg) · [Phone expansion](survey-ward-390.jpg) · [East ward under construction](survey-link.jpg)

Run `node quarter.mjs --survey --shot --film` and `node annex.mjs --survey` for both layouts, undo, placement and saved replay. Bake the six survey meshes with `blender -b -t 4 -P models/craft.py -- --survey-only`.

### Follow a builder

[Three founding workers](builders-1280.jpg) · [Choose on a phone](builders-390.jpg) · [Timber from the mill](builders-load.jpg) · [Arch ribs](builders-ribs.jpg) · [Roof trusses](builders-frame.jpg) · [Finished gate](builders-done-1280.jpg) · [Small screen](builders-done-320.jpg) · [Watch delivery and construction](builders.webm)

Choose a name above the palette to follow a builder at 1×. The camera follows their supply run and then moves to the working side of the site. It stays there briefly after completion and returns to the previous view and speed. Choose **Return** to leave early. Changing the speed yourself keeps your new speed. You can also pan to leave the guided camera.

On a new timber gate, look for the temporary curved ribs above the lane, followed by the pegged roof trusses, slate and finally the two oak shields. The frame follows saved work progress. The taller bell gate shares the ribs and has its own copper roof. Rebuild these Blender parts from this directory with `blender -b -t 4 -P models/craft.py -- --centring-only` and `blender -b -t 4 -P models/craft.py -- --badge-only`.

Up to three active builders appear in crew order when no project needs an access warning. Select a specific unfinished site to see its builder. Loading a save keeps the assignment and any cargo. Choose the name again to resume watching. Run `node builders.mjs --shot --film` for a desktop recording and reload checks on three touch layouts.

### Follow a harvest home

[New sites in the east](harvest-before.jpg) · [15 residents in two wards](harvest-after-1280.jpg) · [Both wards on a phone](harvest-after-390.jpg) · [Watch the trip](harvest-watch.webm)

Select a croft and choose **Watch harvest**. From **Charter** you can also choose the market in the new ward and tap its croft row. Use **Pave** to connect the field and **Handcart** to carry six grain on future trips. Watches use the crew’s actual assignments. A job started by hand still delivers three grain.

The camera joins the worker cutting the crop or bringing it back. The numbers after the croft identify wall sections crossed while watching the return journey, including open gates and gaps. Reaching a threshold and turning back does not count. The delivery total changes at the mill. **Stop watch** or **Return** cancels the camera. Reload keeps the trip and resets the camera.

[Cutting barley](harvest-cut-1280.jpg) · [Shared arch](harvest-link-1280.jpg) · [Arrival at the mill](harvest-mill.jpg) · [Phone harvest](harvest-cut-390.jpg) · [Phone crossing](harvest-link-390.jpg)

Run `node harvest-watch.mjs --shot --film` for the paved cart journey. The opening comparison loads two points in the same simulated expansion. The player then paves from the market to the mill and connects the barley croft, buys a cart and watches a real trip through gates 14 and 3. On touch layouts the test cancels and reloads before following the worker.

**Plan** fits a town of ten or more sites between the visible controls, including occupied edges and plazas. Tap Plan again to refit after resizing. `node overview.mjs` checks all 40 site centres, taps all three gates and picks four outlying sites in four viewport sizes.

### Across three wards

[Follow Ivor through three gates](passage.webm) · [The plaza](passage-1280.jpg) · [Receipt](passage-yard.jpg) · [Phone](passage-390.jpg) · [Small phone](passage-320.jpg) · [Landscape](passage-568.jpg)

**Watch harvest** adds a small map. The white dot is the worker, the gold line records where they have gone, and the dotted mint line is their current plan. The next crossing shows a gold ring, a gate number and the destination banner when there is one. The lower panel records a crossing only once the worker has emerged on the far side. Tap the map to fold it away or show it again. The receipt holds the camera at the unloading point even if the carrier starts another job.

For the long route, expand **Visit town** through gate #12 as above. Close gates #3 and #23, leaving the outer entrance of the new ward open. Pave from croft #25 and finish paving the two original charter routes if needed. Open **Charter**, pick market #24, choose the croft and **Watch harvest**. The cart goes from Heron into Sheaf at #14, into Sun at #12, then out through #41 to the mill. Reopen #3 or #23 for shorter trips.

Run `node passage.mjs --film --shot` to replay the expansion and gate orders up to the start of the watch. It loads that state into a fresh browser, checks the predictions against the actual crossings, tests collapsing the map, then verifies the six-grain receipt and full replay. Exact numbers depend on using the unchanged two-ward starting town and accepting the default extension.

### Watch a grain sale

[The first delivery in play](sale.webm) · [Through the gate](sale-gate.jpg) · [Payment](sale-counter.jpg) · [On a phone](sale-phone.jpg)

Choose **Watch sale** as soon as the district is ordered, then tap the speed button twice to watch construction at 6×. The camera waits for a worker to pick up two grain and follows them to the counter at 1×. A gold ring and dots mark the worker and remaining route. The +3 appears only when the receiving market records payment. After the handoff, the camera returns and your earlier speed resumes. If you change speed during the close-up, your choice sticks.

Use **Stop watch** while waiting or **Return** during the trip to cancel. Dragging or zooming gives you manual camera control. To watch another sale, select a local market and choose **Watch sale**. The watch is local to this view and ends on reload. Export trips and bakehouses have their own trade cycles and do not offer this close-up.

Run `node sale.mjs --film --shot` to record the desktop run from the opening screen. The test also loads a town under construction at three touch sizes, checks cancellation and speed overrides and compares the resulting saves with simulation replay.

## Street-level orbit

[Street view across the crofts](street-orbit.jpg)

Zoom in and center the building or street you want to inspect. When a nearer structure crosses the line of sight, it fades over about 155 ms. Once it is more than halfway faded, you can tap through to the visible structure. Orbit away or zoom out to show it again. Buildings retain their footprints and workers keep their routes. **Follow** and **Inspect** use their own camera rules.

Run `node orbit.mjs --shot` with the local server to exercise mouse and touch selection from close views. `node sightlines.mjs` compares plot selection across two settlements, 32 bearings and four distances. The tests aim at the plot centers. Details off center, towers and other villagers can still obscure parts of a building.

## Save history

[Desktop history](history-1280.jpg) · [Phone history](history-390.jpg)

Each **Save** keeps the latest settlement and up to three earlier versions. Use the small map, village day and clock, crew size, projects and damage to pick one. **Open** leaves all saved versions intact. Use **Save** afterward if you want the restored version to become your latest. **Undo load** switches back to the world you left when you last opened a save. That extra copy lasts only until the next load or page refresh. Unsubmitted plans and camera settings aren't stored.

Saves are local to the exact browser profile and origin. Clearing site data removes them. The current snapshot remains in `oakmoot.v2` and the earlier versions use `oakmoot.v2.previous`. The original version 1 slot stays untouched. If the latest snapshot is unreadable, use the worker count and **Saves** to try an earlier version. Save history is manual and provides no cloud sync.

Run `node history.mjs --shot` to close a gate, damage and breach it, reload, reopen its earlier state, undo the load and recover from a damaged save in a disposable browser context. The test uses desktop and three emulated touch sizes. `npm test` also checks save rotation, rejected snapshots and storage quota failures.

## Laying out streets

[Through the market gate](avenue.webm) · [Phone preview](avenue-plan.jpg) · [Paved plaza](avenue.jpg)

To build a circuit, select a finished building and choose **Streets**. Tap an open gate, a field, the market and a field beyond it. Choose **Loop** to trace a separate street from the last stop back to the mill. Arrows show the return leg. If the outward route crossed a wall, the return must find another opening or go around it. **Undo** removes just the last leg. Workers take the fastest available route in either direction.

[Two-gate circuit](ring-road-1280.jpg) · [Phone view](ring-road-390.jpg)

Run `node streets.mjs --loop --shot` to plan, undo, redraw, buy and reload this route at four screen sizes in Chrome. The test town earns its paving budget through trade. The simulation suite checks grain traffic before and after closing one gate.

Turn on **Wide** in Streets to widen the whole drawing. The crew leaves room for planned buildings and slides the edges sideways where possible. Copper dots mark stretches that stay narrow. Switch back before committing to compare prices. Each three new square metres cost one crown, rounded up. Each new mosaic costs one extra crown. Already paved cells count towards the width for free.

A three-wide road gains stone kerbs and gutters. People and cart drivers keep right on clear stretches and merge near turns and the plaza. This affects their visible movement. Gate clearance and routes still use the simulation grid. Run `node avenue-play.mjs --shot --film` against the local server to plan seven stops on desktop and three touch sizes, undo, compare quotes, buy the avenue and check the saved town against replay. Run `node cart-clearance.mjs --avenue` and repeat with `--control` to compare 5,000 ticks with the same routes and the visual passing offsets disabled in the control.

The old cart road curves from the toll bridge to the cottage. It is part of the landscape. Workers can cross it freely and only purchased cobbles speed up travel. Soil and grass share a 512 × 256 map generated at startup. Paired ruts have sloped edges, broken gravel and a strip of grass that wears down with foot traffic. Use `node roads.mjs --shot` to capture the approach, develop the settlement with touch controls and check that purchased roads and wear survive reload.

With the wide street update, `node benchmark.mjs --night --squares --masonry` measured 60 fps over 360 frames at 1920 × 1080 in Chrome on the M4 Pro Mini. At 6× speed the town had 16 workers, 40 structures, 18 courtyards, 350 m of paving and 16 street lights. The 95th percentile frame took 16.8 ms and two frames exceeded 32 ms. This is a local browser sample.

[Desktop plan](streets-1280.jpg) · [Phone plan](streets-390.jpg)

Select the mill or any finished building and choose **Streets**. Start at the mill, then tap buildings, open gates or ground in sequence. Tap a point on the line to branch from it. Gold shows new cobbles, mint shows existing paving and the large ring marks the next starting point. **Undo** or Backspace reverses a stop. **Pave** spends the displayed crowns once for the whole network. **Back** discards the draft. A save includes purchased paving and foot traffic. It omits unfinished drawings.

Choose **Plaza** while drawing a street, then tap an empty plot. A plaza adds 21 walkable cells and an oak-leaf mosaic. The inlay costs one extra crown per plaza. Existing paving counts toward the footprint for free. The whole plaza is one stop for Undo. Build a market one plot north, south, east or west to bring the square to life. On opening and after local sales, two or three free neighbours can walk over and chat. They use normal routes, yield to jobs and head home afterwards. A building on the plot suspends visits and covers the inlay until removed.

[Market gathering](plaza.jpg) · [Gameplay after reload](plaza.webm) · [Phone planning view](plaza-390.jpg) · [Desktop planning view](plaza-1280.jpg)

Run `node plaza.mjs --shot --film` with the server running on port 8743. It loads a settlement built by simulation commands, draws and revises a plaza with three street branches, buys the paving, saves, reloads and checks the resulting state against replay at four viewport sizes. The clip uses scripted camera positions and speed controls.

The planner accounts for the finished footprints of queued buildings and walls, including pending gate conversions. Each leg prefers fast travel along earlier paving. Shared ground counts once, with a single round-up to the next crown. A new lot or a change to access invalidates an earlier quote. A later building can cover an existing street. Paving beneath it becomes usable again if the building is removed.

Choose **Square** at a connected building to pave the sixteen spaces around its foundation. Six crowns buys the full ring. Existing street stones count toward the price at one crown per three missing stones, rounded up. The finished ring adds four compass roses and a double band of ochre and teal. Workers take 24 ticks to circle halfway around the mill instead of 40. Paving stays after demolition and a replacement building restores the inlay.

[Mill court](square.jpg) · [Portrait phone](square-phone.jpg)

Run `node square.mjs --shot` to earn six crowns at the market, select the mill behind the awning, buy the square and reload the result on desktop and two phone layouts. The game tests taps against the market’s actual cloth triangles so that the space above a sloping eave stays clear. Run `node benchmark.mjs --night --squares` for a town with eighteen finished rings.

Run `node streets.mjs --shot` on the local server to draw a seven-stop route through the gate, undo, purchase it and compare every paved cell after a page reload at four sizes. The fixture earns its crowns through the market.

[Sandstone paving](cobbles.jpg) · [Street lanterns](streetlights.jpg)

Paving brings street lighting. Forged brackets hold amber glass over the road and the posts stand between walking lanes. Junctions take priority, followed by bends and long straight stretches. The placement uses the saved paving network and leaves space beside gates, buildings and queued sites. The lights can move as the district changes. They're visual features and have no upkeep cost. Rebuild the fixture with `blender -b -t 4 -P models/craft.py -- --street-only`. Run `node streets.mjs --lanterns` to refresh the two close-ups.

On the M4 Pro Mini, `node benchmark.mjs --night --streets` measured 60 fps at 1920 × 1080 in Chrome with 16 workers, 40 structures, 117 m paved and nine street lights. The 360-frame sample at 6× speed had a 16.8 ms 95th percentile frame interval. The test then closed the gate, breached the wall, reloaded the breach and verified that a worker restored blocking.

## Listening to the valley

Choose **Sound off** to enable audio. The note button toggles the music independently. **Sound on** (or **Mute** on narrow screens) suspends the whole mix. Reloading the page starts silent. Camera position, rotation and distance affect the stereo image and volume of the river, mill and work in town. Birds give way to crickets after dusk.

The original sixteen-bar theme alternates plucked strings and a flute melody with quiet stretches. The mixer synthesizes all instruments and effects locally using Web Audio. It follows the settlement clock for day and night, but keeps music and wind at normal speed. Repeated strikes are limited when several crews work at 6×. Loading a snapshot resets the event history, so earlier repairs and trades stay silent.

### Flight over the crofts

[Harvest with stereo sound](flight.webm) · [On the fence](roost.jpg) · [Taking flight](flight.jpg)

The first croft and every third one after it host a pair of wood pigeons. Watch the posts at opposite corners when the grain is ripe. As the harvester walks in, the birds leave a few ticks apart, circle above the roofs, then settle again before the next harvest. A short burst of feather noise follows the field's position. Their motion comes from the saved harvesting and growth timers. The birds are visual and don't affect grain yield or block the workers. Their arcs are authored around the plot and do not simulate collisions with individual workers or other birds.

Rebuild the folded body, flying body and separate feathered wings with `blender -b --python-exit-code 1 -t 4 -P models/craft.py -- --dove-only`. Run `node sound.mjs --flight --shot --film` for a 1280 × 720 capture from Chrome. The script loads a town, moves the camera through a harvest, records the WebGL canvas with game audio, checks the stereo levels and compares the saved town with a replay. Run `npm test` to check the perch positions, low flight bounds, saved animation phase and sound timing.

### Showers over the market

[Watch the storm with stereo game sound](squall.webm) · [After the first storm](shower-gate.jpg) · [Lanterns on the wet plaza](shower-plaza.jpg)

**Storm** produces a short shower when the order succeeds. The rain and the light on wet paving use real time and clear after about 6 and 13 seconds respectively. Repeating the command extends the weather. The rain has no pathfinding cost. Reloading preserves structural damage and clears the weather. Reduced motion disables the falling streaks. **Sound on** adds rain on the roofs and thunder.

Run `node sound.mjs --storm --film --shot` for a 1280 × 720 recording from the WebGL canvas and the game’s own stereo mixer. The camera moves through an existing market at dusk, closes a gate, breaches it and watches a worker restore it. The test decodes both channels and checks the resulting gate state. The rain uses a depth-tested particle pass over the town. The reflection on the paving estimates nearby lights from the lamp map. It can miss lamps at grazing angles.

In close views of the plaza a foreground lamp post fades while its glow remains on the street. To read routes around a gate, use **Plan** or **Inspect → Traffic**. Lower the camera and center on the arch for a clear view of the crossing.

## Changing light

The clock next to Realm starts at 09:15. A day lasts 24 minutes at 1× speed. Tap the clock to cycle through Day, Dusk, Night and the live clock. A fixed view changes the lighting on this device only. The simulation and guildhall hands keep moving. Returning to live lighting follows the saved tick.

Finished houses, markets, the mill, gates and the guildhall add lamps. An empty cottage has a small porch light. As soon as the first resident moves in, the windows glow, the porch light reaches farther and smoke rises from the chimney. The fire stays lit while residents work. Its presence follows the saved bed assignments. The moving wisps use local animation time and are omitted from river reflections. Workers carry their own lanterns after dark. Light pools approximate spill across surfaces without checking every wall for occlusion.

## Building progress

Survey ropes and a white pennant reserve a plot. Gold means a worker is fetching timber. Green means the bundle is being unloaded. Red marks a disconnected site. Tap a plot to see its assigned worker and task. Lumber stacks shrink as crews raise the frame, fit trusses and finish the roof. Scaffolds flank the gate so the central opening stays visible. A repair keeps the old section's collision until the last step.

[Watch three cottages rise together](raising.webm) · [Inspect the exposed roof frames](raising.jpg)

Each cottage has its own roof frame. Workers set out bundles of cut wood and erect up to three levels of scaffold with ladders, lashed posts, a mortar pail and a draped apron. The scaffold leaves the assigned builder’s approach clear. A gate uses two short towers outside the opening. Workers remain on the ground. From unloading through cleanup, walkers prefer clear ground around new foundations, decks and stacked material. Wall crews stow timber beneath the platform to leave a lane on the builder’s side. A delivery prompts other walkers to reconsider nearby routes at the next cell. Finishing or removing the project releases the space. A narrow approach can still force an overlap with equipment. Only the completed structure or existing wall controls access.

Run `node raising.mjs --film --shot` to recreate the clip. Three ordinary build orders are timed to account for the walking distance from the mill. The recording starts by loading that game at tick 97. The camera moves automatically while the simulation runs at 1×. The test compares the mid-build and finished saves with a continuous replay. Rebuild the staging meshes with `blender -b --python-exit-code 1 -t 4 -P models/craft.py -- --yard-only`.

## Planning a district

Choose a building, then **Layout**. Tap empty plots and switch between buildings to sketch a mixed district. Tap a planned building again with the same design and orientation to erase it, or with another selection to replace it. **Undo** reverses one edit. Zoom out overhead to see matching building icons. Tilt or zoom in to inspect each model.

Select **Cottage** or **Croft** in Layout, choose **Fill** beside the plot count, then tap opposite corners. A single row or column works too. The area fills only empty lots. A cottage fill mixes all four designs, avoiding repeated neighbors where possible. Doors favor paved streets and gates, then the nearest planned or existing market or guildhall. Without a gathering place they face toward the meadow center. Fill decides the orientation when you place the cottages, so lay out the market first. You can still replace individual designs and rotate them with the regular cottage tool.

**Stop** leaves the draft intact. **Undo** clears the first corner or reverses a completed fill as a single edit. To sketch the whole town, place a guildhall and market, fill a row with crofts, then fill the meadow with cottages. [See the 57-project phone preview](fill-phone.jpg).

**Enclose** surrounds the planned plots with a rectangle. Tap an unbuilt edge to move the gold entrance. A shared gate can serve two adjoining blocks. An extra entrance on a free side can restore access if the shared gate is shut. Red marks show orders that would be unreachable after construction. Existing sections stay in place. For other shapes, use **Wall → Trace** separately.

[Edit entrances on a phone](entrances.jpg) · [Build and close one gate](two-gates.webm) · [Watch traffic reroute](two-gates.jpg)

Choose **Gate** while the perimeter is visible. Tap teal wall icons to add entrances and gold gates to remove them. A free-standing ring keeps at least one gate. **Undo** backs out one edit. Choose **Gate** again or **Done** on a short screen to return to your plots. If you resize the district, entrances move to the nearest available sections. The planner leaves shared walls untouched.

To try this from the opening screen, choose **Town plan → Gate**. Tap the wall immediately right of the gold gate. Build the order and wait for the ring to finish. Close the first gate and select **Inspect → Traffic**. The bypass is 12 m long. Traffic highlights workers approaching any lane of the other gate. Run `node two-gates.mjs --shot --film` to record the desktop sequence and test all twelve entrance positions with emulated touch at three sizes.

**Build** submits the whole order, beginning with the new gates. The crew can work several jobs at once. Save after submitting to retain work in progress. Unsubmitted edits are local to the planner and disappear on exit or reload.

[Desktop plan](layout.jpg) · [Phone plan](layout-phone.jpg) · [Finished district](district.jpg)

Run `node layout.mjs --fill --shot` to exercise the two fills and reload the 57-project order at four viewport sizes. Run `node layout.mjs --shot` with the server running for the smaller district. It commissions 20 projects with mouse and touch, then checks the completed desktop district after reloading midway. The deterministic suite also fills all 33 open plots with a 24-section perimeter and compares 80 restores against continuous play.

## Ordering construction

Tap the worker count and choose **Projects**, or select an unfinished site and tap **Projects**. The panel shows assignments, delivery stages, building progress, and which projects need a route to the mill. **View** takes the camera to that site. The number after its name is the permanent site ID. The list keeps creation order while crews work.

- **Normal** lets the next available crew take reachable projects in site order.
- **Next** marks one site with a cyan pennant. The next free worker takes it ahead of normal work and guild preferences. Marking a different site returns the previous choice to Normal. A disconnected priority site keeps its position while workers take other jobs.
- **Hold** marks a site with a violet pennant. It keeps its plot and any reserved stone. Choose Normal or Next to release it. Holding a pending repair leaves the breach passable.

Only unassigned work can be rescheduled. A worker already carrying supplies or building finishes that trip. The simulation keeps running in the panel. Saving records both Next and Hold. A disconnected priority job displays the red access warning on the ground until reconnected.

Choose **Estimate** to pause the town and see the next 45 seconds of game time assuming no new orders. Each bar spans a worker’s assignment through completion or the right edge of the forecast. Choose a waiting project to preview **Next**. Earlier finishes turn green and delays turn amber. **Keep order** discards the preview. **Make next** sends the regular priority order. A site on hold resumes if you make it next.

[Watch the east gate take priority](timeline.webm) · [Compare projects](timeline-1280.jpg) · [Phone preview](timeline-320.jpg)

Run `node timeline.mjs --shot --film` to compare two schedules for 21 stone upgrades in a 15-worker town. The test applies the gate priority through Projects and compares the saved result against replay across four display sizes. `npm test` checks every completion against both schedules for all 900 ticks including a reload during construction.

[Project list](projects.jpg) · [Phone controls](orders-phone.jpg)

With the local server running, `node projects.mjs --shot` checks 22 projects on four screen sizes, including two changes during one browser event, a save and reload, jumping to a site and releasing a hold.

## Settlement economy

Three workers start by the mill. The mill houses one permanent resident and each cottage accommodates two more. Grain ripens ten simulation seconds after planting or harvest. A free worker harvests the field and carries three grain back to the mill by hand, or six with a handcart. If housing and four grain are available, one new worker moves in, up to ten. Couriers collect two grain at the mill and earn three crowns when they deliver it to a market. Removing the market during delivery sends its grain back to the mill. Construction takes priority over new trade trips. Only buildings reachable from the mill contribute to growth and trade. The mill always supplies basic timber. Workers can share a path cell. The mill remains fixed.

### Growing a second ward

[Compare roads](ward-choice.jpg) · [Edit the extension](ward-plan.jpg) · [See both wards in service](ward-traffic.jpg) · [Visit the shared gate](ward-built.jpg) · [Watch the expansion](annex.webm)

Open **Charter** at a market inside a finished enclosure and choose **Next ward**. The planner tries rectangular groups of four to nine free plots facing a shared border. It skips occupied squares, streets through a building footprint and plans that would cut access. If there is no room, keep building by hand. The valley has 35 building plots and supports up to 16 workers.

Choose a direction to see the proposed buildings, beds, additional worker capacity and timber trips. Mint marks a crossing into the existing ward. Gold marks a new outer entrance. Each road estimate assumes the other way into the new ward is shut. Paving is separate and shared paving is counted only once when bought. Actual routes can change as the town grows.

**Edit plan** opens the usual lot editor. Choose **Gate** and tap the mint marker to cancel fitting an existing wall, or tap another finished wall beside a new plot to move the link. **Undo** restores the previous choice. **Build** commits the new lots, perimeter and optional conversion together. The wall keeps its number and blocks movement until the crew finishes the opening. Saving during the conversion preserves the work.

At a market, choose **Charter** and select the shared gate row to frame both wards and the route between them. You can also select the shared gate on the ground and use **Inspect → Traffic**. Use **Follow** to ride with the named worker, **Back** to return to both wards and **Close-up** to inspect the arch. A queued closure lets anyone under the arch finish crossing. The cutoff warning checks their expected exit.

Run `node annex.mjs --shot --film` with the local server running. It starts from a developed market quarter, compares two directions, changes and restores the crossing, builds, reloads and checks the result against fixed-tick replay. The deterministic suite also closes the link, checks both quoted routes against real paths and earns both charter bonuses.

### Market charters

[View the district on a phone](charter-map.jpg) · [The gilded scales](charter-stall.jpg) · [Suspended after a breach](charter-breach.jpg) · [Watch signing, sale, breach, reload and repair](charter.webm)

After **Town plan** starts earning crowns, choose **Charter** beside the building palette. You can also select any finished market or bakehouse and open its charter directly. The gold ring on the map marks that stall. Choose another market in the list to compare districts. Rows with an arrow take you to the structure, including a broken section that needs repair.

1. Finish the ring around the market. A map edge or an unbuilt wall leaves the district open. Irregular boundaries and shared walls count. Each gate separates the lots on its two sides even when open to foot traffic.
2. Keep a working gate open on the perimeter. Check that a cottage inside has a resident and a croft inside has delivered grain. Both need access to the mill.
3. Use **Pave** to surface the current mill route. Mint dots are already paved. Gold dots show new work. Check again if a gate closes or a new oven changes the delivery entrance.
4. Save up 18 crowns and choose **Sign**. The market raises a gilded balance above its canopy. Each local grain sale earns 4 crowns, or 7 for bread. The extra crown is credited only when the sale finishes. Other markets have their own charters. River prices stay the same.

A suspended charter stays with its building. Fix the missing condition and the extra crown returns automatically. The sign stays up while suspended, and the charter book tracks the bonus earned to date. Removing the market removes its charter.

Run `node charter.mjs --shot --film` to start from a district grown from the ordinary opening orders, sign, follow a sale, breach a wall, reload, repair and check replay. Rebuild the gilded staff and swinging enamel scales with `blender -b -t 4 --python-exit-code 1 -P models/craft.py -- --charter-only`.

### Ward banners

[Watch both approaches and the repair](banners.webm) · [Sun](sun-ward-1280.jpg) · [Sheaf](sheaf-ward.jpg) · [After a breach](furled.jpg) · [Phone](sun-ward-390.jpg)

Sign a market charter, then choose **Sheaf**, **Heron** or **Sun**. The seal on the market and the cloth on its gates change together. **Gate view** takes you to an entrance. Tap the banner names to see either approach to a shared gate. The market number distinguishes two stalls even if both choose the same pattern. In this close-up a perpendicular gatehouse may be cut away to show both piers.

Each approach shows the market in the district you are entering. If several signed markets share a district, the one closest to that gate wins, then the lower site number. A suspended charter or river export rolls up the cloth. A breach along a shared border can suspend both districts. Repair the breach and restore the charter conditions to see the banners fly again. Old signed saves default to Sheaf.

Run `node banners.mjs --shot --film` to change the eastern colors, breach the shared gate, reload and check all four approaches after repair. The test starts from two wards built with ordinary orders. Rebuild the standards with `blender -b -t 4 --python-exit-code 1 -P models/craft.py -- --banners-only`.

### Households

[Four designs in daylight](cottages.jpg) · [The same street by lantern light](hearths.jpg)

Each design has its own Blender model. Hearth has rounded terracotta shingles and shutters. Slate loft has paired dormers and a projecting bay. Gallery has a covered balcony and a hanging banner. Porch has a thatched roof and flowering trellis. The temporary roof frames follow the pitch of the selected house.

Run `node cottages.mjs --shot` to place the four homes through the building menu, wait for workers to finish them, save, reload and select each one on desktop and emulated touch. Rebuild the models from `models/houses.py` with `blender -b -t 4 -P models/craft.py -- --houses-only`.

[Empty thatched cottage](vacant.jpg) · [After the tenth arrival](occupied.jpg) · [After reload](residents.jpg)

Run `node hearths.mjs --shot` to grow a row of cottages and two crofts to nine residents in the simulation, then watch the tenth arrival in Chrome. The test samples the actual image of the porch windows at night before the arrival, after it and after reloading.

[Villagers on a phone](households.jpg) · [Back at the cottage](doorstep.jpg) · [Rear wash line](linen.jpg) · [Front door on a small phone](linen-door.jpg)

Tap the worker count, then the address under a name to visit that home. **Follow** watches the worker instead. While following, **Home** goes to the same address. Select a cottage to see both residents and bed occupancy. Brynne lives at the mill. Ivor and Petra share the first cottage. New arrivals take empty beds in connected cottages.

Each occupied cottage has a **Back lane** view. One tunic hangs under the rear eaves for each resident, in that worker’s coat color. The portraits change sides with the view. Choose a portrait to follow its owner on the job, or **Front door** to turn around. A centered house visit hides the planning marks until you move the camera. Select the building again to see its paving estimate.

The cloth and its carved supports come from `models/linen.py`. Rebuild the two assets with `blender -b --python-exit-code 1 -t 4 -P models/craft.py -- --linen-only`. The renderer uses the same household assignments as the hearths, so no additional save fields are needed. The tests compare the moving hems to the tallest hat mesh and exercise portraits after a reload.

After six to eight quiet seconds villagers start home. They use real paths, wear trails and stop at their own doorway. Housemates turn towards one another and chat. A work order takes precedence as soon as they reach the next whole metre. Gate closure can delay that walk or isolate someone already home. Addresses survive disconnection. Removing a cottage frees its residents to take other available beds. Those without one still work and the roster reports **Needs a bed**. Older version 2 saves allocate beds on their first load.

Run `node households.mjs --shot` to follow a new arrival, save on the walk, reload and visit cottages, then remove one and check both households. The Chrome test covers mouse and emulated touch in four viewport sizes. `npm test` checks all four orientations, re-housing, closed gates and interrupted walks.

### Grain at the mill

Select the mill or one of its moving sails and choose **Reserve 4 grain** to keep one new worker’s share off the market. The mill reports how much can be sold and whether a new villager has a bed. Arrivals are checked every ten simulation seconds. **End reserve** frees the stock for sale. The reserve persists through saves and applies to local and river sales. Older version 2 saves start with the reserve off.

Choose **Harvest** at the mill to set a grain target of 12, 24 or 48. The gold bar shows grain in storage and the striped section shows expected deliveries. As long as these cover the target, workers leave ripe crops standing and can take other jobs. Trade and new residents use stored grain and can trigger fresh trips. A target is a dispatch rule, so a full load can put storage over the target.

**Pause** stops new harvests, including guild growth orders and Harvest specialists. Current trips finish. This also means arrivals can stall if grain runs out. Choose a number or **All** to restart. All is the default for new and older towns. The four-grain reserve remains independent.

[Setting a harvest target on a phone](grain-target.jpg) · Run `node harvest-target.mjs --shot` to check target changes, saving, reloading and pausing during a haul.

The curved shelf beside the door has room for four sacks. Each stands for up to two grain. Blue ties mark the protected sacks. The count in the header includes grain beyond this display. A courier who already picked up a load can finish the trip. A courier who reaches the mill after the reserve changes leaves the grain there if a sale would dip into the reserve.

[Windmill](mill.jpg) · [Lanterns at dusk](mill-sunset.jpg) · [Reserved sacks](stores.jpg) · [Phone view](mill-phone.jpg)

Use `node mill.mjs --shot` to select the mill on the opening screen with mouse and touch, restore the reserve and release it. Use `blender -b -t 4 -P models/craft.py -- --mill-only` to bake the tower, sail assembly, sack and tie.

### Fields and timber

Choose **Croft → Crop** to cycle between wheat, red millet, pale oats and bearded barley. In **Layout** the same control changes the brush. Tap a planned croft to switch its crop or choose **Fill** to plant a whole block. Completed crofts replant the same seed after every harvest. The four varieties share timing, yield and storage. Older saves without a crop choice grow wheat.

[Mixed crofts](cropland.jpg) · [Red millet](millet.jpg) · [Phone layout](cropland-plan.jpg) · [Watch the harvest](cropland.webm)

Run `node layout.mjs --grains --shot` to check the four brushes, Fill, Undo and restore. Run `node cropland.mjs --yards --film --shot` to record a town grown from orders. The fixture pauses new harvests until all four fields ripen and resumes them before loading. The test checks the saved game against a replay. The recording uses camera cuts and switches to 3× for regrowth.

[Drying rack](drying-rack.jpg) · [Trestle and rain barrel](straw-stand.jpg)

Some plots have a short bed alongside a covered drying rack or a trestle and rain barrel. The first delivery leaves tied straw on the stand. White and yellow flowers grow against the hurdles. Repeated footfalls thin the corners, and paving removes plants from the occupied verge. The location determines the arrangement, so neighboring construction leaves existing racks in place. The dirt walk joins nearby homes, gates and markets. A closed gate or solid wall interrupts the connection. These visual trails leave travel costs unchanged. Run `blender -b -t 4 -P models/craft.py -- --hay-only` to bake the equipment, bundles and flowers.

Each **Croft** has four raised beds, woven hazel corners and crossing paths. Wheat grows from stubble through green shoots to gold. The harvester enters at the approach cell, works the near and far beds down one side, turns and collects the other two beds before leaving with a basket. The pass takes 64 ticks (3.2 seconds at 1×). The worker's position in the field and the visible cut come from the saved job timer. For pathfinding the worker stays at the approach during this animation. Removing a croft before pickup yields no grain.

[Harvesting in the croft](croft.jpg) · [First delivery](harvest.webm)

Use `blender -b -t 4 -P models/craft.py -- --croft-only` to bake the field and one reusable patch of 50 wheat stalks. Use `--grains-only` for the three other patches in models/grains.py. The renderer turns four copies around the center, with wind and the harvesting pass shared across colour, shadow and reflection views.

At a finished croft, **Handcart** spends nine crowns on a permanent upgrade for that field. A trip already underway finishes normally. On each subsequent job the driver fetches an empty cart at the mill, parks at the field entrance, harvests and returns six grain. The mill and the croft record delivery once the sacks have been unloaded. Removing the croft sends the cart back with whatever it already holds.

The first handcart fits three hoists at the mill. Drivers fetch carts and deliver to a free bay, with each hoist occupied for 16 ticks (0.8 seconds). Select the mill to check how many bays are in use. The worker panel shows who is unloading. A saved lift resumes with its load intact. Removing a croft during the lift sends its cargo back through the ordinary returns process.

If a nearer bay becomes available on a cart's route, the driver stops there and drops the rest of the route. Earlier snapshots may still contain steps to the original bay during unloading. On load, the game discards those unused steps only if they form a continuous walk to another bay. The stopped position, cargo, job and unloading timer still have to pass validation. The regression test starts with an actual earlier snapshot in `mill-approach.json`, just before the driver took a newly available bay.

[Three simultaneous lifts](three-bays.jpg) · [Approach, transfer and reload](unloading.webm)

[Three hoists in motion](receiving.webm) · [Loads arriving](mill-lift-1280.jpg) · [Grain credited](mill-receipt-1280.jpg) · [Phone view](mill-receipt-390.jpg)

After buying a handcart at a croft, tap the mill and choose **Hoists**, or tap a numbered enamel sign directly. Match the teal I, red II and violet III on the hoists to the ledger below. The three bays show the driver, croft number and lift progress from west to east. A green receipt appears when the croft records a delivery. Markets and new arrivals can spend that grain immediately. A new driver replaces the last receipt. **Return** restores your previous view.

Run `node receiving.mjs --shot --film` with the local server running. It loads a 52-site playthrough, selects the mill from Plan, saves during three simultaneous lifts and reloads that save. The test compares all three crofts and the full state against uninterrupted play at four screen sizes and moves the camera to check a direct sign tap. The test of a farm removed on the final tick is in `npm test`.

At the mill, people step away from the axle and shafts as well as the driver. A driver under a hoist holds position while approaching carts and walkers give way. Run `node cart-clearance.mjs --mill` and repeat with `--fast` to check 5,000 ticks with 15 workers and 52 sites. At 60 samples per second and 1× speed, near-mill cart and pedestrian proximity counts fell from 671 to 247, and pedestrian pair counts from 508 to 144. Each count is a pair in one frame inside the test radius. Mesh contact remains possible in heavy traffic. These movements affect drawing alone.

Run `node unloading.mjs --shot --film` to follow the five-croft economy through its first simultaneous transfer at all three bays. The test loads an earlier snapshot from that run, sets daylight for visibility, moves the camera, saves during the lifts, reloads and compares the result to uninterrupted play. Run `blender -b -t 4 -P models/craft.py -- --hoist-only` to bake the mill fittings.

[Loaded handcart](handcart.jpg) · [Harvest, detour and delivery after reload](handcart.webm)

Gate closure accounts for the last metre behind the driver. The simulation saves this trail and distance travelled in fifths of a metre. A stationary driver can draw the cart out of the threshold on the apron. The wheel rotation and the sway of the handles are local animation. Workers share the road and carts do not reserve exclusive lanes. Pedestrians give the cart bed room and try to pass on the same side from frame to frame. The driver turns the shafts with the axle around building corners. The camera can still show overlap in a busy junction. Run `node cart-clearance.mjs` after building to check approximate centre distances over 5,000 ticks with five cart upgrades and three animation samples per tick. This measures positions, so it cannot rule out mesh intersections.

[Wheel tracks after a detour](cart-tracks.jpg) show how the route changes with the gate. Empty and loaded carts wear unpaved ground at different rates. Each metre records up to seven units of wear per pair of entry and exit edges. These marks survive saving, including at crossings. Paving covers them. Tracks have no speed bonus. Older saves start with unmarked soil and keep existing footpaths.

Run `node handcart.mjs --shot --film --tracks` to purchase the upgrade in Chrome, close the west gate and reload mid-haul. The scenario starts with a farm and a market that earned the purchase price. The test checks the alternate crossing and compares the saved delivery to a replay. It uses scripted camera positions and repeats the purchase and restoration at three touch sizes. Use `blender -b -t 4 -P models/craft.py -- --cart-only` to bake the body, wheels and sacks.

Build a **Yard** near future projects. A harvester cuts three bundles from the grove and stacks them in front of the shed. The trees regrow in 24 simulation seconds. Workers cut again when one or fewer bundles remain. **Harvest** covers grain, timber and stone. Builders compare the walk to each available source, loading time and the trip to the site, including paved roads. Each reserves one bundle until pickup. A canceled delivery returns to the mill for reuse. Removing a yard discards the stock still on its rack. Older version 2 snapshots default to empty racks and keep loads already in transit.

The sawyer walks to the grove side of the shed. The three hazels are cut in sequence. Their tied bundles appear on the rack as the worker moves between the stools. All three enter usable inventory together at the end of the 50-tick job. The pathfinder holds the worker at the entrance during these short steps. The saved job timer restores the worker’s position and partly cleared grove. A canceled harvest yields nothing. The crowns regrow from the remaining stumps. Rebuild the shed, bundles, trees and frame saw with `blender -b -t 4 -P models/craft.py -- --wood-only`.

[Working the grove](sawyer.jpg) · [Regrown yard and stocked rack](woodyard.jpg)

### Market counters

Use **Rotate** or R before placing a **Market** to turn its produce display toward the street. This also works in Layout. The gold marker shows the front. Local couriers deliver to the nearest reachable ledge on any of four sides. The export pennant, hanging lamps and future bakehouse door turn with the stall.

Choose **Market** and tap **Cloth** to preview Madder stripes, a high Jade pavilion, the curved Sunburst roof or twin Plum peaks. In **Layout**, use **Style** before tapping a plot. **Rotate** changes the front counter’s direction. The colors, stock on display and rooflines vary. Every stall has the same prices and four receiving ledges. An oven upgrade replaces the cloth stall with a bakehouse.

[Four stalls built in one layout](market-row.jpg) · [Watch construction and selection after reload](drapers.webm)

Run `node drapers.mjs --shot --film` to choose and place all four market styles, accelerate construction, reload and select the finished markets. This uses the browser controls with scripted camera angles. `blender -b -t 4 -P models/craft.py -- --canvas-only` bakes the three additional patterns. Older stalls use their saved paint value.

[At the counter](counter.jpg) · [Watch the market go up and the first sale resume after reload](counter.webm)

An idle villager steps aside for the delivery. The merchant moves to the receiving side while the worker raises the basket and slides it across the ledge. The merchant is part of the stall and uses no worker slot. At the end of 14 trade ticks, a connected stall receives two grain and pays three crowns. The worker owns the load until settlement. For the next 24 ticks an optional receipt records the counter so the merchant can finish putting the basket away after a reload. A disconnected sale sends the load back. Exports and oven batches use their own animations.

Run `node merchant.mjs --shot --film` to place and rotate a market, save mid-exchange, reload, and verify exactly one payment against replay in Chrome. The test uses mouse and emulated touch. The recording moves the camera programmatically for a closer view.

Select a finished market and choose **Export** to send two grain across the toll bridge. Payment of seven crowns arrives only when the courier returns. **Bridge** moves the camera to the toll towers. Closing the last gate can strand a courier with the money. Reopen it or breach a wall to let them home. Removing the market redirects any carried grain or money to the mill. **Trade locally** switches future trips back to a quicker three-crown sale.

After the clerk pays, choose **Bridge → Cargo** to ride alongside the latest outbound load. The second button label appears only while a shipment is on the road. Drag to leave the cart, or choose **Bridge** to return. A carrier takes the buyer’s grain or loaves up the eastern pass. The carrier belongs to the toll office and uses no village bed. Each load stays on the road for 66 seconds at normal speed. Only the returning village courier deposits crowns.

[Follow a bread cart across a save and reload](freight.webm) · [Grain on a phone](freight-390.jpg) · [Bread in landscape](freight-740.jpg) · [Full view](freight-1280.jpg)

At the east granary, the camera turns to face the loading bay. The doors start rolling before the driver reaches them and wait for the last wheel to clear. Another nearby cart keeps the opening clear. The view returns to the bridge after delivery. This granary receives exports and cannot be built or managed by the player.

[Granary at night](granary.webm) · [Portrait approach](depot-390.jpg) · [Landscape approach](depot-740.jpg) · [Coach lights](depot-1280.jpg)

Run `node freight.mjs --arrival --shot --film` to check a delivery at three screen sizes, reload on approach in the touch views and record the desktop arrival. Bake the receiving hall and sliding door with `blender -b -t 4 -P models/craft.py -- --depot-only`.

The version 2 snapshot stores a departure tick and cargo type per load. Older saves start with an empty road. The cart position, axle angle, gait and wheel spin come from distance along the graded road. Run `node freight.mjs --shot --film` to build through the simulation, open the saved settlement in Chrome, follow a load, reload and check the return to the bridge. Rebuild the carrier and loaves with `blender -b -t 4 -P models/craft.py -- --freight-only`.

Choose **Bakehouse** at a finished market for 12 crowns. Any sale already underway finishes first. A builder brings timber to the new oven. Use **Streets** to plan a path to the oven door. Each batch uses two grain and takes 88 ticks in the oven. Bread earns six crowns locally or eleven across the bridge. The mill’s grain reserve still applies. Removing the shop returns unused grain, sells baked bread locally or brings back the export payment already collected.

[Watch a market convert, bake and export](baker.webm) · [At the oven](baking.jpg) · [Phone controls](baker-phone.jpg)

Run `node baker.mjs --film --shot` to check both prices on desktop and touch, including a phone reload mid-batch. Rebuild the shop, bread tray, peel and loaves with `blender -b -t 4 -P models/craft.py -- --oven-only`.

A blue pennant with two woven waves flies above the market while exports are enabled. Tap the cloth or the stall to change trading mode. The pennant records the selected policy even if a gate has blocked the route. The trading booth has a scalloped canopy, glazed jars, fitted timber counter, produce bins and lamps.

[Market in daylight](market.jpg) · [Market at dusk](market-dusk.jpg)

Run `node market.mjs --shot` to switch a local market to export, restore it, photograph both lighting conditions and select the pennant by touch to return to local trade. Use `blender -b -t 4 -P models/craft.py -- --market-only` to rebuild the booth, merchant and pennant pole.

The clerk weighs one load at a time. The next courier waits one metre from the counter. The oldest waiting load goes first, with worker ID breaking ties. During the 36-tick exchange the basket moves onto the counter and the balance tilts. Removing a market before payment sends the grain back to the mill. Removing it after payment sends the purse back instead. Both the queue and the exchange timer survive a save. Outbound and returning couriers take opposite sides of the bridge visually. They share a single navigation path.

## Working on a whole wall

[Watch 17 upgrades and three repairs](walls.webm) · [Stone district](masonry-town.jpg) · [Desktop order](walls-1280.jpg) · [Phone order](walls-390.jpg) · [Last exit warning](walls-risk.jpg)

[Limestone and corbels](ashlar.jpg) · [Broken upper courses](ashlar-hit.jpg) · [Breach after reload](ashlar-gap.jpg)

Weathering follows the stone faces across the full length of the wall. The carved courses come off in three stages. At one remaining point of strength a low wall still blocks workers, but taps over it reach villagers and buildings beyond. At zero, all three central lanes open. The remaining rubble is selectable from above. The picker uses the surviving Blender triangles around the gap and a low solid core to close hairline mortar joints.

Run `node quarry.mjs --faces` for these views and the stone gate test. Rebuild the four course meshes with `blender -b -t 4 --python-exit-code 1 -P models/craft.py -- --ashlar-only`. The bake checks bearing on the course below and clearance through the breach.

Select a built wall or gate and choose **Wall crew**. The map follows every joined post, including branches, corners and breached sections. A gap where no wall has been built ends the run. Gold highlights the sections the order will affect. Check the estimate before confirming, especially when a breach is your only route to the bridge.

- **Stone** queues one block for each available timber section. You can order more than the mill holds or even start before building a quarry. A worker reserves each block on taking the job. Sections waiting for supplies remain usable.
- **Repairs** sends workers with timber to damaged sections. Crews keep the previous gate setting. Repairing a broken closed gate blocks the passage again.
- **Unqueue** withdraws waiting requests on that wall, including held requests. Crews finish trips already started. Use **Projects** to hold a single request or give one the next available worker.

The command includes the selected section, operation and exact list of target IDs. The simulation checks that list again before changing any sections. If the group changed, reopen the preview. A section with a crossing underway or work already assigned is excluded from new orders.

Run `node walls.mjs --shot --film` against the local server. The desktop recording starts from a settlement built by simulation commands. It queues upgrades with zero stone, adds three quarries at 6× speed, reloads during construction, waits for the full wall and repairs three breaches. Phone checks cover held orders, withdrawal and the warning for closing the last exit.

## Quarry and masonry

[Watch Ivor deliver a block](lifting.webm) · [Swinging the jib](lifting.jpg) · [Collecting stone](handoff-stone.jpg)

Use **Rotate** before placing a **Quarry** or **Yard** to turn the collection point a quarter turn. The gold arrow indicates the working side. At the quarry the worker hoists a block from the cutting shelf, swings the jib and lowers the straps into reach. Save during the lift and the wheel, arm and block resume together on load.

Each load adds one stone when it reaches the mill. Crews aim to keep eight free blocks in stock. Select a completed wall or gate and choose **Masonry · 1 stone** to reserve one block. A mason collects it, carries it to the section and builds up the new stone courses. The old passage stays open or closed during construction. A finished gate keeps its setting.

Removing the section before pickup releases the reservation. Canceling during transport sends the block back to the mill. A block already fitted into the wall is spent. A mason cut off from the site can return the block to the mill for the same job. Reopen the path to resume. A stranded quarry worker keeps the load until a path opens.

**Storm** progressively strips the battlements and stonework. The stone gate loses its embroidered banners, then its parapet and upper door planks. The last storm drops the arch between the standing piers. The stones settle on either side of the lane. You can select a building through the gap or tap the debris from above to order repairs. Loading a breach shows the settled rubble. **Repair** reuses the fallen stone with a fresh timber delivery, even if the quarry is gone. **Fit gate** preserves stonework.

[Quarry at work](quarry.jpg) · [Completed gate and walls](stonewall.jpg) · [Damaged stonework](chipped.jpg) · [Reopened passage after reload](stonegap.jpg)

[Broken parapet](arch-damage.jpg) · [Falling arch](arch-fall.jpg) · [Gate after reload](arch-gap.jpg)

Run `node lifting.mjs --film --shot` to record construction, the handoff and the first delivery. The test moves the camera and checks the saved worker position and stock before and after delivery. Run `node quarry.mjs --shot` against the local server to repeat the touch sequence in Chrome and refresh these images. Rebuild the crane alone with `blender -b -t 4 -P models/craft.py -- --quarry-only` or the quarry and masonry models with `blender -b -t 4 -P models/craft.py -- --stone-only`.

## Connected districts

Choose a wall or gate and press **Inspect**. Nearby buildings that obscure the section disappear from the close-up, including their lights, smoke and tap targets. They continue working. **Return** restores the previous camera and the full set of actions.

Choose **Traffic** during a wall or gate inspection to see the passage and any bypass together. That view stays available through a breach and its repair. The report names the people approaching the selected opening. After a change, each worker finishes the current step before taking a new path. Their name joins the reroute report only once the simulation has confirmed the change. The report lasts up to 3.8 seconds of real time. Reloading shows the current journeys without replaying old notices.

The moving line and **Follow** button prioritise the named travellers, favouring loaded trips. A narrow cutaway reveals the highlighted worker under overhangs. Teal means the selected gate and gold means the bypass. Other workers on either route appear as small dots. The path updates at the next cell where the worker can change course and stops at the crossing. Marks fade after a crossing and disappear within 1.4 simulation seconds. **Close-up** returns to the doors.

Choose **Follow** beside a worker's name to leave the overlays and travel with them. When the route includes a gate, the camera starts on the approach side and keeps its bearing through the opening. Buildings that block this view are temporarily hidden. Orbit or zoom to take control. **Back to gate** or Escape takes you back to Traffic. **Return** then restores the earlier view.

[Walk through the east gate](ride.jpg) · [Watch the detour at street level](ride.webm) · [Phone controls](traffic-phone.jpg)

Run `node ride.mjs --film --shot` to close the west gate, follow an active delivery through the east gate and return to the overview using the in-game controls. The check replays the closure against the saved town, including the carried load and its delivery. The local camera and selected worker are outside the save.

### Forecast a gate closure

[Compare open and closed routes](forecast-1280.jpg) · [Phone view](forecast-390.jpg) · [Ivor takes the outer gate](forecast-route.jpg) · [The arrival](forecast-arrived.jpg) · [Watch the full trip](forecast.webm)

Select an open gate and choose **Inspect → Traffic → Forecast**. The town pauses for review. Choose a worker already headed through this gate. The map compares the current route in mint with a dashed gold route if the gate closes. The red ring marks your gate. A hollow dot marks the worker’s starting point. Each trip has its own timing, including paving, carts and people already clearing the arch.

**Keep open** resumes play unchanged. **Close & follow** queues a real closure and follows that worker. The arrival message compares the elapsed ticks and next activity with the prediction. **Back to gate** returns to the crossing. When nobody is approaching, the forecast still shows access losses and a **Close gate** option.

The two simulations cover the current leg for up to 15 seconds of game time, assuming no additional orders. A new assignment, a blocked path or a longer trip can leave the time difference unknown. The access warning checks current connections with other pending closures applied. Camera and forecast state are local. Run `node forecast.mjs --shot --film` for a two-ward example with fifteen workers and an independent replay.

[Watch the closure, storm, reload and repair](reroute.webm) · [Two workers turn east](reroute-1280-detour.jpg) · [Brynne takes the breach](reroute-1280-breach.jpg) · [Repairs under way](reroute-1280-crew.jpg) · [Juna reroutes](reroute-1280-restored.jpg)

Run `node reroute.mjs --shot --film` to play this sequence in Chrome with mouse and emulated touch. It uses a 16-worker settlement built with ordinary commands. Close the western gate when Brynne and Sibyl approach, then use **Storm** twice. Brynne doubles back with the grain while Sibyl continues to the east gate. Save, load, inspect the gap and order a repair. Workers can pass through until the builder finishes. The closed gate then blocks the route again. The test checks the saved paths against the simulation and verifies that the east gate still carries traffic.

[Two gates on the same wall](gate-routes.jpg) · [Traffic through the east gate](gate-traffic.jpg) · [Watch the closure, reload and crossings](circuit.webm)

Run `node circuit.mjs --shot --film` with the local server running. The test builds the two districts from ordinary orders in a simulation fixture, then opens that save in Chrome. It closes the west gate with Brynne and Sibyl already carrying goods, reloads the browser, and follows the east gate. It compares the saved town with a replay that checks both workers physically crossed with cargo and finished their deliveries. It also checks framing and camera return on three emulated phone sizes.

[Closed gallery](gatehouse.jpg) · [Folded panels](folded.jpg) · [First storm](split-door.jpg) · [Breach after reload](breach-door.jpg)

[Bell gate in play](belfry.webm) · [The paired roofs](belfry.jpg) · [After dark](belfry-night.jpg)

Choose **Gate → Design** to switch between Oak and Bell. Oak has a slate roof and an acorn shield. Bell has a green copper spire, a bronze bell and a sun medallion. District layouts alternate the two designs when you add entrances. Older saves still use Oak. Either design can be upgraded to the same stone gatehouse, which replaces the timber gallery and bell.

The bell tilts with the hinges. With sound enabled, a gate change rings it once. Reloading a moving gate restores the pose without replaying the chime. Run `blender -b --python-exit-code 1 -t 4 -P models/craft.py -- --belfry-only` to recreate both new meshes. Use `node bell-gate.mjs --film --shot` for the placement and spire selection checks. The recording starts with manual placement via the browser controls and then loads a simulation-built district for the paired view.

In Chrome on the M4 Pro Mini, `node benchmark.mjs --night --squares --bells` averaged 60 fps over 360 frames at 1920 × 1080. The 6× scene contained 40 structures, 16 workers, five bell gates and 14 lights. The 95th percentile frame took 16.7 ms and no frame exceeded 32 ms.

Both timber entrances have a half-timbered gallery and lanterns. Tap the roof, shield or doorway to control it. The oak doors fold into four panels to leave the neighboring lots clear. The animation takes seven simulation ticks, or 0.35 seconds at 1×. Access changes on the simulation tick accepting the order. Loading a snapshot sets the doors directly to the saved position. A solid section keeps its outer masonry piers through both stages of damage.

`node gatehouse.mjs --shot` opens and closes the gate with touch and mouse, applies both storms, reloads the breach and waits for worker repair in Chrome. It checks the route across the threshold at each step. `npm test` samples the actual panel meshes at 181 positions in each damage state. The panels reach 0.855 m from the wall plane and leave a 2.956 m clear lane when fully folded. The test checks panel clearance separately from worker pathfinding. Use `blender -b -t 4 -P models/craft.py -- --court-only` to bake the palisade, gallery and doors.

A shared lookout rises where two finished sections turn a corner. A three-way or four-way junction still gets one tower. Timber walls have a roofed gallery. Upgrading an adjoining section to masonry replaces the gallery with a stone parapet and pennant. The central breach leaves the end posts standing. Dismantle one arm of a corner and its lookout disappears. Tap the tower on the side of the section you want to select. Towers share the existing wall footprint and have no independent crew or collision.

After dusk, the leaded windows glow as long as the lanes on all four sides of the post connect to the mill. Cut off one side and that lookout goes dark. Stone lookouts also fly a high teal pennant when connected and a shorter red one when cut off. Opening another gate or making a breach restores the signal if the workers can get through. These signals follow the same routes the workers use and are recomputed from a loaded settlement.

[Timber lookout](slate.jpg) · [Connected stone gallery](signal.jpg) · [The same gallery after closing the final gate](silent.jpg)

![Nine villagers in a district with timber and stone lookouts](watch.jpg)

Run `node towers.mjs --shot` to build this settlement and check low-angle mouse and touch selection in Chrome. The test taps the timber finial and moving stone pennant, then measures window light before closure, after closure and following reopening. Use `blender -b -t 4 -P models/craft.py -- --tower-only` to regenerate the five tower parts.

Choose **Wall → Trace** to draw a wall that turns corners. Tap a post, then tap the end of each stretch. A diagonal tap takes the longer axis first unless that would cross the draft. Tap **Undo** or press Backspace to undo a stretch. Return to the first post to close the loop. Existing sections count as shared edges. Each trace makes one path without self-intersections. Extend it later by starting another trace on a shared post.

Closing an outline adds a gate if there isn't one already. Tap a section to switch between wall and gate. For an open run, choose **Gates** first and **Posts** to resume drawing. Gold marks entrances. A warning counts lots that would lose access to the mill and identifies a cut-off toll bridge. The forecast assumes all outstanding projects finish, including pending gate conversions. It does not prevent deliberate closures. **Build** queues new gates first and then the walls. Drafts remain local until you order construction. Saving during construction preserves the accepted orders and each worker's progress.

[Two entrances on a stepped perimeter](trace.jpg) · [Phone planning view](trace-phone.jpg)

Choose **Wall → Enclose** to preview a perimeter around the current settlement. Tap an edge to reposition the gold gate. **Redraw** lets you choose the two opposite corner plots of a smaller or larger district. Select the same plot twice to enclose one lot. Existing shared edges are reused. The confirmation count includes only new sections. If a shared edge already has a gate, you can tap a free edge to add another.

To check every entrance, tap the worker count and choose **Gates**. Pick a marker or use the list, ordered north to south then west to east. White dots track workers, diamonds show open gates, bars mark closed ones and a cross shows a breach. The mint line previews a bypass. Tapping a marker only selects it. **Inspect** brings the camera down to the passage, where Storm, Repair and Traffic work as usual.

In the Gates panel, **Close** waits for people and carts to clear the threshold. Choose **Keep open** to cancel a waiting order. A closure that would disconnect workers, sites or the bridge asks for **Confirm close**. Changing the selection cancels confirmation. The forecast assumes other queued closures finish first. Workers can still move while a closure waits.

[Gate map](gate-map.jpg) · [Closing the last route](gate-map-risk.jpg) · [Restored breach](gate-map-gap.jpg)

With the server running, `node gate-map.mjs --shot` tests the three gates of a 16-worker town on desktop and three emulated touch layouts. It checks marker selection, canceling and confirming a risky closure, reopening, breaching, reloading and ordering repairs. Desktop also waits for the repair and compares the town with a replay from the saved order.

Select a gate to preview how it changes access to the mill. Gold dashes show a detour available after closing. Coral brackets mark sites that would lose access, and mint brackets mark sites that would regain it when opened. The hint counts affected workers at their current positions and flags a cut-off bridge. A worker in the threshold must clear it before the doors can close. A warning still lets you choose to seal a district. Unfinished projects count as sites, and planned walls start blocking only when complete.

When a worker takes the order, their name and dotted path show the actual approach and crossing. The label disappears once the trip ends. The two sides stay connected by a turquoise guide until you change the selection. Gold marks the worker's path on a detour and mint marks a direct crossing.

[Worker on a detour](sent-around.jpg) · [Two gates in Plan](gate-pins-1280.jpg) · [Phone view](gate-pins-390.jpg)

For a timed crossing, select an open gate, choose **Send through**, then **Close gate**. The gate lets the assigned worker through and waits for anyone already in the threshold. New arrivals wait outside. Choose **Keep open** to cancel. The same close button works during regular deliveries. The warning counts workers at their current positions, which can change as they walk. A breach cancels a pending closure.

[Waiting for Ivor on a phone](closing-phone.jpg) · [Closed behind the last worker](last-through.jpg)

A swing lasts seven simulation ticks. Workers can plan a route immediately but wait at the entrance until both panels finish opening. The save includes any queued closure and the hinge position. Reversing direction starts from the current angle. The `closeWhenClear` command queues a safe closure and `keepOpen` withdraws it. The original `toggle` command still rejects an immediate closure over occupied ground for compatibility with earlier replays.

Run `node closing.mjs --shot` to cancel a queued order, reload during a crossing, check which side Ivor reached and repeat at 6× on desktop and three phone layouts. The simulation tests exercise both gate orientations and sample the clearance against the actual folded planks, hinges and handles.

When someone is cut off, the worker count turns orange. Tap it, follow a worker marked **Cut off from mill**, then choose **Find route**. You can also select a disconnected building or project. Select the mill or an exporting market to check a cut-off bridge.

[Two gates on the route to Ivor](mill-access.jpg)

The map traces a possible walk from the mill in mint. Gold marks the sections along the way that need attention. **Open gates** changes only the gates shown, using one command that rechecks the route when it runs. **Back** leaves the gates as they were. The simulation keeps running during the preview.

The planner prefers existing gates and minimizes the number of closed gates to open. Equal choices use construction order. It then finds the fastest walk with those gates open. If the route requires converting a wall, the preview points to the first section to visit. A builder on the mill side can **Fit gate** there. When every worker is stranded, a storm breach can reconnect the crew. A section under construction may need to finish before a route becomes available.

Run `node reconnect.mjs --shot` to test the crew list, nested courtyards, a spare exit and three simultaneous loads after a browser refresh on four viewport sizes. `npm test` compares the gate count with exhaustive search across all 64 gate configurations of four adjacent courtyards.

[Gate warning on a phone](gate-loss.jpg) · [Alternate route through a second gate](gate-detour.jpg)

Run `node gates.mjs --shot` for closure warnings, restored isolation and a crossing via a second entrance. The delivery checks in `npm test` try 150 closure timings during a build. If a route reopens immediately, builders recheck it before returning their load. On a sustained closure they release the project and bring timber back to the mill when reachable.

Select a finished wall and **Fit gate** to have a worker rebuild it in place. Its previous blocking state remains in effect during the conversion. The completed gate opens automatically. Selecting a finished section draws the shortest travel-time route between its two sides in turquoise, including detours under roofs. **Send through** or **Send around** dispatches the available worker who can reach either side fastest. **No passage** means the two sides are disconnected. In Plan and Traffic, a bright rim identifies the selected gate or breach. Other markers show gates and breaches along the bypass. When a gate cuts off a market delivery, a courier who can reach the mill returns the cargo. A stranded courier keeps the load until a route reopens.

[See a worker convert the central section](fitting.webm) · [Ribs over closed doors](fitting-ribs.jpg) · [Gallery](fitting-frame-1280.jpg) · [Phone view](fitting-frame-390.jpg) · [Open crossing](fitting-open.jpg)

The worker strips the upper courses, sets the leaves between the piers, then finishes the gallery. A solid wall keeps its doors shut until the job ends. Fitting a breach keeps the leaves folded back throughout. Run `node fitting.mjs --shot --film` to test the change from a 22 m bypass to a 2 m crossing. The three touch runs save and reload during fitting. `npm test` restores on every tick for intact, damaged and breached timber.

Run `node districts.mjs` to build all 420 possible rectangular enclosures and walk through each gate. Run `node shapes.mjs` for the 213 simple boundaries in a three-by-three block, with mid-build restoration, closure and reopening. With the server running, `node outline.mjs` tests mouse and touch tracing, undo, access prediction, reloading and shared edges in Chrome. Add `--shot` to refresh the preview images.

## Following villagers

[Grain delivery through the east gate](route-view.webm) · [Desktop](route-view-1280.jpg) · [Phone](route-view-390.jpg)

Tap a worker in a close view or use **Follow** in the crew list. Choose **Route** to see the journey from above. The ring marks the worker, the gold line follows their remaining steps and the diamond marks the stop. Lines stay visible over roofs. The camera holds its view while the worker walks and reframes when a new path is assigned. **Next worker** keeps the wide view. **Close-up** returns to street level. Dragging or zooming releases the camera.

[Redirect one delivery](divert.webm) · [Two routes on desktop](divert-1280.jpg) · [Phone](divert-390.jpg)

When a loaded worker has another open gate available on the way to the same stop, **Route** shows the alternative in turquoise. **Via east +12m**, for instance, sends this load through a crossing east of the current one and adds 12 metres. The town slows to ¼× while you choose. Tap the speed button to keep moving at your prior pace. Choosing a route resumes that pace too. Both gates stay open for everyone else. The order keeps the worker’s current step, goods and destination. Closing a gate or changing the network can cause another replan. The choice applies only to this leg.

Run `node route-view.mjs --divert --shot --film` to redirect Brynne’s two grain to the same market. The phone checks reload mid-trip. Desktop replays the delivery across the eastern gate. `npm test` checks 45 order timings, including a stale alternative, concurrent traffic through the western gate, save and restoration and a single three-crown receipt.

Run `node route-view.mjs --shot --film` to load a two-district town just after the west gate closes. Chrome follows Brynne to the mill and checks that the framing clears the controls. Replay confirms the grain physically crossed the east gate. Three emulated phone sizes check the controls and switching workers. `node route-angle.mjs` compares 204 carrying positions with the standard angled town view. Building selection shapes intercepted 188 sightlines in that view and 99 with the new angle. This measures camera geometry before the renderer clears the worker’s silhouette. It does not measure final visible pixels.

Select a project to see the route of its assigned worker. Tap the worker count to see everyone’s job and coat color. Choose **Follow** or tap a villager at close range to track that person. A ring marks their feet and their current route remains visible. **Next worker** cycles through the crew. Pan to move freely and choose **Follow** to recenter. **Back** leaves the worker view. The crew list is available from the start. Priority controls require a connected guildhall.

Follow chooses a view along the street using nearby buildings, the worker’s heading and up to twelve cells of the current route. The heading stays fixed until you orbit or select a worker again. The camera can still pass behind a building when the worker rounds a corner. A cutaway clears the immediate sight line while leaving low plants and the ground visible.

[Follow Sibyl through the west gate](delivery-lane.webm) · [At the market](delivery-lane.jpg)

Run `node streetview.mjs` to verify the crossing against replay, camera stability, manual orbit and room above the controls in Chrome. Add `--film --shot` to capture the delivery only. The sight-line test in `npm test` compares six starting bearings at two distances using a fixed reference facing. It checks the face against selectable geometry before the shader clears the view. It does not measure visibility through every animation frame.

Scroll or pinch closer while following to see a villager carry a load. Orbit with right-drag or two fingers. A partial cutaway keeps most of the tracked figure visible behind structures. Each of the sixteen villagers has a modeled face and hair or headwear. Look for Rowen’s glasses, Sibyl’s wildflower circlet and Wren’s tied beard. Three shared tunics carry individual dyes. The loader joins each head to its tunic before uploading the mesh, so the portrait and the moving figure use the same geometry.

[All sixteen villagers](villagers.png) come from the in-game roster. Run `node villagers.mjs --shot` to collect the portraits, follow everyone, then check that each portrait is unchanged after saving and reloading in the phone layout.

[Meet the crew](roster.jpg) · [Brynne, Ivor and Petra](brynne.jpg) · [Delivering grain](reaping.jpg)

Villagers still share simulation cells. The renderer spreads them out where there is space and interpolates movement between ticks. Some overlap remains possible at a narrow entrance or during a turn. Elbows flex to carry a basket or bundle. Leg angles follow the distance each figure covers, using separate contact and swing phases. The feet stay level on flat ground. Slopes, sharp turns and overhead loads can still cause clipping. These offsets never open a route, change arrival time or affect gate occupancy.

Run `node follow.mjs` with the local server running to follow the first construction job, pan and resume, then switch workers. Add `--shot` to update [the builder close-up](following.jpg).

## Guildhall

[Stranded workers on a phone](crew-access.jpg) · [Blocked wall project](wall-access.jpg)

Tap the worker count. **Villagers** shows who is working and how many can take a job. If someone is cut off, **Find route** opens a map for a stranded worker, preferring someone with goods. **Projects** gives priority to disconnected orders, starting with any marked **Next**. Held work stays out of the alert. The preview leaves the gates alone until you choose **Open gate**. Back returns to the worker or site. Reopen the panel to address another interruption.

A wall crew short of stone reports whether a quarry needs building, finishing or reconnecting. If production is running, the order waits for the delivery. When nobody needs a builder, the roster can show the next ripening crop or a harvest limit at the mill.

Run `node crew-access.mjs --shot` to close two gates in a 16-worker town, strand nine workers and queue a wall across the boundary. The test backs out of the worker preview, verifies the town against a replay, uses the project alert to open one gate, and checks the finished wall and reconnected workers across a reload. It runs on desktop and three emulated phone layouts.

Build one guildhall, connect it to the mill and select **Crew**. Each villager can prefer building, harvesting or trading. They claim matching work before general dispatch and help with other jobs when free. Priorities persist in saves. The guildhall raises the worker limit to sixteen while connected. Cottages still supply the beds. The four faces of the [guild clock](guild-clock.jpg) advance with simulation time. At the top of each hour the bronze bell swings in the open belfry. With sound enabled you hear one chime. A reload restores the moving hands and bell without replaying the strike. [Illuminated hands](guild-night.jpg) remain legible when the street goes dark.

### Assigning a workplace

With a connected guildhall, select a finished croft, market, bakehouse, quarry or woodyard. Choose **Staff**, pick a villager and tap **Assign**. Their name replaces Staff. Tap it to change the assignment, follow them or choose **No preference → Clear**. In Villagers, tap the workplace below the home address to visit the job site.

[Choosing Lilian on a phone](staff-choice.jpg) · [Harvesting barley](staff-harvest.jpg) · [Watch the assignment, reload and delivery](staff.webm)

A villager has first choice of one workplace. Reassigning someone transfers that preference. Each workplace can have one preferred worker. A project marked **Next** takes precedence. When the site is ready, a free worker at a cell boundary gets their preferred job before trade priorities. Everyone else can cover if the worker is busy, between cells or cut off. Workers keep their regular priorities and can take other work while a crop grows. A disconnected guildhall suspends preferences. Removing a workplace clears its assignment. The mill still enforces its harvest target and reserve.

Run `node staff.mjs --shot --film` to test assigning the sixteenth villager to a field, saving, reloading, finding the workplace in the roster and clearing it on desktop and three emulated phone layouts. The desktop test also resumes the harvest from the mill, follows Lilian and compares the delivery against replay. The simulation suite tests transfers while carrying a load and coverage when both gates close.

### Guild dispatch

The roster shows how long each villager has been home in game time. When a connected villager has been home for an hour, the guildhall matches routine work to nearby available workers and favors those who have rested longer. Specialists, construction orders and the growth policy still go first. The guild estimates walking distance by counting streets across and down, allowing an extra metre for each 25 ticks beyond the first hour at home. Actual paths still use the road network. This rule shares work without promising an equal number of assignments, and does not interrupt trips.

In a 59-site town with six crofts, a quarry, a yard and a market, all 16 villagers took work within five simulated minutes at 1×. Over 24,000 ticks starting at tick 3,000, the same town delivered 1,389 grain and earned 369 crowns, up from 1,293 and 351 before the change. Active trips took 66,274 worker ticks with a remaining path, down from 70,499. These figures depend on the layout and starting state. Run `npm test` for the full comparison against the recorded baseline. Run `node shifts.mjs` for the phone test. It saves while Dahlia is home, reloads, then follows her through a harvest and a three-grain delivery. While following a worker, successful saves briefly show a check mark on **Save** so the trip stays visible.

Choose **Grow crew** in the Villagers tab of a connected guildhall. The switch starts off. During construction, general workers look ahead to the next two arrivals. They bring forward planned cottages when beds are scarce and prefer planned crofts and ripe fields when grain runs low. They favor the closest planned sites to the mill by walking time and send a nearby villager to the oldest ripe crop. The roster shows available beds, grain and the next arrival. Hold, Next and specialist roles still apply. No extra plots are created. Disconnecting the hall pauses the policy until a route reopens. To protect grain from market sales, set the mill reserve separately.

[Growth on a phone](growth-phone.jpg) · [Ten workers](growth-crew.jpg) · [Completed 59-site settlement](growth-district.jpg)

In the 57-project test in `expansion.mjs`, the first crop reached the mill on tick 604 with growth enabled and 4,264 with the normal queue. The last structure finished on tick 2,750 versus 4,310. The sixteenth villager arrived on tick 3,000 versus 6,400. These results depend on this layout, its supply routes and the initial queue. Run `npm test` to repeat both cases. Run `node growth.mjs --shot` for a browser test starting at the first completed guildhall. It enables growth in the roster, saves, reloads, runs at 6× and compares the finished district with an independent replay. The same script tests enable, restore and disable on three phone layouts.

Use `node belfry.mjs --shot` to test a ten o'clock strike in Chrome, reload and select each face by touch. The test checks the scheduled Web Audio sample while the browser output is muted. Run `node guild.mjs` for saved priorities. Use `blender -b -t 4 -P models/craft.py -- --guild-only` to regenerate both meshes. The hall shares its frame and ornament helpers in `models/joinery.py` with the cottages.

## Development

From this folder, use Node 25 and run `npm ci`, then `npm test` to compile TypeScript and test replay, parallel construction, gate closures, queued lots and repairs. With the local server running and Chrome installed, run `node settlement.mjs` for the full browser scenario. Add `--film` to record the interface at 1280 × 800. The test overwrites proof files by default. Use `node settlement.mjs --check` to leave them untouched. Run `node roads.mjs` to check market payment and persistent roads with touch input. The previous play.mjs script and palisade.webm are historical first-release artifacts.

Rebuild the original asset kit using `blender -b -t 4 -P models/craft.py` with Blender 5.2. The exporter bakes bevels into local-space triangles. The exporter writes a temporary file and checks its byte count before replacing a mesh. The loader rejects empty streams and incomplete triangles. Run `node palette.mjs` to test recovery from missing, empty and partial files. Use `node launches.mjs 24` for repeated launches across fresh Chrome contexts, reloads and first touch on the Cottage tool. The script reports load failures, console errors and time through opening the design controls. The .bin models use the OAK1 header, a four-byte little-endian decoded length and a gzip stream. The exporter groups vertex bytes by position within the vertex and stores consecutive differences modulo 256. The browser uses its native gzip decoder, limits each output to the declared triangle count, reverses the differences and restores the original vertex order for rendering and picking. Node mesh checks use the same unpacking logic. Keep the compiled loader and packed models together. Each 12-byte vertex stores three little-endian signed 16-bit coordinates in 1/2048 units, three signed normal bytes and three color bytes. In person meshes, pure red, green and blue channels encode tint strengths for clothes, skin and hair. Other colors carry sRGB values. Append `-- --people-only` to bake only the character kit. The renderer reuses a GPU mesh per model and moves gate leaves and worker limbs independently. Terrain and tree canopies are generated at startup. No third-party runtime or downloaded art is needed.

### One-hour replay

`npm test` includes `node soak.mjs`. Two copies of the same three-ward town play 72,000 ticks at the 20 Hz simulation rate. The first runs continuously. The second reloads a serialized snapshot every 227 ticks, including mid-trip and during gate repairs. Both receive the same 180 orders. The test compares SHA-256 hashes of the complete saved states after each two-minute cycle and checks for 30 breaches, 30 repairs, continued trade and 318 reloads. This measures simulation stability, independent of browser rendering or local storage quotas.

### Launch checks

Run these from this folder with the local server running in another terminal. Each Chrome test uses an isolated profile. The gallery check expects the repository's full `docs` folder at the server root.

- `node welcome.mjs` checks both starts, the local gallery link, the stone gate and the 26 → 2 → 2 → 26 → 2 m crossing sequence. Add `--shot --film` for the recording.
- `node slow-town.mjs` checks a missing file, corrupt data, an eight-second request timeout and a visit that arrives after a croft order. A failed visit falls back to the mill and leaves the player's manual save intact.
- `node lesson.mjs` and `node quarter.mjs` check the guided gate tour and 20-order plan from the mill. `node visit-town.mjs` and `node passage.mjs` cover late-game construction and deliveries.
- `node palette.mjs` checks six touch viewport sizes and recovery after a missing, empty or truncated model.

### Model loading on the Mini

Loopback launches stagger module requests to avoid overwhelming the local Python server. Run `node startup.mjs 30` to start 30 pairs of fresh Chrome contexts together, load all assets and tap Croft. The paired test logs script and model timing, checks for failed requests and counts successful starts. Run `node launches.mjs 80` from this folder with the server running to test repeated starts and refreshes in Chrome.

The first 114 Blender models at checkpoint `c8bb1ba` occupied 5,597,893 bytes packed and expanded to 34,631,496 bytes. At that checkpoint both the browser decoder and the Node mesh reader matched the original vertex buffers at local checkpoint `5a1373f` byte for byte. Run `npm test` to check the two readers and corrupt payload rejection.

Run `node startup.mjs 2 --limited` with the local server running to measure two pairs of simultaneous fresh starts in Chrome with 10 ms simulated latency and a 40 Mbps download limit. On the Mini, navigation through opening the Croft controls took 7.81–7.85 s before packing and 2.46–2.53 s after. These four launches per version use the local Python server and Chrome network emulation. Hosting, browser caches and device speed can change the result.

## Simulation and networking plan

sim.ts owns a 20 Hz integer simulation. A meter takes five ticks on dirt or three on cobbles. Dijkstra search uses arrival tick buckets and fixed neighbor order to resolve ties. The wall changes the passable cells used by the worker itself. A seeded integer generator selects paint. Site IDs remain stable through repair. Worker IDs persist as the town grows. Version 2 JSON includes tick, RNG, next ID, supplies, sites, construction progress, worker assignments, positions, remaining routes, traffic wear and paved cells. Camera, sound, animation, preview and a derived connectivity cache stay local. Commands carry their tick and plain data. LocalTransport snapshots incoming orders and assigns consecutive simulation ticks to rapid inputs. Save and Load stay disabled until those commands have been processed. There is no network listener.

The original sparse checkout at 2e9ac79 predates Wildhaven’s browser peer work. By f4ba452, docs/realm/wildhaven/js/observed-world.js opens TownPeer through vendor/iroh/town_peer.js and the accompanying WebAssembly module. Wildhaven documents the build in vendor/iroh/README.md. Its separate shared-storehouse feature uses Firebase Authentication and Firestore REST. Neither service was exercised or reused here. Evaluate the browser peer module first for a direct client, checking relay reachability and browser compatibility. A possible future integration follows.

- Add a separate authenticated HTTPS service offering a WebSocket session to the browser. A native process behind that service would own an iroh endpoint, manage peer identity and relay selection, and forward room messages to an authoritative host over a versioned protocol. Browser clients would hold scoped session credentials, never the native peer's private key.
- Move command ordering to the authoritative host. Include room, player, sequence, protocol version and desired tick. The host validates membership, permissions, lot state, rates and message sizes, rejects duplicates and orders accepted commands by authoritative tick and sequence. Broadcast accepted events and acknowledgments. Do not trust client snapshots.
- Send a versioned snapshot plus subsequent ordered events on join or reconnect. Compare canonical state hashes at intervals, resync from authority on mismatch and keep presentation local. Cap queues and handle disconnects explicitly.
- Before claiming support, test two browsers behind separate networks with a real gateway and host, including failed authentication, delayed messages, duplicate sends, disconnection mid-build and replay across a breach and repair.

## Valley terrain and vegetation

[High valley](high-valley.jpg) · [Eastern pass](pass.jpg) · [Across the basin](basin.jpg) · [The charter crossing](woodland.jpg) · [Street level](meadow.jpg)

The valley surface is a single indexed grid of 56,169 vertices. One-meter spacing covers the town and central river. Spacing increases to two and four meters in the outer hills. Each point on the ground uses the same triangle as the renderer. The river narrows into the outer hills at each end. The settlement stays level and the approach to the toll towers is graded. Shared vertex normals soften the hillside lighting. A rock shader uses slope, altitude, bands of strata and erosion noise to blend ground cover into exposed cliff and high snow. The camera climbs as you pull back and samples the terrain between you and the target to keep intervening slopes out of the way. Its minimum pitch changes with zoom. The foreground forest fades over 150 milliseconds wherever a crown overlaps a building or a planned site. The camera checks both halves of each wall and gate. Reflections and shadows keep the surrounding forest intact. Buildings can still hide one another at low angles. The distant ridges are scenery. Navigation stops at the meadow boundary except for the crossing.

[A lane between the cottages](lane.jpg) shows how worn tracks collect grit and flints. A 768 × 576 single-channel texture records the lowest modeled surfaces over the settlement each frame. The renderer uses three filter widths to shade soil and paving beneath foundations, workers and gate panels. Unbuilt previews cast no contact shade. The effect covers the meadow, excluding the distant woods and bridge.

Run `node contacts.mjs --shot` to check the ground beneath both orientations of a timber gate and capture the lane. The test reads the WebGL texture after opening, closing, breaching, repairing and removing the gate. It checks the middle meter separately from the debris at each side.

[From the southern copse](copse.jpg) · [Under the maples](grove.jpg)

The game draws its own spruce and maple textures at startup in `foliage.ts`. Forked limbs give the birches a narrow crown, the gold maples a broad canopy and the red maples along the river a pronounced lean. Each twig has a fixed position on its branch. Light, shadows and reflections all follow the cut edges of the leaves and needles. The terrain samples a 512 × 512 map of nearby trunks and deciduous crowns for moss, shade and fallen leaves. Bracken and flowering heather follow the same hills, outside the building meadow and bridge approaches.

The 112-metre trade road in `passroad.ts` leaves the rear of the tollhouse and follows the north bank. A single survey sets the road grade, tree clearance and wheel ruts. The steep turns have dry stone retaining walls, timber rails and patches of heather. The village pathfinder ends at the tollhouse. The road beyond it is outside the building meadow.

Eight exposed seams along the river bend in `crags.ts` generate fractured ledges and fallen stones. Trees leave gaps along the strike of each bed. A half-metre grid records the top of the rock faces for low camera orbits. The placement and worker navigation grids stay on the meadow.

The local seed in `flora.ts` places firs, maples, birches, larch and spruce groves, meadow grass, wild oats and three kinds of wildflowers. Roots follow the same two terrain triangles as the rendered hillside. The plant meshes use WebGL2 instancing. A moving wind field bends the crowns and flower heads in both the visible and shadow passes. The blue channel of the road texture marks building footprints so plants retreat from construction, along with well-used paths and paved streets. This is a visual effect. The grove inside a woodyard is the harvestable timber supply.

Run `node valley.mjs` to check the landscape at eight camera positions and test a low orbit to full zoom, verify the renderer releases its instance attributes, and cancel a touch order before reloading. Add `--shot` to refresh the landscape images. `node growth.mjs --district` captures the full southern wall after the 16th villager arrives. The triangle count for shared templates excludes repeated instances. The test reports both counts separately. It also checks all eight construction icons and the coverage of both foliage masks. Run `node benchmark.mjs --woods --squares --bells` to time the close grove, river bend and a busy 16-worker settlement at 1920 × 1080.

## River crossing

Choose **Bridge** to see the road to the toll station. The river now mirrors the live scene, including lanterns, couriers, tree movement and player buildings. The reflected camera renders at 768 × 480 into a separate buffer clipped to the visible stretch of water. Surface ripples distort this image, with shallows at the bank and small wakes behind the piers. The water level is fixed. Waves are visual and do not affect crossing times. Nearby tree crowns fade as the camera passes through them. Their shadows and reflections remain.

[Bridge overview](crossing.jpg) · [Downstream](current.jpg) · [Dusk](afterglow.jpg) · [After dark](lamplight.jpg)

Run `node river.mjs --shot` for the four 1080p views in Chrome with browser frame timing and WebGL error checks. The test opens the bridge using the on-screen control, then switches to a low fixed view for the three lighting conditions. The geometry tests in `npm test` sample the wet riverbed independently to check the water strip and the reflection bounds across 576 camera and aspect combinations.

The detailed deck follows the same camber as courier feet. At close zoom the camera follows that height. Pulling back raises the viewpoint above the river. The shadow map shifts north with the camera, so distant parts of the village may lose shadows when viewing the crossing. Use `blender -b -t 4 -P models/craft.py -- --crossing-only` to regenerate the bridge, clerk, counter and trade props.

## Measuring a full town

### Three wards and five gates

Run `node benchmark.mjs --districts` and repeat with `--night`. The test uses 16 workers, 51 sites and three signed charters. It checks WebGL errors and measures animation frame intervals in Plan at 6×, then reloads and follows Ivor at normal speed. His cart must pass all three expected gates and deliver six grain.

Chrome on the M4 Pro Mini reported ANGLE Metal at 1920 × 1080. In the final separate runs the 360-interval overview averaged 59 fps at both lighting settings. The 95th percentile was 16.8 ms, with five intervals over 32 ms in daylight and six at night. The moving cart averaged 60 fps over 300 intervals with no intervals over 32 ms in either run. With other Chrome checks running simultaneously one daylight sample fell to 46 fps in Plan and 47 fps on the road. These are short local measurements. The touch tests emulate viewport size and touch input in Chrome and do not establish phone performance.

The renderer resolves shader locations once and skips redundant writes between consecutive model parts. `node profile.mjs` counts calls during 240 warmed-up frames. To compare with the location cache alone, run `node profile.mjs b7a86fa` in the original local history. Two runs per version measured about 3.32 million scalar and vector writes before and 787 thousand after. In those instrumented runs the median callback time fell from 16.0–16.1 ms to 3.7 ms. Callback time includes graphics waits. Use the separate frame-interval test above for visible cadence.

`node pixels.mjs b7a86fa` compares SHA-256 hashes of seven 1280 × 800 WebGL buffers at identical frame times. All seven matched on the Mini. The comparison serves only the earlier engine module to a separate browser context. Use a matching earlier commit from the local history if commit IDs change.

### Other scenes

Building material tags use one byte per vertex. On load, the renderer shares corners with exactly matching position, normal, colour and finish. This reduced 1,409,586 tagged vertices to 1,025,036. The contact pass skips triangles above its clip plane for upright buildings. Run `node contacts.mjs` to compare the full and filtered maps in a single frame. On the Mini, all 442,368 pixels matched across 308 draw calls in the town fixture.

The later `node benchmark.mjs --night --squares --masonry` pass measured 60 fps for 180 intervals during a storm close-up after breaching the stone wall at 1×. Its 95th percentile was 16.8 ms, with no intervals over 32 ms. The same run measured 60 fps for 360 intervals in the 16-worker town at 6× before the storm. Chrome on the M4 Pro Mini used ANGLE Metal at 1920 × 1080.

Two runs of `node benchmark.mjs --woods --squares --bells` after the material changes measured 60 fps at 1920 × 1080 in Chrome on the M4 Pro Mini. At 6× speed with 16 workers, 40 sites and five bell towers, the 95th percentile across 360 intervals was 16.8 ms and 16.7 ms respectively. Neither sample had an interval above 32 ms. These are short samples on one machine.

`node routes.mjs` compares 60 batches of 16 route searches in Chrome. It uses a synthetic stress case with all 16 villagers assigned to active sites. On the M4 Pro Mini the median batch took 2.2 ms for ordinary terrain costs and 2.5 ms with temporary work areas (95th percentiles 2.5 and 2.8 ms). These timings exclude drawing. The work areas add integer costs only during route selection. They do not slow walking or change the access map. The 57-project tests sample each tick for overlaps with other crews’ foundations, decks and supplies, with and without the guild growth policy.

With the server on port 8743, Chrome installed and dependencies available, run `node benchmark.mjs`. The test uses an isolated browser profile at 1920 × 1080. It measures animation frame intervals at the opening, during perimeter construction and in a 16-worker settlement with 40 structures at 6× speed. It then closes the gate, applies two storms to a wall, saves, reloads and orders repair. It checks actual route availability at all five stages. Frame intervals measure browser callbacks and include display pacing. Add `--night` to repeat under fixed night lighting. Add `--night --shots` to refresh the two lighting screenshots after the repair test.

Run `node benchmark.mjs --night --squares --masonry --shots` to build a quarry and pay for the expanded paving with market proceeds. This version upgrades all 22 perimeter sections through one wall crew order and uses three storms. The 16-worker M4 Pro Mini run measured 60 fps at 1920 × 1080 with 350 paved cells, 18 squares and 16 street lights. With contact shading enabled, the 95th percentile among 360 Chrome frame intervals at 6× speed was 16.8 ms and none exceeded 32 ms. The route stayed blocked at strengths 3, 2 and 1, opened at 0, stayed open after reload and closed when repaired.

[The stone circuit at dusk](court-dusk.jpg) · [Street lights after dark](court-night.jpg)

## Recorded evidence

[The sounds of Oakmoot Vale](vale.webm) captures the WebGL canvas and the game’s stereo output at 1280 × 720. The camera moves from the mill to workers putting up a gate between two wall sections. The gate closes, takes storm damage, breaks and is repaired. The camera then follows the river at dusk. Orders use the game controls. The camera moves between scripted viewpoints. The recording excludes menus and pointer gestures. Run `node sound.mjs --film` to record it again or `node sound.mjs` to verify audio, the repaired gate, mute controls and eight viewport sizes without saving a video.

[Trading across the river](toll.webm) follows Brynne and Petra on the route from three markets. The clip starts from a simulated save as the first courier reaches the bridge. The test uses the roster and camera controls, waits for all three deliveries, then checks each market earned seven crowns. Run `node toll.mjs --film --shot` in Chrome with the local server running. Omit both flags for a test without recording.

[Crossing the bridge](convoy.jpg) · [At the counter](exchange.jpg) · [Waiting for the scales](queue.jpg) · [Returning with payment](homeward.jpg)

[First harvest](harvest.webm) follows Brynne from the roster through timber collection, croft construction, ripening wheat and her first basket of grain. Run `node harvest.mjs --film --shot` for the recording and close-ups. The test checks that the mill gains three grain. Use `node harvest.mjs` for a check without updating the evidence.

[Wall breach and repair](breach.webm) shows a 16-worker, 40-structure town in Chromium. It captures the WebGL canvas at 1152 × 648 without the control bar. The gate closes, two storms open a breach, the saved state reloads, and a worker repairs it. The recorded test checked path availability after each change. The settlement recording below includes the controls, building previews and loading screen.

[Dusk](dusk.jpg) · [Night](night.jpg) · [Gameplay recording](settlement.webm) · [Phone view](phone.jpg) · [Paved roads](roads.jpg) · [Opening view](opening.jpg) · [Villagers](villagers.jpg) · [Construction](jobs.jpg) · [Town plan](plan.jpg) · [Town](town.jpg) · [Street view](crew.jpg)

Run `node wood.mjs` to build a yard in Chrome, reload mid-cut, reload the stocked yard and supply three wall segments. Add `--shot` to capture the harvest and wait for regrowth before ordering the wall. This allows a second harvest as the builders empty the rack.

Run `node palette.mjs` with the local server running to test six touch layouts and recovery from a failed model request. Add `--shot` to update the phone screenshot.

The settlement scenario uses emulated touch in Chrome on the Mini. It orders a perimeter with fifteen connected wall sections and one gate, two markets, two crofts and two additional cottages. The save includes 24 structures with the starter cottage and mill. The original release's single-worker screenshots are retained separately. Physical touchscreen behavior, other browsers and overnight stability remain unverified.
