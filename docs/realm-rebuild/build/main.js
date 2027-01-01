import { passShelf, passSide, passName } from "./refuge.js";
import { pasture, upperCroft, flockStatus } from "./flock.js";
import { hoofTrack } from "./pony-motion.js";
import { porterWay } from "./haul.js";
import { WinterMap } from "./winter-map.js";
import { ovenFor, cropRoute } from "./bread.js";
import { traderPose, wharf } from "./river-trade.js";
import { FrostView, frostStore, fairTally } from "./frost-view.js";
import { age as winterAge, fairMarket, guests, fairPay, villageNames, district as winterVillage, villageDoor, villageCapacity, winterNeeds, recoveryTrade, onTheWay, canReap, frozenReason, dryLimit, drying, summerCrops, millGoal, cold, frostEntry, sheltered, blowsLeft, windbreak, winterFields, } from "./frost.js";
import { Supplies } from "./supplies.js";
import { banks, bankAt, openBank, villagePlots, upland, uplandAt, spring, ledge, expanded, plotCount, roadWork, clearingWork, hasBridge, insidePlots, roadCell, spanLength, } from "./crossings.js";
import { CrossingView, proposedHamlet } from "./crossing-view.js";
import { localPrice, northernBonus, receiptPrice, lodgeAt } from "./sim.js";
import { ferryPose } from "./ferry.js";
import { sluice, stormAt, wetPlot, shelteredPlot, ebb, } from "./tide.js";
import { Nightfall } from "./nightfall.js";
import { PassageMap } from "./passage.js";
import { FirstSteps, about } from "./steps.js";
import { heraldry, gateView } from "./banners.js";
import { Squall } from "./squall.js";
import { Hoists } from "./receiving.js";
import { townView } from "./overview.js";
import { Harvest, harvest, harvestWait } from "./harvest-watch.js";
import { survey } from "./survey.js";
import { ProjectBook } from "./timeline.js";
import { Builders, buildState, siteView, task, currentBuild, } from "./builders.js";
import { ForecastBook, horizon, seconds } from "./forecast.js";
import { occupied } from "./houses.js";
import { adjoining, ward } from "./ward.js";
import { CharterBook } from "./charter.js";
import { Lesson, starter, approachPlans } from "./lesson.js";
import { gateMap } from "./gate-map.js";
import { PassageReport, bypass } from "./flow.js";
import { freightPose, ease as approachEase } from "./freight.js";
import { crewReport } from "./crew.js";
import { deck } from "./terrain.js";
import { Itinerary, frameTrip, drawTrip, destination } from "./itinerary.js";
import { firstMarket, localStall, counterView, delivery, outcome, waiting, } from "./trade-watch.js";
import { Traffic, gatePins } from "./traffic.js";
import { checkpoint, clocks, loadSave, siteMap, currentKey, entries, saveRows, } from "./saves.js";
import { Soundscape } from "./audio.js";
import { Layout, layoutReport, withLink } from "./layout.js";
import { workList } from "./projects.js";
import { sceneTarget, foreground, ForegroundFade, cutaway, streetView, crossingView, harvestCutaway, laneCutaway, } from "./picking.js";
import { Trace, commission, closed } from "./trace.js";
import { Crowd, dyes } from "./crowd.js";
import { daylight, looks, localTick } from "./lighting.js";
import { cam, cameraPitch, canvas, groundProjector, setStorm, frameSection, frameLevel, followLens, pick, pointerRay, render, } from "./engine.js";
import { buildingIcons, crewIcons, facingYaw, landscape, hills, land, flora, moving, guide, animate, } from "./art.js";
import { designs, canopies, accessPlan, forecastTown, isolated, linkedWalls, restorationLoss, wallTargets, stoneNeeded, canBrace, projectDue, nextSeed, initial, banners, capacity, residence, arrivalGrain, cartCost, unloading, cartLoad, ovenCost, bakeTicks, breadExport, premium, arrivalTicks, marketGrain, bridgeOpen, guild, workplace, growthNeeds, guildLimit, connectedBeds, outpost, hinterland, recoveryTicks, newResident, site as plannedSite, grains, grainTargets, claimed, incomingGrain, harvestOpen, strength, cutsLeft, stoneTarget, reserved, priorities, hz, LocalTransport, reason, road, square, streetPlan, mill, route, reachable, restore, edge, center, enclosure, accessLoss, linkError, previewGate, gateCrew, line, labels, complete, same, yardPoint, snap, otherGate, } from "./sim.js";
const $ = (id) => document.getElementById(id);
let squall = new Squall();
let s = initial(), bus = new LocalTransport(), mode, lot = { x: 0, z: 0 };
const crowd = new Crowd();
const hoists = new Hoists($("hoists"));
let trip;
const projectBook = new ProjectBook();
const forecasts = new ForecastBook();
let watching;
$("review").onclick = () => {
    const h = s.sites.find((a) => a.id === selected);
    if (!traffic || !priorView || !h || bus.pending)
        return;
    forecasts.open(s, h, (r, comparison) => {
        if (s.tick !== r.tick || bus.pending || !priorView)
            return;
        bus.send({ type: "closeWhenClear", id: h.id, tick: r.tick });
        if (!comparison)
            return;
        const entry = {
            id: h.id,
            prior: priorView,
            view: { ...cam },
            auto: !!target,
        };
        track(comparison.id);
        returnGate = entry;
        trip = new Itinerary();
        trip.resumeSpeed = true;
        watching = { start: r.tick, comparison };
        until = 0;
    });
};
function checkForecast(now) {
    if (!watching)
        return;
    const { start, comparison: t, receipt } = watching;
    if (follow !== t.id || !trip || (watching.until && now >= watching.until)) {
        watching = undefined;
        return;
    }
    if (receipt)
        return;
    const w = s.workers.find((a) => a.id === t.id);
    const ticks = s.tick - start;
    if (w.phase !== t.phase || w.job !== t.job || ticks >= t.closed.ticks) {
        const end = t.closed.path.at(-1);
        const match = t.closed.state === "arrived" &&
            w.x === end.x * 5 &&
            w.z === end.z * 5 &&
            w.phase === t.closed.endPhase &&
            ticks === t.closed.ticks;
        watching.receipt = match
            ? "Arrived · " + seconds(ticks) + " · As forecast"
            : w.blocked
                ? "Route blocked"
                : ticks >= horizon && w.phase === t.phase
                    ? "Still traveling"
                    : "Trip changed";
        watching.until = now + 3200;
    }
}
let bridgeView = false, cargoTick;
let follow = 0, people = crowd.update(s, 0), tracking = false;
const origin = { ...cam };
let beforeLoad;
let beforeFrost;
const routeLine = document.querySelector("#routeLine");
const reportFlow = new PassageReport();
let aroundSection = null;
const journeys = new Traffic(document.querySelector("#journeys"));
let traffic = false;
let priorView;
let returnGate;
let screened;
const freeView = new ForegroundFade();
function reset() {
    if (crossings.bank)
        clear();
    stopShow();
    returnGate = undefined;
    traffic = false;
    priorView = undefined;
    screened = undefined;
    trip = undefined;
    follow = 0;
    bridgeView = false;
    cargoTick = undefined;
    tracking = false;
    target = undefined;
    Object.assign(cam, origin);
    if (innerWidth < innerHeight) {
        cam.pitch = 0.82;
        cam.dist = Math.min(49, Math.max(31, (18.5 * innerHeight) / innerWidth));
    }
}
let target;
let sailing;
let passCamera;
let pursuing;
let raising;
const builderStrip = new Builders((worker, site) => {
    const w = s.workers.find((a) => a.id === worker);
    const h = w && currentBuild(s, w);
    if (!w || !h || h.id !== site)
        return;
    const show = {
        worker,
        site,
        selected,
        view: { ...cam },
        pace: speed,
        name: w.name,
        kind: task(h),
    };
    track(worker);
    if (!target)
        return;
    raising = show;
    pace(1);
    until = 0;
});
function buildFrame(now) {
    if (!raising)
        return;
    if (raising.finished) {
        if (now >= raising.finished)
            back();
        return;
    }
    const state = buildState(s, raising);
    if (state === "lost") {
        back();
        note("Builder reassigned or waiting for access");
        return;
    }
    if (state === "finished") {
        raising.finished = now + 2300;
        return;
    }
    if (state === "site" && !raising.atSite && target) {
        const h = s.sites.find((h) => h.id === raising.site);
        const p = people[s.workers.findIndex((w) => w.id === raising.worker)];
        Object.assign(target, siteView(h, p, cam.yaw, innerWidth, innerHeight));
        raising.atSite = true;
    }
}
const passageMap = new PassageMap($("passageMap"));
let queuedDelivery;
let showing;
function pace(value) {
    speed = value;
    $("speed").textContent = value + "×";
}
function stopShow() {
    if (raising?.pace)
        pace(raising.pace);
    raising = undefined;
    queuedDelivery = undefined;
    if (showing?.previousSpeed)
        pace(showing.previousSpeed);
    showing = undefined;
}
$("watch").onclick = () => {
    if (queuedDelivery !== undefined) {
        stopShow();
        return;
    }
    queuedDelivery = selected;
    until = 0;
};
function deliveryFrame(now) {
    if (showing) {
        const { trip, finished } = showing;
        if (finished) {
            if (now >= finished)
                back();
            return;
        }
        const result = trip instanceof Harvest ? trip.outcome(s) : outcome(s, trip);
        if (result === "lost") {
            back();
            note("Delivery interrupted");
            return;
        }
        if (result === "paid" || result === "delivered") {
            showing.finished = now + 2100;
            until = 0;
        }
        return;
    }
    if (queuedDelivery === undefined)
        return;
    if (roster.open ||
        charterBook.dialog.open ||
        staffBook.open ||
        grainBook.open ||
        wallBook.open ||
        accessBook.open ||
        !s.sites.some((h) => (localStall(h) && (!queuedDelivery || h.id === queuedDelivery)) ||
            (h.kind === "farm" && h.id === queuedDelivery))) {
        stopShow();
        return;
    }
    const farm = s.sites.find((h) => h.kind === "farm" && h.id === queuedDelivery);
    const trip = farm ? harvest(s, farm) : delivery(s, queuedDelivery);
    if (!trip)
        return;
    const view = { ...cam }, previousSpeed = speed, origin = queuedDelivery;
    track(trip.worker);
    if (!target)
        return;
    showing = { trip, view, previousSpeed, origin };
    pace(1);
}
let lastBank = banks[0];
function planVillageStreet(b, link) {
    clear();
    street = [];
    visitBank(b, true);
    if (link) {
        for (const a of banks)
            addStreetPin({ x: a.x, z: -44 });
        cam.x = 9;
        cam.z = -46;
        cam.dist = Math.max(cam.dist, (innerHeight * 23) / innerWidth);
        note("Faster village travel · Review before paving");
    }
    else {
        for (const p of villagePlots(s, b))
            if (s.sites.some((h) => !edge(h) && same(h, p)))
                addStreetPin(p);
    }
}
const crossings = new CrossingView({
    show: showCrossing,
    supplies: () => showSupplies(),
    harvest: () => $("harvestPlan").click(),
    follow: (id) => track(id),
    map: () => {
        clear();
        overview();
        frameTown = true;
    },
    street: planVillageStreet,
    prospect: planUpland,
    close: () => {
        const b = crossings.bank;
        clear();
        if (b && openBank(s, b))
            visitBank(b);
        else
            overview();
    },
    order: (c) => {
        if (!bus.pending)
            bus.send(c);
    },
    plan: (b) => {
        const lots = proposedHamlet(s, b);
        if (!lots.length)
            return;
        clear();
        visitBank(b, true);
        mode = "home";
        vertical = false;
        facing = 0;
        layout = new Layout();
        layout.extend({ lots, enclosed: false });
        note("Hamlet preview · Edit plots or build");
    },
    visit: (h) => inspectSite(h),
    build: (kind) => {
        reset();
        $(kind).click();
        if (kind === "quarry")
            $("resource").click();
    },
    resume: () => $("holdTime").click(),
});
// Use the normal movable ghost and its one confirmation. Looking at a
// discovery never sends a building order or displaces an existing lot.
function planUpland(b) {
    if (!expanded(s, b))
        return;
    const p = upland(b), used = s.sites.find((h) => same(h, p));
    if (used)
        return inspectSite(used);
    clear();
    lastBank = b;
    frameTown = false;
    mode = p.kind;
    bellGate = false;
    vertical = false;
    length = 1;
    hover = undefined;
    lot = { x: p.x, z: p.z };
    target = undefined;
    Object.assign(cam, {
        x: p.x,
        z: p.z - 1.85,
        pitch: 0.69,
        yaw: b === banks[0] ? -0.38 : 0.36,
        dist: Math.max(innerHeight < 490 ? 30 : 19, (13 * innerHeight) / innerWidth),
    });
}
function visitBank(b, planning = false) {
    lastBank = b;
    target = undefined;
    frameTown = false;
    Object.assign(cam, {
        x: b.center,
        z: expanded(s, b) ? -57 : -51,
        pitch: planning ? 1.26 : 0.83,
        yaw: planning ? 0 : -0.13,
        dist: Math.min(100, Math.max(expanded(s, b) ? (planning ? 42 : 38) : planning ? 31 : 25, (23 * innerHeight) / innerWidth, innerHeight < 490 ? (innerHeight < 355 ? 46 : 37) : 0)),
    });
}
function localBank() {
    return cam.z <= -39
        ? banks.find((b) => Math.abs(cam.x - b.center) <= 10 && openBank(s, b))
        : undefined;
}
function showCrossing(b, page) {
    if (s.siege)
        return;
    clear();
    frameTown = false;
    lastBank = b;
    crossings.open(s, b, page);
    target = undefined;
    if (crossings.page === "village")
        return visitBank(b);
    if (crossings.page === "lodge")
        return visitBank(b, true);
    if (crossings.page === "road") {
        Object.assign(cam, {
            x: 9,
            z: -47,
            pitch: 0.83,
            yaw: 0,
            dist: Math.max(35, (innerHeight * 36) / innerWidth),
        });
        return;
    }
    if (crossings.page === "land") {
        Object.assign(cam, {
            x: b.center,
            z: -61,
            pitch: 0.93,
            yaw: b === banks[0] ? 0.14 : -0.14,
            dist: Math.max(innerHeight <= 500 ? 42 : 32, (innerHeight * 25) / innerWidth),
        });
        return;
    }
    const span = s.crossings?.find((c) => c.x === b.x);
    const surveying = !span;
    Object.assign(cam, {
        x: b.x - 1,
        z: surveying ? -25 : -30,
        pitch: surveying ? 1.08 : 0.66,
        yaw: surveying ? (b === banks[0] ? -0.18 : 0.23) : -0.45,
        dist: surveying
            ? Math.min(116, Math.max(79, innerHeight < 500 ? (innerHeight < 355 ? 108 : 92) : 0, (innerHeight * 35) / innerWidth))
            : Math.max(53, (innerHeight * 32) / innerWidth, innerHeight < 500 ? 68 : 0),
    });
}
function activeCrossing() {
    const road = s.riverRoad;
    if (road && road.work < roadWork)
        return banks.find((b) => b.x !== road.from);
    const clearing = s.clearings?.find((c) => c.work < clearingWork);
    if (clearing)
        return banks.find((b) => b.center === clearing.center);
    const span = s.crossings?.find((c) => c.work < spanLength);
    return span && banks.find((b) => b.x === span.x);
}
$("crossRiver").onclick = () => showCrossing(activeCrossing() ?? localBank() ?? lastBank);
$("winterInvite").onclick = $("crossFrost").onclick = () => {
    if (!bus.pending && !frostEntry(s))
        winter.brief(s);
};
function updateCrossings() {
    const b = crossings.bank, page = crossings.page;
    if (b &&
        ((page === "lodge" && lodgeAt(s, b)) ||
            (page === "road" && openBank(s, b)) ||
            (page === "land" && expanded(s, b)) ||
            (page === "bridge" && hasBridge(s, b)))) {
        const start = { ...cam };
        crossings.page = "village";
        visitBank(b);
        target = { ...cam };
        Object.assign(cam, start);
    }
    crossings.update(s, watchGame.planning, !!bus.pending);
    if (b) {
        $("crossFrost").hidden = crossings.page !== "village" || !!frostEntry(s);
        $("crossFrost").disabled = !!bus.pending;
    }
}
reset();
let frameTown = false;
window.addEventListener("resize", () => {
    if (s.frost &&
        cam.pitch > 1.2 &&
        !localBank() &&
        !mode &&
        !selected &&
        !follow &&
        !target &&
        !crossings.bank &&
        !street &&
        !layout &&
        !trace)
        frameTown = true;
});
function overview() {
    const northern = (mode || street || layout || trace) && localBank();
    if (northern) {
        visitBank(northern, true);
        return;
    }
    frameTown = !layout && !street && !trace && !mode && s.sites.length >= 10;
    stopShow();
    returnGate = undefined;
    traffic = false;
    priorView = undefined;
    screened = undefined;
    trip = undefined;
    follow = 0;
    bridgeView = false;
    cargoTick = undefined;
    tracking = false;
    target = undefined;
    Object.assign(cam, {
        yaw: 0,
        x: 0,
        z: innerWidth < innerHeight && innerHeight < 760 ? 5 : 7,
        pitch: 1.37,
        dist: innerWidth < innerHeight
            ? innerHeight < 640
                ? 52
                : 44
            : innerHeight < 480
                ? 60
                : 49,
    });
    if (trace || layout || street) {
        if (layout || street)
            cam.pitch = 1.44;
        // Fit the complete grid between the command bars. Leave room for a
        // two-line hint and perspective expansion of the near row.
        const top = Math.max(...["header", "nav"].map((tag) => document.querySelector(tag).getBoundingClientRect().bottom)) + (layout ? 7 : 16);
        const bottom = layout
            ? innerHeight <= 500
                ? 161
                : innerWidth <= 420
                    ? 192
                    : 216
            : innerHeight < 500
                ? 100
                : innerWidth <= 800
                    ? 140
                    : 158;
        const focal = innerHeight * 1.05;
        cam.dist = Math.min(124, Math.max(46, (42 * focal) / (innerWidth - 32) + 3, (30 * focal) / Math.max(100, innerHeight - top - bottom) + 3));
        cam.z =
            6.35 +
                ((bottom - top) * cam.dist) / (2 * focal) +
                (layout ? 29 : 46) / cam.dist;
    }
}
// From the map, the same button leads back to the valley.
$("map").onclick = () => {
    if (crossings.bank) {
        clear();
        overview();
        return;
    }
    if (cam.pitch > 1.2 && !localBank() && !mode && !layout && !street)
        reset();
    else {
        overview();
        if (!mode && !street && !selected && !s.siege) {
            frameTown = true;
            const count = s.sites.filter((a) => !edge(a) && !outpost(a)).length;
            const total = 35 +
                banks.reduce((n, b) => n + (openBank(s, b) ? plotCount(s, b) : 0), 0);
            note(`Vale · ${total - count} of ${total} plots free`);
        }
    }
};
let message = "", until = 0, pausedNotice = false;
const crowns = (n) => n + (n === 1 ? " crown" : " crowns");
function note(m, whilePaused = false) {
    message = m;
    pausedNotice = whilePaused;
    until = performance.now() + 2300;
}
$("reset").onclick = reset;
$("vista").onclick = () => {
    if (s.frost && !(bridgeView && s.freight.length) && cargoTick === undefined)
        return winter.trade();
    showTradeBridge();
};
function showTradeBridge() {
    if (street || mode)
        return note("Finish or cancel this plan before changing views");
    const load = bridgeView ? s.freight.at(-1) : undefined;
    clear();
    if (load) {
        cargoTick = load.tick;
        const { driver } = freightPose(s.tick - load.tick);
        target = {
            x: driver.x,
            z: driver.z,
            dist: innerWidth < innerHeight ? 10 : 8.4,
            pitch: 0.31,
            yaw: 0.23,
        };
        until = 0;
        return;
    }
    bridgeView = true;
    if (s.frost) {
        until = 0;
        sailing = target = { ...wharf, dist: 17.6, pitch: 0.39, yaw: -0.56 };
        return;
    }
    target = { x: -16, z: -29, dist: 32, pitch: 0.34, yaw: 0.46 };
    note(bridgeOpen(s)
        ? s.freight.length
            ? "Choose Cargo to follow the latest export"
            : s.frost
                ? "Toll bridge · Trade opens the rye market"
                : "Toll bridge · Trade only"
        : "Toll bridge · no route from the mill");
}
let bellGate = false;
let crop = 0;
let paint = 0, facing = 0, vertical = false, length = 1, selected = 0, speed = 1, remove = 0;
const kinds = [
    "home",
    "farm",
    "wood",
    "quarry",
    "market",
    "hall",
    "wall",
    "gate",
];
let plazaBrush = false, wide = false;
$("wide").onclick = () => {
    until = 0;
    wide = !wide;
    streetQuote = undefined;
};
$("plaza").onclick = () => {
    until = 0;
    plazaBrush = !plazaBrush;
};
function addStreetPin(pin) {
    if (!street)
        return;
    until = 0;
    const pins = [...street, pin];
    const q = streetPlan(s, pins, wide);
    if (q.error)
        return note(q.error);
    plazaBrush = false;
    street = pins;
    streetQuote = q;
}
$("loop").onclick = () => {
    addStreetPin({ ...mill, loop: true });
    if (!street?.at(-1)?.loop || !streetQuote)
        return;
    const top = Math.max(...["header", "nav"].map((name) => document.querySelector(name).getBoundingClientRect().bottom));
    const bottom = $("controls").getBoundingClientRect().top;
    target = undefined;
    Object.assign(cam, townView(s, innerWidth, innerHeight, top, bottom, [mill, ...streetQuote.cells, ...streetQuote.shared], true));
};
let street;
let streetQuote;
$("streets").onclick = () => {
    const start = s.sites.find((h) => h.id === selected);
    clear();
    street = [];
    if (start && start.kind !== "mill")
        addStreetPin({ x: start.x, z: start.z });
    overview();
};
let trace;
let layout;
let editGates = false;
let plotView;
function gateBrush(on) {
    if (on === editGates)
        return;
    editGates = on;
    palette.classList.toggle("editingGates", on);
    if (!on) {
        if (plotView)
            Object.assign(cam, plotView);
        plotView = undefined;
        return;
    }
    plotView = { ...cam };
    const lots = layout.draft.lots;
    const bounds = (axis) => {
        const v = lots.map((p) => p[axis]);
        const low = Math.min(...v), high = Math.max(...v);
        return { center: (low + high) / 2, span: high - low + 11 };
    };
    const across = bounds("x"), down = bounds("z");
    const focal = innerHeight * 1.05;
    const top = Math.max(...["header", "nav"].map((tag) => document.querySelector(tag).getBoundingClientRect().bottom));
    const bottom = $("controls").getBoundingClientRect().top;
    const dist = Math.min(124, Math.max(15, (across.span * focal) / (innerWidth - 20), (down.span * focal) / Math.max(88, bottom - top - 6)) + 2);
    target = undefined;
    Object.assign(cam, {
        x: across.center,
        z: down.center + ((innerHeight - bottom - top) * dist) / (2 * focal) + 0.5,
        dist,
        pitch: 1.44,
        yaw: 0,
    });
}
let lesson;
$("tour").onclick = () => {
    if (bus.pending)
        return;
    const h = starter(s);
    if (!h && s.next !== 3)
        return;
    clear();
    lesson = new Lesson();
    if (h) {
        selected = h.id;
        lesson.placed = true;
    }
    else
        mode = "gate";
    target = {
        x: -6,
        z: 2.5,
        pitch: 0.78,
        yaw: 0.09,
        dist: Math.max(21, (23 * innerHeight) / innerWidth, innerHeight < 480 ? 29 : 0),
    };
};
let annex;
function startAnnex(a) {
    clear();
    mode = "market";
    vertical = false;
    const first = a.draft.lots[0];
    facing = first.facing ?? 0;
    paint = first.paint ?? 0;
    layout = new Layout();
    layout.extend(a.draft);
    annex = a;
    foundingView = { ...cam };
    overview();
}
let founding;
let foundingView;
$("found").onclick = () => {
    if ((s.next !== 3 && !starter(s)?.open) || bus.pending)
        return;
    clear();
    mode = "market";
    facing = 1;
    paint = 2;
    vertical = false;
    layout = new Layout();
    layout.marketQuarter(!!starter(s));
    founding = layout.draft;
    foundingView = { ...cam };
    overview();
};
let planLanes;
let layoutKey = "", report;
let filling = false, corner;
function endFill() {
    filling = false;
    corner = undefined;
}
$("fill").onclick = () => {
    until = 0;
    filling = !filling;
    corner = undefined;
};
let touched = false;
const palette = document.querySelector("footer");
$("layout").onclick = () => {
    if (!mode || mode === "wall" || mode === "gate" || mode === "mill")
        return;
    layout = new Layout();
    if (touched && !outpost(snap(lot, mode, vertical)))
        layout.tap(s, lot, mode, mode === "farm" ? crop : paint, facing, vertical);
    until = 0;
    overview();
};
$("boundary").onclick = () => {
    until = 0;
    gateBrush(false);
    layout?.surround();
};
let impact = { lots: 0, bridge: false };
let forecastKey = "";
let bedWarning = "";
$("trace").onclick = () => {
    until = 0;
    if (trace) {
        trace = undefined;
        length = 1;
        return;
    }
    trace = new Trace();
    overview();
};
$("gates").onclick = () => {
    if (trace) {
        until = 0;
        trace.gates = !trace.gates;
    }
};
$("undo").onclick = () => {
    until = 0;
    street?.pop();
    streetQuote = undefined;
    trace?.undo();
    if (corner) {
        corner = undefined;
        return;
    }
    layout?.undo();
    if (!layout?.draft.enclosed)
        gateBrush(false);
};
let district;
function ring() {
    if (!district?.a)
        return;
    return enclosure(s, district.a, district.b ?? district.a, district.entrance);
}
$("enclose").onclick = () => {
    if (district) {
        district = undefined;
        length = 1;
        return;
    }
    const north = localBank();
    const lots = s.sites.filter((h) => !edge(h) && !outpost(h) && bankAt(h) === north);
    if (!lots.length) {
        district = {};
        overview();
        return;
    }
    const xs = lots.map((h) => h.x), zs = lots.map((h) => h.z);
    district = {
        a: { x: Math.min(...xs), z: Math.min(...zs) },
        b: { x: Math.max(...xs), z: Math.max(...zs) },
    };
    overview();
    // Frame a proposed district even when the phone is narrower than the town.
    if (innerWidth < innerHeight || innerHeight < 480) {
        const { a, b } = district;
        if (!a || !b)
            return;
        cam.x = (a.x + b.x) / 2;
        cam.z = (a.z + b.z) / 2;
        const span = ((b.x - a.x + 8) * 1.05 * innerHeight) / (innerWidth - 28);
        const depth = ((b.z - a.z + 9) * 1.05 * innerHeight) /
            Math.max(105, innerHeight - (innerHeight < 480 ? 190 : 274));
        cam.dist = Math.min(124, Math.max(cam.dist, span + 3, depth));
    }
};
$("redraw").onclick = () => {
    district = {};
};
const plans = () => lesson && !lesson.placed
    ? approachPlans
    : layout
        ? layout.plans(s)
        : trace
            ? commission(trace.draft)
            : district
                ? (ring()?.plans ?? [])
                : mode === "home" || mode === "market"
                    ? [{ ...snap(spot(), mode), paint, facing }]
                    : mode === "farm" && crop
                        ? [{ ...snap(spot(), mode), crop }]
                        : mode === "gate" && bellGate
                            ? [{ ...snap(spot(), mode, vertical), belfry: true }]
                            : mode
                                ? line(snap(spot(), mode, vertical), mode === "wall" ? length : 1)
                                : [];
$("inspect").onclick = () => {
    const h = s.sites.find((h) => h.id === selected);
    if (!h || (!edge(h) && h.kind !== "mill"))
        return;
    until = 0;
    if (priorView) {
        target = priorView;
        traffic = false;
        priorView = undefined;
        return;
    }
    priorView = { ...cam };
    watchSection();
};
$("traffic").onclick = () => {
    traffic = !traffic;
    until = 0;
    watchSection();
};
let bannerMarket = 0;
function faceStandard(flag) {
    bannerMarket = flag.market.id;
    selected = flag.gate.id;
    traffic = false;
    until = 0;
    target = gateView(flag, cam.yaw);
}
function watchSection() {
    const h = s.sites.find((h) => h.id === selected);
    if (!h || !priorView)
        return;
    if (h.kind === "mill") {
        const yaw = -0.112;
        target = {
            x: mill.x,
            z: mill.z + 0.98,
            yaw: cam.yaw + Math.atan2(Math.sin(yaw - cam.yaw), Math.cos(yaw - cam.yaw)),
            pitch: 0.59,
            dist: 10,
        };
        return;
    }
    if (!traffic && h.kind === "gate") {
        const flags = heraldry.read(s).filter((f) => f.gate === h);
        const flag = flags.find((f) => f.market.id === bannerMarket) ??
            flags.sort((a, b) => Math.cos(cam.yaw + b.angle) - Math.cos(cam.yaw + a.angle))[0];
        if (flag)
            return faceStandard(flag);
    }
    const shared = adjoining(s, h), both = traffic && shared;
    const yaw = both
        ? -0.04
        : (h.vertical ? -Math.PI / 2 : 0) +
            (traffic ? -0.04 : shared ? 0.12 : -0.17);
    target = {
        x: h.x,
        z: h.z,
        pitch: both ? 1.07 : traffic ? 1.14 : shared ? 0.52 : 0.34,
        yaw: cam.yaw + Math.atan2(Math.sin(yaw - cam.yaw), Math.cos(yaw - cam.yaw)),
        dist: Math.max(14.4, (8.6 * innerHeight) / innerWidth),
    };
}
let rearView = false;
$("laneView").onclick = () => {
    const h = s.sites.find((h) => h.id === selected);
    if (!h || h.kind !== "home" || !complete(h))
        return;
    cottageView(h, !rearView);
};
function cottageView(h, back) {
    rearView = back;
    const a = (-(h.facing ?? Number(h.vertical)) * Math.PI) / 2;
    const yaw = a + (rearView ? Math.PI + 0.28 : -0.22);
    const d = rearView ? -1.25 : 1.47;
    const available = innerHeight - $("controls").getBoundingClientRect().height - 80;
    target = {
        x: h.x + d * Math.sin(a),
        z: h.z + d * Math.cos(a),
        yaw: cam.yaw + Math.atan2(Math.sin(yaw - cam.yaw), Math.cos(yaw - cam.yaw)),
        pitch: rearView ? 0.31 : 0.44,
        dist: Math.max(rearView ? 6.4 : 8.1, (4.95 * innerHeight) / innerWidth, (3.3 * innerHeight) / Math.max(97, available)),
    };
    until = 0;
}
function clear() {
    crossings.bank = undefined;
    if (sailing && target === sailing)
        target = undefined;
    sailing = undefined;
    if (pursuing && pursuing === target)
        target = undefined;
    pursuing = undefined;
    bannerMarket = 0;
    watching = undefined;
    rearView = false;
    lesson = undefined;
    stopShow();
    if (follow || priorView || cargoTick !== undefined || bridgeView)
        target = undefined;
    returnGate = undefined;
    traffic = false;
    priorView = undefined;
    screened = undefined;
    trip = undefined;
    follow = 0;
    bridgeView = false;
    cargoTick = undefined;
    tracking = false;
    district = undefined;
    touched = false;
    plazaBrush = false;
    wide = false;
    street = undefined;
    streetQuote = undefined;
    endFill();
    foundingView = undefined;
    founding = undefined;
    annex = undefined;
    editGates = false;
    palette.classList.remove("editingGates");
    plotView = undefined;
    layout = undefined;
    layoutKey = "";
    report = undefined;
    planLanes = undefined;
    trace = undefined;
    forecastKey = "";
    mode = undefined;
    selected = 0;
    remove = 0;
    until = 0;
}
for (const kind of kinds)
    $(kind).onclick = () => {
        if (layout) {
            endFill();
            gateBrush(kind === "gate" && layout.draft.enclosed && !editGates);
            if (kind !== "wall" && kind !== "gate")
                mode = kind;
            until = 0;
            return;
        }
        clear();
        mode = kind;
        bellGate = false;
        facing = 0;
        paint = nextSeed(s.seed) >>> 30;
        vertical = false;
        const bank = localBank();
        if (bank) {
            visitBank(bank, true);
            hover = undefined;
            length = 1;
            const special = upland(bank);
            if (expanded(s, bank) &&
                special.kind === kind &&
                !s.sites.some((h) => same(h, special))) {
                planUpland(bank);
                return;
            }
            lot = villagePlots(s, bank)[0];
            for (const p of villagePlots(s, bank)) {
                lot = kind === "wall" || kind === "gate" ? { x: p.x, z: p.z + 3 } : p;
                if (!plans().some((p) => reason(s, p)))
                    break;
            }
            return;
        }
        // Lean over the meadow without losing sight of the village.
        if (cam.pitch < 0.71 || cam.dist < 26)
            target = {
                x: 0,
                z: innerWidth < innerHeight ? 5 : 7,
                yaw: Math.atan2(Math.sin(cam.yaw), Math.cos(cam.yaw)),
                pitch: 0.95,
                dist: innerWidth < innerHeight ? 50 : innerHeight < 480 ? 42 : 46,
            };
        length = 1;
        lot = { x: 0, z: 0 };
        if (plans().some((p) => reason(s, p)))
            for (let z of [6, 0, 12, -6, 18])
                for (let x of [0, -6, 6, -12, 12, -18, 18]) {
                    lot = { x, z };
                    if (!plans().some((p) => reason(s, p)))
                        return;
                }
    };
// With a mouse the plan follows the pointer and a click builds it. With a
// finger the first tap moves it and a second tap, or the button, builds it.
let hover, finger = matchMedia("(pointer: coarse)").matches;
const placing = () => !!mode && !layout && !trace && !district && !street && !lesson;
const spot = () => (hover && placing() ? pick(hover.x, hover.y) : lot);
$("resource").onclick = () => {
    if (!placing() || (mode !== "wood" && mode !== "quarry"))
        return;
    const site = hinterland[mode];
    const returning = same(snap(lot, mode), site);
    hover = undefined;
    touched = false;
    until = 0;
    if (returning) {
        $(mode).click();
        overview();
        return;
    }
    const existing = s.sites.find((h) => same(h, site));
    if (existing) {
        inspectSite(existing);
        return;
    }
    foundingView ??= { ...cam };
    lot = { x: site.x, z: site.z };
    const yaw = mode === "wood" ? 1.04 : -0.23;
    target = {
        x: site.x,
        z: site.z,
        yaw: cam.yaw + Math.atan2(Math.sin(yaw - cam.yaw), Math.cos(yaw - cam.yaw)),
        pitch: 0.64,
        dist: Math.max(innerHeight < 500 ? 22 : 16, (11.5 * innerHeight) / innerWidth),
    };
};
const landmarks = [
    { el: $("grovePin"), site: hinterland.wood, material: "timber" },
    { el: $("ridgePin"), site: hinterland.quarry, material: "stone" },
];
for (const { el, site } of landmarks)
    el.onclick = () => {
        // Open a preview only. No simulation command until the player builds.
        $(site.kind).click();
        lot = { x: 0, z: 0 };
        $("resource").click();
    };
const winterMap = new WinterMap(showTradeBridge);
const northPins = banks.map((bank, index) => {
    const el = $(index ? "eastPin" : "alderPin");
    el.onclick = () => showCrossing(bank);
    return { el, bank };
});
function showLandmarks(visible) {
    const panel = $("landmarks");
    if (panel.hidden === visible)
        panel.hidden = !visible;
    if (!visible)
        return;
    const project = groundProjector();
    const top = Math.max(...Array.from(upperPanels, (el) => el.getBoundingClientRect().bottom)) + 5;
    const base = $("controls").getBoundingClientRect().top - 5;
    // Put each label on the outer edge of its village so the road
    // between the bridges and the jobs on both shores stay visible.
    const villageLabels = [];
    panel.classList.toggle("winter", !!s.frost);
    winterMap.update(s, project);
    for (const { el, bank } of northPins) {
        const span = s.crossings?.find((c) => c.x === bank.x);
        const reached = openBank(s, bank);
        el.hidden = !span && !reached;
        if (!span && !reached)
            continue;
        const west = bank === banks[0];
        const free = plotCount(s, bank) -
            s.sites.filter((h) => !edge(h) && bankAt(h) === bank).length;
        const label = span && span.work < spanLength
            ? "Bridge " + Math.floor((span.work * 100) / spanLength) + "%"
            : s.frost
                ? winterMap.label(bank)
                : (villageDoor(s, west ? 1 : 2)
                    ? west
                        ? "+3 grain"
                        : "+3 per sale"
                    : "Settle here") +
                    " · " +
                    (free === 0 ? "Full" : free + " free");
        const desc = el.querySelector("small");
        if (desc.textContent !== label)
            desc.textContent = label;
        const p = project(bank.center + (west ? -6 : 6), -48);
        const w = el.offsetWidth;
        const lateral = p.y - el.offsetHeight - 24 < top && innerWidth >= 530;
        el.classList.toggle("lateral", lateral);
        const padding = lateral ? -18 : 14;
        const left = Math.max(6, Math.min(innerWidth - w - 6, p.x - (west ? w - padding : padding)));
        const y = Math.max(top, p.y - (lateral ? el.offsetHeight / 2 : el.offsetHeight + 24));
        el.style.visibility =
            p.scale > 0 &&
                p.x >= 0 &&
                p.x <= innerWidth &&
                p.y >= top &&
                y + el.offsetHeight <= base
                ? ""
                : "hidden";
        el.style.transform = `translate(${Math.round(left)}px,${Math.round(y)}px)`;
        el.style.setProperty("--tip", Math.round(p.x - left) + "px");
        if (!el.style.visibility)
            villageLabels.push({
                left,
                right: left + w,
                bottom: y + el.offsetHeight,
            });
    }
    winterMap.trade(project, top, base, villageLabels);
    for (const { el, site, material } of landmarks) {
        const h = s.sites.find((a) => same(a, site));
        const desc = el.querySelector("small");
        const label = !h
            ? material + " · +2 with guild"
            : !complete(h)
                ? "Under construction"
                : reachable(s, h)
                    ? "Visit " + labels[site.kind].toLowerCase()
                    : "Route blocked";
        if (desc.textContent !== label)
            desc.textContent = label;
        const p = project(site.x, site.z);
        const w = el.offsetWidth, height = el.offsetHeight;
        let left = Math.min(innerWidth - w - 6, Math.max(6, p.x - (site.kind === "wood" ? w - 15 : 15)));
        // If a village label needs the space above a worksite, move
        // the worksite label below its pin. Keep the tip on the site.
        const floor = villageLabels.reduce((y, r) => left + w + 5 > r.left && left < r.right + 5
            ? Math.max(y, r.bottom + 5)
            : y, top);
        const below = p.y - height - 9 < floor;
        const lateral = below && p.y + 9 + height > base && innerWidth >= 530;
        if (lateral)
            left = Math.max(6, Math.min(innerWidth - w - 6, p.x + (site.kind === "wood" ? -w - 18 : 18)));
        const y = lateral
            ? Math.max(floor, Math.min(base - height, p.y - height / 2))
            : below
                ? Math.max(floor, p.y + 9)
                : p.y - height - 9;
        el.style.visibility =
            p.scale > 0 &&
                p.x >= 8 &&
                p.x <= innerWidth - 8 &&
                y >= top &&
                y + height <= base
                ? ""
                : "hidden";
        el.classList.toggle("below", below && !lateral);
        el.classList.toggle("lateral", lateral);
        el.style.setProperty("--tip", Math.round(p.x - left) + "px");
        el.style.transform = `translate(${Math.round(left)}px,${Math.round(y)}px)`;
    }
}
$("resettle").onclick = () => {
    const house = s.sites.find((a) => a.id === selected);
    const w = house && newResident(s, house);
    if (!house || !w || bus.pending)
        return;
    bus.send({ type: "resettle", tick: s.tick, worker: w.id, id: house.id });
    note(w.name + " now lives in cottage #" + house.id);
};
let described;
for (const kind of kinds) {
    $(kind).title = labels[kind] + " · " + about[kind];
    $(kind).onpointerenter = $(kind).onfocus = () => {
        if (!lastExit)
            described = kind;
    };
    $(kind).onpointerleave = $(kind).onblur = () => (described = undefined);
}
$("design").onclick = () => {
    if (mode === "farm") {
        crop = (crop + 1) % grains.length;
        $("farm").querySelector("img").src = crops[crop];
        return;
    }
    if (mode === "gate") {
        bellGate = !bellGate;
        return;
    }
    paint = (paint + 1) % designs.length;
};
function rotate() {
    if (trace ||
        district ||
        filling ||
        editGates ||
        (mode && !layout && outpost(snap(spot(), mode, vertical))))
        return;
    if (mode === "home" || mode === "market")
        facing = (facing + 1) % 4;
    else if (mode === "gate" ||
        mode === "wall" ||
        mode === "wood" ||
        mode === "quarry")
        vertical = !vertical;
}
$("rotate").onclick = rotate;
$("more").onclick = () => (length = Math.min(7, length + 1));
$("less").onclick = () => (length = Math.max(1, length - 1));
// Closing a plan replaces the whole palette. A second press at the
// same point can otherwise land on a brand new building command.
let lastExit;
function releasePalette() {
    lastExit = undefined;
    palette.removeAttribute("data-returned");
}
function samePress(e) {
    return (!!lastExit &&
        Math.hypot(e.clientX - lastExit.x, e.clientY - lastExit.y) <= 12);
}
window.addEventListener("pointermove", (e) => {
    if (lastExit && !samePress(e))
        releasePalette();
});
palette.addEventListener("click", (e) => {
    if (e.detail &&
        lastExit &&
        performance.now() < lastExit.until &&
        samePress(e) &&
        e.target.closest(".lot")) {
        lastExit.until = performance.now() + 700;
        e.stopImmediatePropagation();
        return;
    }
    releasePalette();
}, true);
function back() {
    if (crossings.bank) {
        $("crossClose").click();
        return;
    }
    if (raising) {
        const old = raising;
        clear();
        target = old.view;
        selected = s.sites.some((a) => a.id === old.selected) ? old.selected : 0;
        return;
    }
    if (cargoTick !== undefined) {
        $("vista").click();
        return;
    }
    if (showing) {
        const { view, origin } = showing;
        clear();
        target = view;
        selected = origin;
        return;
    }
    const entry = returnGate;
    const cancelled = !lesson && (mode || street);
    if (foundingView) {
        if (foundingView.pitch > 1.2) {
            Object.assign(cam, foundingView);
            target = undefined;
        }
        else
            target = foundingView;
    }
    clear();
    if (cancelled) {
        hover = undefined;
        described = undefined;
        note("Plan cancelled · Choose a building");
    }
    if (!entry || !s.sites.some((h) => h.id === entry.id && edge(h)))
        return;
    selected = entry.id;
    priorView = entry.prior;
    traffic = true;
    if (entry.auto)
        watchSection();
    else
        Object.assign(cam, entry.view);
}
$("cancel").onclick = (e) => {
    if (e.detail && !lesson && (mode || street)) {
        lastExit = { x: e.clientX, y: e.clientY, until: performance.now() + 700 };
        palette.toggleAttribute("data-returned", true);
    }
    back();
};
$("ride").onclick = () => {
    const w = journeys.worker;
    if (!w || !traffic || !priorView || !selected)
        return;
    const entry = {
        id: selected,
        prior: priorView,
        view: { ...cam },
        auto: !!target,
    };
    const approach = crossingView(s, w.id, cam.yaw);
    track(w.id);
    if (target && approach)
        Object.assign(target, approach);
    returnGate = entry;
};
$("speed").onclick = () => {
    if (slowChoice && lesson) {
        lesson.resumeSpeed = true;
        return;
    }
    if (slowChoice && trip) {
        trip.resumeSpeed = true;
        return;
    }
    if (raising)
        raising.pace = undefined;
    if (showing)
        showing.previousSpeed = undefined;
    pace(speed === 1 ? 3 : speed === 3 ? 6 : 1);
};
$("place").onclick = () => build();
function build(another = false) {
    if (street) {
        if (!streetQuote ||
            bus.pending ||
            streetQuote.error ||
            !streetQuote.cost ||
            streetQuote.cost > s.coins)
            return;
        const { revision, next } = streetQuote;
        if (s.revision !== revision || s.next !== next)
            return note("Town changed · review your street");
        bus.send({
            type: "street",
            pins: street,
            wide,
            revision,
            next,
            tick: s.tick,
        });
        clear();
        return;
    }
    const list = plans();
    if (filling || (district && !district.b))
        return;
    // LocalTransport snapshots the plans now. Later pointer, tool and
    // rotation changes must not discard or redirect a burst of orders.
    if (!list.length ||
        list.some((p) => reason(s, p)) ||
        (bus.pending && !placing()))
        return;
    hover = undefined;
    const tour = founding && layout?.draft.lots === founding.lots && layout.draft.enclosed;
    const link = layout?.link(s), expansion = annex;
    if (link && linkError(s, link.id))
        return note(linkError(s, link.id));
    bus.send({
        type: "build",
        plans: list,
        tick: s.tick,
        ...(link ? { link: link.id } : {}),
    });
    if (lesson) {
        lesson.placed = true;
        mode = undefined;
        selected = s.next;
        return;
    }
    if (another && placing())
        return note("Started · Click the next spot");
    clear();
    if (expansion) {
        const p = link ?? list[0];
        target = {
            x: p.x,
            z: p.z,
            pitch: 0.88,
            yaw: -0.21,
            dist: Math.max(35, (20 * innerHeight) / innerWidth),
        };
        note(expansion.name +
            " ward · " +
            (link ? "Fitting gate #" + link.id : "Construction started"));
    }
    if (tour) {
        target = {
            x: -6,
            z: 13,
            pitch: 0.91,
            yaw: 0.13,
            dist: Math.min(124, Math.max(38, (25 * innerHeight) / innerWidth, (22 * innerHeight) / Math.max(95, innerHeight - 230))),
        };
        note("Market quarter · construction started");
    }
}
for (const type of [
    "square",
    "reserveGrain",
    "tradeRoute",
    "cart",
    "bakehouse",
    "fitGate",
    "masonry",
    "pave",
    "repair",
    "brace",
    "weather",
    "toggle",
    "remove",
    "cross",
])
    $(type).onclick = () => {
        if (bus.pending || !selected)
            return;
        if (type === "remove" && remove !== selected) {
            remove = selected;
            return;
        }
        const gate = type === "toggle" ? s.sites.find((h) => h.id === selected) : undefined;
        bus.send({
            type: gate?.closing ? "keepOpen" : gate?.open ? "closeWhenClear" : type,
            id: selected,
            tick: s.tick,
        });
        if (gate && !gate.open && lesson?.around)
            target = {
                x: -6,
                z: 2.2,
                pitch: 0.235,
                yaw: -0.04,
                dist: Math.max(8.8, (4.6 * innerHeight) / innerWidth),
            };
        if (type === "weather")
            $("weather").disabled = true;
        if (type === "remove")
            clear();
    };
function tap(x, y, another = false) {
    if (lesson || watchGame.replaying || crossings.bank)
        return;
    until = 0;
    if (street) {
        const p = pick(x, y);
        if (!plazaBrush) {
            const hit = sceneTarget(s, pointerRay(x, y), last / 1000, [], screened);
            const building = s.sites.find((h) => h.id === hit.site && !edge(h)) ??
                s.sites.find((h) => outpost(h) && Math.hypot(h.x - p.x, h.z - p.z) < 3.35);
            if (building && building.kind !== "mill")
                return addStreetPin({ x: building.x, z: building.z });
        }
        const pin = plazaBrush
            ? { x: center(p.x), z: center(p.z), plaza: true }
            : { x: Math.round(p.x), z: Math.round(p.z) };
        return addStreetPin(pin);
    }
    if (mode) {
        const point = pick(x, y);
        if (layout) {
            if (editGates) {
                until = 0;
                const why = layout.toggleGate(s, point);
                if (why)
                    note(why);
                return;
            }
            if (filling && (mode === "home" || mode === "farm")) {
                const p = snap(point, mode);
                if (!insidePlots(s, p))
                    return note("Tap a corner on open land");
                if (!corner) {
                    corner = p;
                    return;
                }
                const why = layout.fill(s, corner, p, mode, mode === "farm" ? crop : paint);
                if (why) {
                    note(why);
                    return;
                }
                endFill();
                return;
            }
            const why = layout.tap(s, point, mode, mode === "farm" ? crop : paint, facing, vertical);
            if (why)
                note(why);
            return;
        }
        if (trace) {
            const why = trace.tap(s, point);
            if (why)
                note(why);
            return;
        }
        if (district) {
            const plot = { x: center(point.x), z: center(point.z) };
            if (district.b) {
                district.entrance = point;
                return;
            }
            if (!insidePlots(s, plot) ||
                (district.a && !!bankAt(district.a) !== !!bankAt(plot))) {
                note("Choose a corner on the same bank");
                return;
            }
            if (district.a)
                district.b = plot;
            else
                district.a = plot;
            return;
        }
        const again = same(snap(lot, mode, vertical), snap(point, mode, vertical));
        touched = true;
        lot = point;
        if (finger && !again)
            return;
        build(another);
        return;
    }
    const result = sceneTarget(s, pointerRay(x, y), last / 1000, cam.dist < 26 ? people : [], screened);
    if (result.camp && !trip) {
        clear();
        winter.camp();
        return;
    }
    if (!s.siege && !result.site && result.worker < 0 && !trip) {
        const p = pick(x, y);
        const b = banks.find((b) => Math.abs(p.x - b.x) <= 2.7 && p.z <= -11 && p.z >= -42);
        if (b)
            return showCrossing(b);
        if (Math.abs(p.x + 16) < 3 && p.z <= -11 && p.z >= -38) {
            if (!bridgeView)
                $("vista").click();
            else
                note("Toll bridge · Export goods here or choose Cross river");
            return;
        }
    }
    if (result.hoist && priorView && selected === result.site)
        return;
    clear();
    if (result.worker >= 0)
        track(s.workers[result.worker].id);
    else {
        selected = result.site;
        if (result.hoist)
            $("inspect").click();
    }
}
let savedTimer = 0;
function clearSaved() {
    clearTimeout(savedTimer);
    $("save").classList.remove("saved");
    $("save").removeAttribute("aria-label");
}
$("save").onclick = () => {
    saveWorld();
};
function saveWorld() {
    if (bus.pending)
        return false;
    try {
        checkpoint(s.frost ? frostStore(localStorage) : localStorage, s, {
            paused: watchGame.planning,
            speed,
        });
        watchGame.remember(s);
        if (follow ||
            priorView ||
            traffic ||
            cargoTick !== undefined ||
            (selected && s.sites.some((h) => h.id === selected && edge(h)))) {
            clearTimeout(savedTimer);
            $("save").classList.add("saved");
            $("save").setAttribute("aria-label", "Saved · Save again");
            savedTimer = window.setTimeout(clearSaved, 1500);
        }
        else
            note(s.frost
                ? (s.frost.summer ? "Summer" : "Winter") + " saved · Supplies → Saves"
                : "Vale saved · Worker count → Saves");
        return true;
    }
    catch {
        clearSaved();
        note("Could not save · Check storage");
        return false;
    }
}
function openWorld(next) {
    if (bus.pending)
        return;
    clearSaved();
    clocks.set(s, { paused: watchGame.planning, speed });
    if (next.frost && !frostEntry(s))
        beforeFrost = s;
    beforeLoad = s;
    s = next;
    watchGame.reset(s);
    accepted = undefined;
    squall = new Squall();
    hoists.observe(s, performance.now());
    if (roster.open)
        roster.close();
    lastQuote = "";
    bus = new LocalTransport();
    acc = 0;
    reset();
    clear();
    if (s.siege) {
        pace(1);
        look = 0;
        aimFront({ x: -5, z: -0.35 }, true);
        if (watchGame.planning)
            note("Paused · Give orders, then resume", true);
        else
            until = 0;
    }
    else if (s.frost) {
        Object.assign(cam, {
            x: -2,
            z: -3,
            yaw: 0.22,
            pitch: 0.68,
            dist: Math.max(40, (22 * innerHeight) / innerWidth),
        });
        until = 0;
    }
    else
        note("Vale restored");
    winter.reset(s);
    const saved = clocks.get(s);
    if (saved && !s.siege?.result) {
        pace(saved.speed);
        watchGame.freeze(saved.paused);
        note(saved.paused ? "Vale restored · Paused" : "Vale restored", saved.paused);
    }
}
$("load").onclick = () => {
    if (bus.pending)
        return;
    try {
        const raw = (s.frost ? frostStore(localStorage) : localStorage).getItem(currentKey);
        if (!raw)
            return note("No save yet");
        openWorld(loadSave(raw));
    }
    catch {
        note("Cannot open save · Worker count → Saves");
    }
};
let audio;
const soundButton = $("sound"), musicButton = $("music");
function showAudio() {
    const active = !!audio?.running;
    soundButton.textContent = active ? "Sound: on" : "Sound: off";
    soundButton.setAttribute("aria-pressed", String(active));
    musicButton.hidden = !active;
    musicButton.setAttribute("aria-pressed", String(!!audio?.music));
    musicButton.title = audio?.music ? "Mute music" : "Play music";
}
soundButton.onclick = async () => {
    soundButton.disabled = true;
    try {
        if (!audio) {
            const context = new AudioContext();
            audio = new Soundscape(context);
            context.onstatechange = showAudio;
        }
        await audio.toggle();
    }
    catch {
        note("Audio unavailable on this device");
    }
    finally {
        soundButton.disabled = false;
        showAudio();
    }
};
musicButton.onclick = () => {
    audio?.toggleMusic();
    showAudio();
};
function leaveRoute() {
    if (!trip)
        return;
    trip = undefined;
    tracking = false;
    target = undefined;
}
function zoom(k) {
    leaveRoute();
    stopShow();
    target = undefined;
    cam.dist = Math.min(Math.max(cam.dist, 124), Math.max(4.1, cam.dist * k));
}
canvas.onwheel = (e) => {
    e.preventDefault();
    zoom(Math.exp(e.deltaY * 0.001));
};
canvas.oncontextmenu = (e) => e.preventDefault();
const points = new Map();
let drag = false, carrying = false;
function aim(e) {
    finger = e.pointerType === "touch";
    hover = finger ? undefined : { x: e.clientX, y: e.clientY };
}
canvas.onpointerleave = () => (hover = undefined);
canvas.onpointerdown = (e) => {
    aim(e);
    canvas.setPointerCapture(e.pointerId);
    points.set(e.pointerId, e);
    drag = points.size > 1;
    carrying =
        finger &&
            !drag &&
            placing() &&
            same(snap(lot, mode, vertical), snap(pick(e.clientX, e.clientY), mode, vertical));
};
canvas.onpointermove = (e) => {
    aim(e);
    const p = points.get(e.pointerId);
    if (!p)
        return;
    const dx = e.clientX - p.clientX, dy = e.clientY - p.clientY;
    if (!drag && Math.hypot(dx, dy) < (finger ? 9 : 5))
        return;
    if (carrying && points.size === 1) {
        drag = touched = true;
        lot = pick(e.clientX, e.clientY);
        return;
    }
    stopShow();
    target = undefined;
    leaveRoute();
    drag = true;
    const other = [...points.values()].find((a) => a !== p);
    if (other) {
        const dist = (a) => Math.max(1, Math.hypot(a.clientX - other.clientX, a.clientY - other.clientY));
        zoom(dist(p) / dist(e));
        cam.yaw -= dx * 0.004;
        cam.pitch += dy * 0.003;
    }
    else if (e.buttons === 2 || e.shiftKey) {
        cam.yaw -= dx * 0.006;
        cam.pitch = (dy > 0 ? cameraPitch() : cam.pitch) + dy * 0.005;
    }
    else {
        pan(dx, dy);
    }
    limit();
    points.set(e.pointerId, e);
};
function pan(dx, dy) {
    tracking = false;
    cargoTick = undefined;
    bridgeView = false;
    const tilt = Math.sin(cameraPitch()), k = cam.dist / (2.1 * innerHeight), c = Math.cos(cam.yaw), a = Math.sin(cam.yaw);
    cam.x -= k * (dx * c + (dy * a) / tilt);
    cam.z -= k * ((dy * c) / tilt - dx * a);
}
function limit() {
    cam.pitch = Math.max(0.16, Math.min(1.44, cam.pitch));
    cam.x = Math.max(-34, Math.min(96, cam.x));
    cam.z = Math.max(-72, Math.min(34, cam.z));
}
canvas.onpointerup = (e) => {
    points.delete(e.pointerId);
    if (drag)
        return;
    if (e.button !== 2)
        tap(e.clientX, e.clientY, e.shiftKey);
    else if (mode || street || selected || follow || crossings.bank)
        back();
};
canvas.onpointercancel = (e) => points.delete(e.pointerId);
// Held keys move the camera a little on every frame.
const moves = {
    KeyA: [1, 0, 0],
    ArrowLeft: [1, 0, 0],
    KeyD: [-1, 0, 0],
    ArrowRight: [-1, 0, 0],
    KeyW: [0, 1, 0],
    ArrowUp: [0, 1, 0],
    KeyS: [0, -1, 0],
    ArrowDown: [0, -1, 0],
    KeyQ: [0, 0, 1],
    KeyE: [0, 0, -1],
};
const held = new Set();
window.onkeyup = (e) => held.delete(e.code);
window.onblur = () => held.clear();
function steer(elapsed) {
    if (!held.size)
        return;
    stopShow();
    leaveRoute();
    target = undefined;
    for (const code of held) {
        const [across, down, turn] = moves[code];
        if (turn)
            cam.yaw += turn * elapsed * 0.0014;
        else
            pan(across * elapsed * 0.7, down * elapsed * 0.7);
    }
    limit();
}
// Arrow keys carry a plan from plot to plot, whichever way the camera looks.
function nudge(across, down) {
    lot = spot();
    hover = undefined;
    touched = true;
    const q = Math.round(cam.yaw / (Math.PI / 2)) * (Math.PI / 2), c = Math.round(Math.cos(q)), a = Math.round(Math.sin(q));
    const next = {
        x: lot.x - 6 * (across * c + down * a),
        z: lot.z - 6 * (down * c - across * a),
    };
    if (roadCell(s, next.x, next.z) ||
        (mode && outpost(snap(next, mode, vertical))))
        lot = next;
}
const help = document.querySelector("#help");
// Use the visible actions and their current labels. Touch players can
// open the same descriptions without hovering or spending resources.
const toolNotes = {
    resource: "Preview a site beyond the meadow. Resources recover in half the time, but the return journey is longer.",
    resettle: "Move one resident from a shared cottage. They finish their current work first.",
    crossRiver: "Choose the first bridge. Once a cottage has a resident, extend a road to the other village or fund a second crossing. Previewing is free.",
    trace: "Draw a wall through several posts. Connect the last post to the first to close it.",
    boundary: "Surround these planned buildings with a wall and a gate.",
    enclose: "Preview walls around the village. Redraw to choose two corners.",
    redraw: "Mark two opposite corners, then choose a gate position.",
    undo: "Remove only the last change to this plan.",
    gates: "Tap a wall segment to switch between gate and wall.",
    place: "Queue the preview for construction. Builders start when time runs.",
    layout: "Arrange several plots, then build them as one order.",
    rotate: "Turn the preview a quarter turn.",
    design: "Cycle through the available styles before building.",
    fill: "Choose two corners to fill the empty plots between them.",
    inspect: "Move the camera close to the selected structure. Return restores your view.",
    wallCrew: "Order repairs or stone upgrades along connected walls.",
    fitGate: "Replace this wall with a gate so workers can pass.",
    weather: "Strike this section for 1 damage. At zero, a breach opens.",
    traffic: "Show who is heading through this gate and their route.",
    cross: "Ask a nearby worker to test the route across the wall.",
    plaza: "Choose an empty plot for villagers to meet on a paved square.",
    streets: "Connect stops with a paved path for faster journeys.",
    reserveGrain: "Keep grain back from sales so the next settler can move in.",
    harvestPlan: "Set how much grain workers should stock at the mill.",
    charter: "Check how this market can earn an extra crown per local sale.",
    milestone: "Compare markets and check what each one needs for a local sales bonus.",
    bakehouse: "Upgrade the market to sell baked bread for more crowns.",
    tradeRoute: "Switch between quick local sales and longer trips across the toll bridge.",
    staff: "Give one worker first choice of jobs here.",
    orders: "Review queued construction and change what gets built first.",
    remove: "Select twice to demolish the building or cancel its construction.",
};
for (const [id, copy] of Object.entries(toolNotes)) {
    const button = $(id);
    if (!button.title)
        button.title = copy;
}
function showHelp() {
    const list = $("toolNotes");
    list.replaceChildren();
    const active = document.querySelectorAll("#controls button[id]:not([hidden]), #siegeBar button[id]:not([hidden])");
    for (const el of active) {
        if (el.classList.contains("lot") || !el.offsetWidth)
            continue;
        const copy = el.id === "cancel"
            ? mode || street
                ? "Discard this preview. Past building orders stay queued."
                : "Leave this view."
            : el.id === "trace" ||
                el.id === "station" ||
                el.id === "cross" ||
                el.id === "tradeRoute" ||
                el.id === "boundary"
                ? el.title
                : el.id === "place" && street
                    ? el.title
                    : toolNotes[el.id] || el.title;
        if (!copy)
            continue;
        const dt = document.createElement("dt"), dd = document.createElement("dd");
        dt.textContent = el.innerText.trim().split("\n")[0];
        dd.textContent = copy;
        list.append(dt, dd);
    }
    $("toolGuide").hidden = !list.childElementCount;
    help.showModal();
    help.scrollTop = 0;
}
$("helpOpen").onclick = showHelp;
$("helpClose").onclick = () => help.close();
$("moreWays").onclick = () => help.close();
window.onkeydown = (e) => {
    if (winter.paused || watchGame.paused || watchGame.replaying)
        return;
    if (e.code === "Space" &&
        !e.repeat &&
        !document.querySelector("dialog[open]") &&
        !(e.target instanceof HTMLButtonElement &&
            e.target.matches(":focus-visible"))) {
        e.preventDefault();
        $("holdTime").click();
        return;
    }
    if (forecasts.dialog.open || projectBook.dialog.open)
        return;
    if (charterBook.dialog.open ||
        staffBook.open ||
        grainBook.open ||
        roster.open ||
        wallBook.open ||
        accessBook.open)
        return;
    if ((trace || layout || street) &&
        (e.key === "Backspace" ||
            ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z"))) {
        e.preventDefault();
        $("undo").click();
        return;
    }
    if (help.open ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        e.target.matches("input, select"))
        return;
    const move = moves[e.code];
    if (move) {
        e.preventDefault();
        if (!placing() || !e.code.startsWith("Arrow"))
            held.add(e.code);
        else
            nudge(move[0], move[1]);
        return;
    }
    if (crossings.bank) {
        if (e.key === "Escape")
            back();
        else if (e.key === "m")
            $("map").click();
        return;
    }
    const kind = kinds[Number(e.key) - 1];
    if (kind && !$(kind).hidden)
        $(kind).click();
    else if (e.key === "Enter" && placing()) {
        if (e.target.closest("button"))
            return;
        e.preventDefault();
        build(e.shiftKey);
    }
    else if (e.key === "Escape")
        back();
    else if (e.key === "m")
        $("map").click();
    else if (e.key === "r")
        rotate();
    else if (e.key === "?")
        showHelp();
    else if (e.key === "+" || e.key === "=")
        zoom(0.87);
    else if (e.key === "-")
        zoom(1.15);
};
const firstSteps = new FirstSteps((act) => {
    if (typeof act === "string")
        return $(act).click();
    const h = s.sites.find((h) => h.id === act.select);
    if (!h)
        return;
    clear();
    selected = h.id;
}, (siege) => !s.frost &&
    note(siege
        ? "Ready for the raid · Council shows the way in"
        : "Village founded · A quarry and market can fund a crossing"));
$("stepsAgain").onclick = () => {
    firstSteps.show(true);
    help.close();
};
let wards;
let lastQuote = "", gateChange, exits = [], passage = null, court = null, quote = null;
const roster = document.querySelector("#roster");
const charterBook = new CharterBook(() => s, () => !!bus.pending, (type, id) => bus.send({ type, id, tick: s.tick }), (h, market) => {
    const previous = { ...cam };
    inspectSite(h);
    if (adjoining(s, h)) {
        priorView = previous;
        traffic = true;
        watchSection();
        return;
    }
    if (edge(h) && target) {
        const area = ward(s, market);
        const outside = area.lots.some((a) => h.vertical
            ? a.x === h.x - 3 && a.z === h.z
            : a.z === h.z - 3 && a.x === h.x);
        const yaw = (h.vertical ? Math.PI / 2 : 0) + (outside ? 0 : Math.PI) + 0.14;
        target.yaw =
            cam.yaw + Math.atan2(Math.sin(yaw - cam.yaw), Math.cos(yaw - cam.yaw));
        target.dist = Math.max(11, (8.6 * innerHeight) / innerWidth);
        target.pitch = 0.53;
    }
    if (h.kind === "market" && target) {
        const yaw = (-(h.facing ?? Number(h.vertical)) * Math.PI) / 2 + 0.19;
        target.yaw =
            cam.yaw + Math.atan2(Math.sin(yaw - cam.yaw), Math.cos(yaw - cam.yaw));
        target.pitch = 0.48;
        target.dist =
            innerHeight < 480 ? 22 : Math.max(14, (7.8 * innerHeight) / innerWidth);
    }
}, startAnnex);
$("charter").onclick = () => charterBook.open(s.sites.find((h) => h.id === selected));
$("milestone").onclick = () => charterBook.open(s.sites.find((h) => h.charter !== undefined && complete(h) && !premium(s, h)) ??
    s.sites.find((h) => h.kind === "market" && complete(h) && h.charter === undefined));
const staffBook = document.querySelector("#staffBook");
const staffNames = document.querySelector("#staffNames");
const staffFace = document.querySelector("#staffFace");
const workplaceTitle = (h) => h.bakery === "ready"
    ? "Bakehouse"
    : h.kind === "farm"
        ? grains[h.crop ?? 0] + " croft"
        : labels[h.kind];
let staffTick = -1;
function showStaff() {
    staffTick = s.tick;
    const site = s.sites.find((h) => h.id === selected);
    if (!site)
        return;
    for (const w of s.workers) {
        const home = residence(s, w);
        const nearby = home && Math.abs(home.x - site.x) + Math.abs(home.z - site.z) === 6;
        const label = w.name +
            " · " +
            (home
                ? (bankAt(home)?.name ?? "Oakmoot") + (nearby ? " · next door" : "")
                : "No home") +
            " · " +
            w.priority;
        const option = staffNames.options[w.id];
        if (!option)
            staffNames.add(new Option(label, String(w.id)));
        else if (option.text !== label)
            option.text = label;
    }
    const w = s.workers.find((w) => w.id === Number(staffNames.value));
    const old = s.workers.find((w) => w.post === selected);
    const before = w && s.sites.find((h) => h.id === w.post && h !== site);
    const active = s.workers.find((w) => w.job === selected);
    const same = old === w;
    $("staffTitle").textContent =
        (bankAt(site)?.name ?? "Oakmoot") +
            " · " +
            workplaceTitle(site) +
            " #" +
            site.id;
    $("staffPlan").textContent = [
        same
            ? w
                ? w.name + " has first choice"
                : "Open to everyone"
            : w
                ? w.name + " gets first choice"
                : "Clear first choice",
        before ? "Leaves " + workplaceTitle(before) + " #" + before.id : "",
        old && !same ? old.name + " returns to regular duty" : "",
    ]
        .filter(Boolean)
        .join(" · ");
    $("staffLive").textContent = [
        w
            ? w.name + " · " + (isolated(s, w) ? "Cut off from mill" : activity(w))
            : "",
        active !== w && active ? "Covered by " + active.name : "",
        !guild(s)
            ? "Reconnect the guildhall"
            : !reachable(s, site)
                ? "Workplace cut off"
                : "",
    ]
        .filter(Boolean)
        .join(" · ");
    staffFace.hidden = !w;
    if (w && staffFace.src !== portraits[w.id - 1])
        staffFace.src = portraits[w.id - 1];
    $("staffWatch").hidden = !w;
    $("staffSet").textContent = same ? "Assigned" : w ? "Assign" : "Clear";
    if (same && !w)
        $("staffSet").textContent = "Open";
    $("staffSet").disabled =
        same || !!bus.pending || !guild(s) || !complete(site);
}
$("sheep").onclick = () => {
    const h = s.sites.find((p) => p.id === selected);
    if (h && s.frost && upperCroft(s, h))
        winter.pasture(h);
};
$("staff").onclick = () => {
    staffNames.replaceChildren(new Option("No preference", "0"));
    showStaff();
    staffNames.value = String(s.workers.find((w) => w.post === selected)?.id ?? 0);
    showStaff();
    staffBook.showModal();
};
staffNames.onchange = showStaff;
$("staffWatch").onclick = () => {
    staffBook.close();
    track(Number(staffNames.value));
};
$("staffSet").onclick = () => {
    if (bus.pending)
        return;
    bus.send({
        type: "staff",
        id: selected,
        worker: Number(staffNames.value),
        tick: s.tick,
    });
    staffBook.close();
};
const grainBook = document.querySelector("#grainBook");
const choices = grainTargets.map((target) => {
    const b = document.createElement("button");
    b.textContent =
        target === null ? "All" : target === 0 ? "Pause" : String(target);
    b.setAttribute("aria-label", target === null
        ? "Unlimited harvest"
        : target === 0
            ? "Pause new harvests"
            : "Target " + target + " grain");
    b.onclick = () => {
        if (bus.pending || millGoal(s) === target)
            return;
        bus.send({ type: "grainTarget", id: 1, target, tick: s.tick });
    };
    $("grainChoices").append(b);
    return b;
});
let grainTick = -1;
function showGrain() {
    grainTick = s.tick;
    const target = millGoal(s);
    const due = incomingGrain(s);
    $("grainHeld").textContent = String(s.grain);
    $("grainDue").textContent = String(due);
    $("grainSale").textContent = String(marketGrain(s));
    $("grainTrack").hidden = !target;
    if (target) {
        const held = Math.min(s.grain, target);
        $("stockFill").style.width = (100 * held) / target + "%";
        $("dueFill").style.width =
            (100 * Math.min(target - held, due)) / target + "%";
    }
    const stateLabel = s.frost?.loft && drying(s) < 2
        ? "Calling millers · " + drying(s) + "/2 · Target " + dryLimit(s)
        : s.frost?.summer === "peace" &&
            target &&
            winterFields(s).every((h) => pasture(s, h) || !summerCrops(s, h))
            ? "Summer crops cut · Start harvest to grow more"
            : target === null
                ? "Harvest every ripe croft"
                : target === 0
                    ? "New harvests paused"
                    : harvestOpen(s)
                        ? "Gather " +
                            (target - s.grain - due) +
                            " more to reach " +
                            target
                        : s.grain >= target
                            ? "Target met · " + target + " grain"
                            : "Target covered by incoming loads";
    if ($("grainState").textContent !== stateLabel)
        $("grainState").textContent = stateLabel;
    $("grainHelp").textContent =
        target === 0
            ? s.frost
                ? "Mill harvests paused. Farmers still supply village ovens."
                : "Workers finish their trips. Choose a target to resume harvesting, including for new arrivals."
            : target === null
                ? s.frost
                    ? "Harvest every ripe croft. Local ovens use baskets, carts go to the mill."
                    : "Choose a target to free workers for other jobs. Each new resident needs four grain."
                : "Workers finish full loads. Harvests resume when stored and expected grain fall below " +
                    target +
                    ".";
    if (s.frost) {
        $("grainHelp").textContent =
            (target === 48
                ? "Two millers raise the target to 48. Pick 24 to free them."
                : target === 0
                    ? "No new trips to the mill. Village ovens keep baking."
                    : "Trips stop at the target. Pick 48 to put two workers in the loft.") +
                " Loads finish in full. Stored grain stays.";
    }
    choices.forEach((b, i) => {
        if (grainTargets[i] === null)
            b.hidden = !!s.frost;
        if (grainTargets[i] === 48) {
            b.textContent = s.frost ? "48 · 2 workers" : "48";
            b.setAttribute("aria-label", s.frost ? "Target 48 grain, assign two millers" : "Target 48 grain");
        }
        b.setAttribute("aria-pressed", String(target === grainTargets[i]));
        b.disabled = !!bus.pending;
    });
}
$("harvestPlan").onclick = () => {
    showGrain();
    grainBook.showModal();
};
const accessBook = document.querySelector("#accessBook");
function lostDestination() {
    if (follow) {
        const w = s.workers.find((w) => w.id === follow);
        if (w && isolated(s, w))
            return { worker: w.id };
    }
    const h = s.sites.find((h) => h.id === selected);
    if (!h)
        return;
    if (!reachable(s, h))
        return { site: h.id };
    if ((h.kind === "mill" || h.exporting) && !bridgeOpen(s))
        return { bridge: true };
}
$("access").onclick = () => showAccess(lostDestination());
function showAccess(dest) {
    if (bus.pending)
        return;
    if (!dest)
        return;
    const plan = accessPlan(s, dest);
    if (!plan)
        return note("No route yet · finish work on the boundary");
    const ids = plan.steps.map((h) => h.id);
    const who = "worker" in dest
        ? s.workers.find((w) => w.id === dest.worker).name
        : "site" in dest
            ? labels[s.sites.find((h) => h.id === dest.site).kind]
            : "Toll bridge";
    $("accessTarget").textContent =
        "Mill → " + who + " · " + (plan.path.length - 1) + " m";
    $("accessMap").replaceChildren(siteMap(s, new Set(ids), plan.path));
    const first = plan.steps[0];
    const view = !!plan.conversion;
    $("accessInfo").textContent = view
        ? first.kind === "gate"
            ? "Open the first gate to reach the next wall."
            : s.workers.every((w) => isolated(s, w))
                ? "No worker can reach the mill. Use Storm on the first wall to make a gap."
                : "This route needs a new gate. Select Fit gate on the first wall to send a builder."
        : ids.length === 1
            ? "Open the gold gate to restore the mint route."
            : "Open the " +
                ids.length +
                " gold gates together to restore the mint route.";
    $("accessApply").textContent = view
        ? "View " + first.kind
        : ids.length === 1
            ? "Open gate"
            : "Open " + ids.length + " gates";
    $("accessApply").onclick = () => {
        if (bus.pending)
            return;
        accessBook.close();
        if (view) {
            clear();
            selected = first.id;
            target = {
                x: first.x,
                z: first.z,
                yaw: first.vertical ? 1.39 : -0.18,
                dist: innerWidth < innerHeight ? 18 : 14,
                pitch: 0.71,
            };
            return;
        }
        bus.send({ type: "reconnect", target: dest, ids, tick: s.tick });
        until = 0;
    };
    accessBook.showModal();
}
$("accessExit").onclick = () => accessBook.close();
const wallBook = document.querySelector("#wallBook");
let wallAction = "Stone", shownIds = [], wallStamp = "";
function showWallOrder() {
    const group = linkedWalls(s, selected);
    const gates = group.filter((h) => h.kind === "gate").length;
    const targets = wallTargets(s, group, wallAction);
    const count = targets.length;
    const ids = targets.map((h) => h.id);
    const stamp = [wallAction, s.revision, s.next, s.stone, ...ids].join("/");
    if (stamp === wallStamp)
        return;
    wallStamp = stamp;
    shownIds = ids;
    for (const choice of ["Stone", "Repair", "Cancel"])
        $("wall" + choice).setAttribute("aria-pressed", String(choice === wallAction));
    $("wallCount").textContent =
        group.length +
            (group.length === 1 ? " section · " : " sections · ") +
            gates +
            (gates === 1 ? " gate" : " gates") +
            " · " +
            s.stone +
            " stone in stock";
    $("wallPlan").replaceChildren(siteMap(s, new Set(ids)));
    const info = wallAction === "Stone"
        ? count
            ? count +
                " stone for the gold sections. " +
                (s.stone >= count
                    ? "Crews collect one block per section."
                    : s.sites.some((h) => h.kind === "quarry")
                        ? "Crews wait for further quarry deliveries."
                        : "Build a quarry to supply the remaining blocks.")
            : "No free timber sections to upgrade."
        : wallAction === "Repair"
            ? count
                ? s.frost && targets.some((h) => h.masonry)
                    ? "Crews spend 1 stone per masonry repair. If empty, timber braces restore up to 2/3."
                    : "Crews bring timber to the damaged sections in gold. Breaches close as repairs finish."
                : "No unassigned damage on this wall."
            : count
                ? "Release the gold sections from the queue. Workers finish jobs already started."
                : "No pending wall orders to withdraw.";
    const risk = wallAction === "Cancel" ? undefined : restorationLoss(s, targets);
    const lost = [
        risk?.bridge ? "the bridge" : "",
        risk?.lots ? risk.lots + (risk.lots === 1 ? " plot" : " plots") : "",
    ].filter(Boolean);
    $("wallInfo").textContent =
        info +
            (lost.length ? " Closing gaps cuts off " + lost.join(" and ") + "." : "");
    $("wallInfo").classList.toggle("risk", lost.length > 0);
    $("wallApply").disabled = !count;
    $("wallApply").textContent =
        (wallAction === "Stone"
            ? "Upgrade"
            : wallAction === "Repair"
                ? "Repair"
                : "Unqueue") +
            " · " +
            count;
}
$("wallCrew").onclick = () => {
    if (bus.pending)
        return;
    const group = linkedWalls(s, selected);
    wallAction = wallTargets(s, group, "Repair").length
        ? "Repair"
        : group.some((h) => h.request)
            ? "Cancel"
            : "Stone";
    wallStamp = "";
    showWallOrder();
    wallBook.showModal();
};
for (const choice of ["Stone", "Repair", "Cancel"])
    $("wall" + choice).onclick = () => {
        wallAction = choice;
        showWallOrder();
    };
$("wallExit").onclick = () => wallBook.close();
$("wallApply").onclick = () => {
    if (!shownIds.length || bus.pending)
        return;
    bus.send({
        type: "walls",
        id: selected,
        action: wallAction,
        ids: shownIds,
        tick: s.tick,
    });
    wallBook.close();
    clear();
};
function packView(id, p) {
    if (!s.frost?.pony)
        return;
    const lead = s.frost.runs.find((r) => r.worker === id && r.pony);
    const hand = s.workers[id - 1];
    if (!lead || (!hand.cargo && !lead.returning))
        return;
    const horse = hoofTrack(lead, hand, p, s.sites.find((h) => h.id === lead.site));
    return {
        x: p.x * 0.46 + horse.x * 0.54,
        z: p.z * 0.46 + horse.z * 0.54,
        pair: true,
    };
}
const stillCamera = matchMedia("(prefers-reduced-motion: reduce)");
// Look across the bridge, then look along the valley as the team
// reaches the northern road. Manual orbit always releases the lens.
function teamAngle(p, near) {
    const pan = stillCamera.matches ? 0 : approachEase((-p.z - 27) / 16);
    const yaw = -1.27 + pan * 1.03;
    return near + Math.atan2(Math.sin(yaw - near), Math.cos(yaw - near));
}
function track(id, resume = false) {
    const wide = resume && !!trip;
    const gate = resume ? returnGate : undefined;
    if (roster.open)
        roster.close();
    clear();
    const i = s.workers.findIndex((w) => w.id === id);
    const p = people[i];
    if (!p)
        return;
    returnGate = gate;
    follow = id;
    tracking = true;
    if (wide) {
        trip = new Itinerary();
        return;
    }
    const pair = packView(id, p);
    if (pair) {
        target = {
            x: pair.x,
            z: pair.z,
            yaw: teamAngle(pair, cam.yaw),
            pitch: 0.37,
            dist: innerWidth < innerHeight ? 9.25 : 7.42,
        };
        return;
    }
    const dist = innerWidth < innerHeight ? 8.6 : 6.8;
    target = {
        x: p.x,
        z: p.z,
        dist,
        ...streetView(s, people, i, cam.yaw, dist, facingYaw(id)),
    };
}
function visit(id) {
    const w = s.workers.find((w) => w.id === id);
    if (!w)
        return;
    const h = residence(s, w);
    if (!h)
        return;
    if (roster.open)
        roster.close();
    clear();
    selected = h.id;
    const yaw = -(((h.facing ?? Number(h.vertical)) * Math.PI) / 2) - 0.18;
    target = {
        x: h.x,
        z: h.z,
        yaw: cam.yaw + Math.atan2(Math.sin(yaw - cam.yaw), Math.cos(yaw - cam.yaw)),
        dist: innerWidth < innerHeight ? 18 : 12,
        pitch: 0.54,
    };
}
let slowChoice = false;
let alternative, checkedTick = -1, checkedWorker = 0;
$("divert").onclick = () => {
    const w = s.workers.find((w) => w.id === follow);
    if (!trip || !w || !alternative || checkedTick !== s.tick || bus.pending)
        return;
    trip.resumeSpeed = true;
    const { avoid, via } = alternative;
    bus.send({
        type: "divert",
        tick: s.tick,
        worker: w.id,
        job: w.job,
        avoid,
        via,
    });
};
$("trail").onclick = () => {
    if (!follow || showing)
        return;
    if (trip) {
        trip = undefined;
        track(follow, true);
    }
    else {
        until = 0;
        trip = new Itinerary();
        tracking = true;
    }
};
$("visit").onclick = () => visit(follow);
$("refocus").onclick = () => track(follow, true);
$("next").onclick = () => track(s.workers[(s.workers.findIndex((w) => w.id === follow) + 1) % s.workers.length].id, true);
let updateGates;
let jobsTab = false, savesTab = false;
let updateWork;
function inspectSite(h) {
    roster.close();
    clear();
    selected = h.id;
    if (h.kind === "mill" && s.frost?.loft) {
        const theta = 0.19;
        target = {
            x: mill.x,
            z: mill.z + 0.15,
            yaw: cam.yaw +
                Math.atan2(Math.sin(theta - cam.yaw), Math.cos(theta - cam.yaw)),
            pitch: 0.324,
            dist: Math.max(8.8, (6.6 * innerHeight) / innerWidth),
        };
        return;
    }
    if (pasture(s, h)) {
        const theta = h.x > 9 ? -0.26 : 0.29;
        target = {
            x: h.x,
            z: h.z + 0.43,
            yaw: cam.yaw +
                Math.atan2(Math.sin(theta - cam.yaw), Math.cos(theta - cam.yaw)),
            pitch: 0.46,
            dist: Math.max(innerHeight < 500 ? 8 : 6.6, (5.5 * innerHeight) / innerWidth),
        };
        return;
    }
    const special = uplandAt(h);
    if (special && special.kind === h.kind) {
        const angle = special === spring ? 0.45 : -0.51;
        target = {
            x: h.x,
            z: h.z - 2.75,
            yaw: cam.yaw +
                Math.atan2(Math.sin(angle - cam.yaw), Math.cos(angle - cam.yaw)),
            pitch: 0.46,
            dist: Math.max(innerHeight < 500 ? 19 : 14, (10.7 * innerHeight) / innerWidth),
        };
        return;
    }
    // A visit from a bridge or a rotated map must still show the front of
    // the actual stall. Centre the guests in the lane outside the awning.
    if (s.frost && complete(h) && h.kind === "market") {
        const p = yardPoint(h, 0, 1.91);
        const yaw = Math.atan2(p.x - h.x, p.z - h.z) - 0.13;
        target = {
            ...p,
            yaw: cam.yaw + Math.atan2(Math.sin(yaw - cam.yaw), Math.cos(yaw - cam.yaw)),
            pitch: 0.48,
            dist: Math.max(innerHeight < 450 ? 16 : 12.2, (8.2 * innerHeight) / innerWidth),
        };
        return;
    }
    target = {
        x: h.x,
        z: h.z,
        yaw: cam.yaw,
        pitch: 0.76,
        dist: innerWidth < innerHeight ? 17 : 13,
    };
}
$("crewAccess").onclick = () => {
    if (bus.pending || savesTab)
        return;
    const dest = crewReport(s, jobsTab).target;
    if (!dest)
        return;
    if ("worker" in dest)
        track(dest.worker);
    else
        inspectSite(s.sites.find((h) => h.id === dest.site));
    showAccess(dest);
};
const supplies = new Supplies($("supplies"), (act) => {
    if (bus.pending)
        return;
    if (typeof act === "number") {
        const site = s.sites.find((h) => h.id === act);
        if (site)
            inspectSite(site);
        return;
    }
    roster.close();
    if (typeof act === "object")
        return showCrossing(act);
    if (act === "grain")
        return $("harvestPlan").click();
    if (act === "river")
        return $("crossRiver").click();
    clear();
    reset();
    $(act).click();
    if (act === "quarry")
        $("resource").click();
});
function supplyMode(on = false) {
    $("suppliesTab").hidden = !!s.siege;
    $("suppliesTab").setAttribute("aria-pressed", String(on));
    $("supplies").hidden = !on;
    $("members").hidden = on;
}
function showSupplies() {
    if (s.siege)
        return openPanel(false);
    updateGates = undefined;
    jobsTab = savesTab = false;
    supplyMode(true);
    for (const id of ["villagersTab", "projectsTab", "gatesTab", "savesTab"])
        $(id).setAttribute("aria-pressed", "false");
    $("crewPlace").textContent = "Oakmoot Vale";
    $("guildTitle").textContent = "Supplies";
    $("crewAccess").hidden =
        $("helpCrew").hidden =
            $("arrivalPlan").hidden =
                true;
    refreshRoster();
    if (!roster.open)
        roster.showModal();
    $("ledgerBody").scrollTop = 0;
}
function openPanel(projects, focus = 0) {
    supplyMode();
    updateGates = undefined;
    $("gatesTab").setAttribute("aria-pressed", "false");
    jobsTab = projects;
    savesTab = false;
    $("savesTab").setAttribute("aria-pressed", "false");
    $("members").replaceChildren();
    $("villagersTab").setAttribute("aria-pressed", String(!projects));
    $("projectsTab").setAttribute("aria-pressed", String(projects));
    if (projects)
        updateWork = workList($("members"), icons, inspectSite, (id, schedule) => {
            bus.send({ type: "schedule", id, schedule, tick: s.tick });
        }, () => {
            if (bus.pending)
                return;
            projectBook.open(s, (tick, id) => {
                if (tick === s.tick && !bus.pending)
                    bus.send({ type: "schedule", id, schedule: "Next", tick });
            });
        });
    refreshRoster();
    if (!roster.open)
        roster.showModal();
    $("ledgerBody").scrollTop = 0;
    if (focus) {
        const row = document.getElementById("project" + focus);
        row?.classList.add("chosen");
        row?.scrollIntoView({ block: "nearest" });
    }
}
$("growth").onclick = () => {
    const hall = guild(s);
    if (hall && !bus.pending)
        bus.send({ type: "growth", id: hall.id, tick: s.tick });
};
let rosterTick = -1;
function refreshRoster() {
    rosterTick = s.tick;
    if (!$("supplies").hidden) {
        supplies.update(s);
        const summary = s.grain + " grain · " + s.coins + " crowns · " + s.stone + " stone";
        if ($("capacity").textContent !== summary)
            $("capacity").textContent = summary;
        return;
    }
    if (updateGates) {
        updateGates(!!bus.pending);
        return;
    }
    if (savesTab) {
        for (const button of $("members").querySelectorAll("button"))
            button.disabled = !!bus.pending;
        return;
    }
    const report = crewReport(s, jobsTab);
    const alert = $("crewAccess");
    alert.hidden = !report.target;
    $("helpCrew").hidden = !!report.target;
    if (report.target) {
        if (alert.children[0].textContent !== report.title)
            alert.children[0].textContent = report.title;
        if (alert.children[1].textContent !== report.detail)
            alert.children[1].textContent = report.detail;
    }
    const members = $("members");
    const hall = guild(s);
    const manage = !!hall;
    $("crewPlace").textContent = manage ? "Oakmoot Guildhall" : "Oakmoot Vale";
    $("guildTitle").textContent = jobsTab
        ? "Construction"
        : manage
            ? "Crew priorities"
            : "Villagers";
    $("helpCrew").textContent = jobsTab
        ? "Next sends the first free worker. Hold keeps a site unstaffed until you choose Normal or Next."
        : s.workers.some((w) => isolated(s, w))
            ? "Follow a worker cut off from the mill and choose Find route to see the gates."
            : manage
                ? "Choose a priority or follow a worker. Everyone finishes their current trip first."
                : "Follow a worker to see their route. Connect a guildhall to assign priorities.";
    const beds = capacity(s), count = s.sites.filter(projectDue).length;
    $("arrivalPlan").hidden = jobsTab || !hall;
    if (hall && !jobsTab) {
        const need = growthNeeds(s);
        const space = Math.max(0, beds - s.workers.length);
        const full = need.target === s.workers.length;
        $("growth").setAttribute("aria-pressed", String(!!hall.growth));
        $("growth").disabled = !!bus.pending;
        $("nextResident").textContent = full
            ? "Crew limit · " + guildLimit(s)
            : !space
                ? "Needs a connected bed"
                : s.grain < arrivalGrain
                    ? s.grainTarget === 0
                        ? "Harvest paused at mill"
                        : "Waiting for grain"
                    : "Arrival in " +
                        Math.ceil((arrivalTicks - (s.tick % arrivalTicks)) / hz) +
                        "s";
        $("foodAndBeds").textContent = full
            ? guildLimit(s) < 20
                ? "Connect a grove or ridge outpost for +2"
                : "Both outposts connected"
            : space +
                (space === 1 ? " free bed" : " free beds") +
                " · " +
                Math.min(s.grain, arrivalGrain) +
                "/" +
                arrivalGrain +
                " grain";
        if (!s.workers.some((w) => isolated(s, w)))
            $("helpCrew").textContent = hall.growth
                ? "General workers prioritize cottages, crofts and harvests for new arrivals. Next and Hold still apply."
                : "Grow crew gives beds and grain priority during construction. Workers finish their current trips first.";
    }
    const details = jobsTab
        ? s.workers.length +
            " workers · " +
            beds +
            " crew capacity · " +
            count +
            (count === 1 ? " project" : " projects")
        : report.counts +
            " · " +
            connectedBeds(s) +
            " connected beds · Limit " +
            (hall ? guildLimit(s) : 10);
    if ($("capacity").textContent !== details)
        $("capacity").textContent = details;
    if (report.detail && !report.target)
        $("helpCrew").textContent = report.title
            ? report.title + " · " + report.detail
            : report.detail + " · Available workers can take new jobs.";
    if (jobsTab) {
        updateWork(s);
        return;
    }
    for (const w of s.workers) {
        let row = document.getElementById("member" + w.id);
        if (!row) {
            row = document.createElement("div");
            row.className = "member";
            row.id = "member" + w.id;
            const name = document.createElement("div");
            name.textContent = w.name;
            name.append(document.createElement("span"));
            const address = document.createElement("button");
            address.className = "address";
            address.onclick = () => visit(w.id);
            address.setAttribute("aria-label", "Visit " + w.name + "'s home");
            name.append(address);
            const post = document.createElement("button");
            post.className = "post";
            post.onclick = () => {
                const site = s.sites.find((h) => h.id === w.post);
                if (site)
                    inspectSite(site);
            };
            name.append(post);
            const select = document.createElement("select");
            select.setAttribute("aria-label", w.name + " priority");
            for (const priority of priorities)
                select.add(new Option(priority, priority));
            select.value = w.priority;
            select.onchange = () => {
                bus.send({
                    type: "assign",
                    worker: w.id,
                    priority: select.value,
                    tick: s.tick,
                });
            };
            const watch = document.createElement("button");
            watch.textContent = "Follow";
            watch.setAttribute("aria-label", "Follow " + w.name);
            watch.onclick = () => track(w.id);
            name.style.borderLeft =
                "5px solid #" + dyes[w.id - 1].toString(16).padStart(6, "0");
            const picture = new Image();
            picture.src = portraits[w.id - 1];
            picture.alt = "";
            row.append(picture, name, select, watch);
            members.append(row);
        }
        row.querySelector("select").hidden = !manage;
        const address = row.querySelector(".address");
        const home = residence(s, w);
        const label = home
            ? home.kind === "mill"
                ? "Mill ›"
                : (bankAt(home)?.name ?? "Oakmoot") +
                    " · " +
                    (home.lodge ? "Guild lodge" : designs[home.paint & 3]) +
                    " #" +
                    home.id +
                    " ›"
            : "Needs a bed";
        if (address.textContent !== label)
            address.textContent = label;
        address.disabled = !home;
        const post = row.querySelector(".post");
        const site = s.sites.find((h) => h.id === w.post);
        post.hidden = !site;
        if (site) {
            const label = labels[site.kind] + " #" + site.id + " ›";
            if (post.textContent !== label)
                post.textContent = label;
        }
        const cutOff = isolated(s, w);
        const action = cutOff
            ? "Cut off from mill"
            : w.blocked
                ? "Waiting for access"
                : w.cargo && !w.job
                    ? w.bread
                        ? "Returning bread"
                        : "Returning grain"
                    : activity(w);
        const status = row.querySelector("span");
        status.classList.toggle("cutOff", cutOff);
        if (status.textContent !== action)
            status.textContent = action;
    }
}
$("stores").onclick = $("suppliesTab").onclick = showSupplies;
$("crew").onclick = $("villagersTab").onclick = () => openPanel(false);
$("projectsTab").onclick = () => openPanel(true);
$("orders").onclick = () => openPanel(true, selected);
$("gatesTab").onclick = () => {
    supplyMode();
    jobsTab = savesTab = false;
    for (const id of ["villagersTab", "projectsTab", "savesTab", "gatesTab"])
        $(id).setAttribute("aria-pressed", String(id === "gatesTab"));
    $("guildTitle").textContent = "Gates & breaches";
    $("crewPlace").textContent = "Oakmoot Vale";
    $("capacity").textContent =
        "Tap a marker or choose an entrance from the list.";
    $("crewAccess").hidden =
        $("helpCrew").hidden =
            $("arrivalPlan").hidden =
                true;
    updateGates = gateMap($("members"), s, selected, (h) => {
        inspectSite(h);
        priorView = { ...cam };
        watchSection();
    }, (id, type) => {
        if (!bus.pending)
            bus.send({ type, id, tick: s.tick });
    });
    refreshRoster();
    $("ledgerBody").scrollTop = 0;
};
$("savesTab").onclick = () => {
    supplyMode();
    updateGates = undefined;
    $("gatesTab").setAttribute("aria-pressed", "false");
    savesTab = true;
    $("crewAccess").hidden = true;
    $("helpCrew").hidden = false;
    $("arrivalPlan").hidden = true;
    jobsTab = false;
    $("projectsTab").setAttribute("aria-pressed", "false");
    $("villagersTab").setAttribute("aria-pressed", "false");
    $("savesTab").setAttribute("aria-pressed", "true");
    $("guildTitle").textContent = "Saved valleys";
    $("capacity").textContent = "Valley and First Frost saves are separate";
    $("helpCrew").textContent =
        "Open any version without replacing your saves. Undo load stays available until you refresh.";
    const list = [];
    if (beforeLoad && (!s.frost || beforeLoad !== beforeFrost))
        list.push({ label: "Undo load", world: beforeLoad });
    if (s.frost && beforeFrost)
        list.push({ label: "Before winter · This tab", world: beforeFrost });
    try {
        const ordinary = entries(localStorage);
        const winters = entries(frostStore(localStorage));
        for (const group of s.frost ? [winters, ordinary] : [ordinary, winters]) {
            const prefix = group === winters ? "First Frost" : "Valley";
            for (const entry of group)
                list.push({ ...entry, label: prefix + " · " + entry.label });
        }
    }
    catch {
        $("helpCrew").textContent = "Browser storage unavailable.";
    }
    $("members").replaceChildren();
    saveRows($("members"), list, openWorld);
    if (!s.siege) {
        const start = document.createElement("button");
        start.id = "newWatch";
        start.textContent = "Start a new scenario";
        start.onclick = () => {
            roster.close();
            watchGame.brief();
        };
        $("members").append(start);
        if (!s.frost) {
            const frost = document.createElement("button");
            frost.id = "playWinter";
            frost.textContent = frostEntry(s)
                ? "Play First Frost"
                : "First Frost · Use this valley";
            frost.onclick = () => {
                roster.close();
                winter.brief(s);
            };
            $("members").append(frost);
        }
    }
    refreshRoster();
    $("ledgerBody").scrollTop = 0;
};
function activity(w) {
    if (w.oven && w.phase === "Hauling grain")
        return w.time ? "Baking for neighbors" : "Carrying grain to village oven";
    if (w.phase === "At home" && w.time >= hz) {
        const minutes = Math.floor(w.time / hz);
        return ("At home · " +
            (minutes < 60
                ? minutes + "m"
                : Math.floor(minutes / 60) + "h " + (minutes % 60) + "m"));
    }
    return unloading(w) ? "Unloading grain" : w.phase;
}
let look = 0;
$("light").onclick = () => {
    look = (look + 1) % looks.length;
    note(look
        ? "Lighting · " + looks[look] + " · clock keeps running"
        : "Lighting follows the village clock");
};
let accepted;
const statusPanel = $("status").parentElement;
const upperPanels = document.querySelectorAll("header,nav,#siegeBar");
function orderMarker(now) {
    const box = $("orderMark");
    if (!accepted || now >= accepted.end || mode || selected || follow) {
        box.hidden = true;
        return;
    }
    const p = accepted.lot;
    const project = groundProjector();
    const { x, y, scale } = project(p.x, p.z);
    box.hidden =
        scale <= 0 || x < 0 || x > innerWidth || y < 0 || y > innerHeight;
    if (box.hidden)
        return;
    // Show the actual footprint even through foreground roofs and towers.
    const w = edge(p) && p.vertical ? 0.7 : 2.65;
    const d = edge(p) && !p.vertical ? 0.7 : 2.65;
    const points = [
        [-w, -d],
        [w, -d],
        [w, d],
        [-w, d],
    ].map(([u, v]) => {
        const a = project(p.x + u, p.z + v);
        return Math.round(a.x - x) + "," + Math.round(a.y - y);
    });
    $("orderFootprint").setAttribute("points", points.join(" "));
    box.style.transform =
        "translate(" + Math.round(x) + "px," + Math.round(y) + "px)";
    const label = $("orderLabel");
    label.style.left = Math.min(innerWidth - x - 76, Math.max(76 - x, 0)) + "px";
    // The footprint is always visible. Give a duplicate receipt to the
    // status strip when there is no unobstructed room below the plot.
    const r = label.getBoundingClientRect();
    const blocked = [statusPanel, $("firstSteps"), $("siegeBar")].some((panel) => {
        const b = panel.getBoundingClientRect();
        return (b.width &&
            b.left < r.right &&
            b.right > r.left &&
            b.top < r.bottom &&
            b.bottom > r.top);
    });
    label.style.visibility = blocked || r.bottom > innerHeight ? "hidden" : "";
    box.style.opacity = String(Math.min(1, (accepted.end - now) / 300));
}
function ui(now) {
    const vista = bridgeView && s.freight.length ? "Cargo" : "Trade";
    $("vista").disabled = !!(mode || street);
    if ($("vista").textContent !== vista)
        $("vista").textContent = vista;
    const minutes = Math.floor(localTick(s.tick) / 20);
    const pad = (i) => String(i).padStart(2, "0");
    const clock = pad(Math.floor(minutes / 60)) + ":" + pad(minutes % 60);
    const lighting = look ? looks[look] : clock;
    if ($("light").textContent !== lighting)
        $("light").textContent = lighting;
    charterBook.update();
    if (staffBook.open && staffTick !== s.tick)
        showStaff();
    if (grainBook.open && grainTick !== s.tick)
        showGrain();
    if (wallBook.open)
        showWallOrder();
    if (roster.open && s.tick !== rosterTick)
        refreshRoster();
    const list = plans(), link = layout?.link(s), count = list.length + Number(!!link), why = (link && linkError(s, link.id)) ||
        list.map((p) => reason(s, p)).find(Boolean);
    const h = s.sites.find((h) => h.id === selected);
    const barrier = !!h && edge(h);
    const actions = barrier && complete(h);
    const queued = h?.kind === "gate"
        ? s.sites
            .filter((a) => a.closing)
            .map((a) => a.id)
            .join(",")
        : "";
    const quoteKey = selected + "/" + s.revision + "/" + s.next + "/" + queued;
    if (quoteKey !== lastQuote) {
        wards = h ? adjoining(s, h) : undefined;
        court = h ? square(s, h) : null;
        quote = h && (!barrier || h.kind === "gate") ? road(s, h) : null;
        gateChange = h ? previewGate(s, h) : undefined;
        exits = [];
        passage = null;
        aroundSection = null;
        if (h && (actions || (barrier && h.repair))) {
            const side = (i) => ({
                x: h.x + (h.vertical ? i : 0),
                z: h.z + (h.vertical ? 0 : i),
            });
            const path = route(s, side(1), [side(-1)]);
            if (path)
                passage = [side(1), ...path];
            const around = gateChange
                ? gateChange.detour
                : h.hp
                    ? passage
                    : bypass(s, h);
            aroundSection = around;
            if (around)
                exits = s.sites.filter((a) => a !== h &&
                    edge(a) &&
                    complete(a) &&
                    (!a.hp || (a.kind === "gate" && a.open)) &&
                    around.some((p) => a.vertical
                        ? p.x === a.x && Math.abs(p.z - a.z) < 2
                        : p.z === a.z && Math.abs(p.x - a.x) < 2));
        }
        lastQuote = quoteKey;
    }
    const active = s.workers.filter((w) => w.job);
    const flow = $("flowReport");
    if (!h || !barrier)
        reportFlow.reset();
    const notice = h && barrier
        ? reportFlow.read(s, h, now) ||
            (traffic ? "No one headed through here" : "")
        : "";
    if (flow.textContent !== notice)
        flow.textContent = notice;
    flow.hidden = !notice;
    const jobs = s.sites.filter(projectDue);
    const blocked = jobs.filter((h) => h.schedule !== "Hold" && !reachable(s, h));
    const held = jobs.filter((h) => h.schedule === "Hold").length;
    const builders = jobs.filter((h) => !h.request && active.some((w) => w.job === h.id)).length;
    const waitingStone = !s.stone &&
        jobs.some((h) => h.request === "Stone" && h.schedule !== "Hold");
    palette.classList.toggle("layout", !!layout);
    for (const k of kinds) {
        $(k).hidden = layout
            ? k === "wall" || (k === "gate" && !layout.draft.enclosed)
            : !!lesson || !!street || !!mode || !!selected || !!follow;
        if (layout)
            $(k).setAttribute("aria-pressed", String(editGates ? k === "gate" : mode === k));
        else
            $(k).removeAttribute("aria-pressed");
    }
    const stoneTrade = s.stone > 0 ||
        s.sites.some((a) => a.kind === "quarry" || a.upgrade || a.masonry || a.request === "Stone");
    if (!trip || watching) {
        checkedTick = -1;
        alternative = undefined;
    }
    else if (checkedTick !== s.tick || checkedWorker !== follow) {
        checkedTick = s.tick;
        checkedWorker = follow;
        alternative = otherGate(s, s.workers.find((w) => w.id === follow));
        if (alternative) {
            const { direction, extra } = alternative;
            $("divert").textContent =
                "Via " +
                    direction.toLowerCase() +
                    (extra ? " " + (extra > 0 ? "+" : "") + extra + "m" : "");
            $("divert").title =
                "Send this load through the other gate. Both gates stay open.";
        }
    }
    const direct = lesson?.around &&
        h?.open &&
        active.some((w) => w.job === h.id && w.phase.startsWith("Crossing"));
    const slow = !!((trip && alternative && !trip.resumeSpeed) ||
        (lesson && !lesson.resumeSpeed && (direct || h?.swing !== undefined)));
    if (slow !== slowChoice) {
        slowChoice = slow;
        $("speed").textContent = slow ? "¼×" : speed + "×";
        $("speed").title = slow ? "Resume normal pace" : "Change speed";
    }
    const gateStart = starter(s);
    const availableStart = !bus.pending && !street && !mode && !selected && !follow;
    const cue = lesson?.update(s, (passage?.length ?? 1) - 1);
    const frontier = placing() && list[0] ? outpost(list[0]) : undefined;
    const resource = placing() && (mode === "wood" || mode === "quarry")
        ? hinterland[mode]
        : undefined;
    const fixedSite = !!resource && same(snap(lot, resource.kind), resource);
    const resident = h && newResident(s, h);
    if (resident)
        $("resettle").textContent = "Move " + resident.name + " here";
    if (resource) {
        const existing = s.sites.some((a) => same(a, resource));
        const name = resource.kind === "wood" ? "grove" : "ridge";
        $("resource").textContent = existing
            ? "Visit " + name
            : fixedSite
                ? mode === "wood"
                    ? "Place yard in town"
                    : "Place quarry in town"
                : "Scout " + name;
        $("resource").setAttribute("aria-pressed", String(!!frontier));
    }
    const visible = {
        crossRiver: !s.siege &&
            availableStart &&
            !lesson &&
            !crossings.bank &&
            (bridgeView ||
                cam.pitch > 1.2 ||
                !!localBank() ||
                !!s.crossings?.length ||
                s.sites.length >= 10 ||
                s.sites.some((h) => h.kind === "market" && complete(h))),
        resource: !!resource,
        resettle: !!resident,
        divert: !!alternative,
        trail: !!follow && !showing,
        watch: !street &&
            !mode &&
            !follow &&
            (queuedDelivery !== undefined ||
                (h
                    ? (localStall(h) && s.frost?.trade !== "hold") ||
                        (h.kind === "farm" &&
                            !pasture(s, h) &&
                            (summerCrops(s, h) > 0 || claimed(s, h)))
                    : !s.frost && firstMarket(s))),
        found: (s.next === 3 || gateStart?.open) && availableStart,
        visitTown: s.next === 3 && availableStart,
        tour: (s.next === 3 || !!gateStart) && availableStart,
        place: !!mode || !!street,
        plaza: !!street,
        loop: !!street?.length && !street.at(-1)?.loop && !plazaBrush,
        wide: !!street,
        streets: !!h && !barrier && complete(h),
        cancel: !!street || !!mode || !!selected || !!follow,
        next: !!follow,
        visit: !trip &&
            !!follow &&
            !!residence(s, s.workers.find((w) => w.id === follow)),
        refocus: !!follow && !tracking,
        trace: mode === "wall" && !district,
        undo: !!street || !!trace || !!layout,
        layout: !!mode && !layout && !fixedSite && mode !== "gate" && mode !== "wall",
        boundary: !!layout,
        inspect: barrier ||
            (h?.kind === "mill" && (!!priorView || s.sites.some((a) => a.cart))),
        ride: traffic,
        review: traffic &&
            actions &&
            h?.kind === "gate" &&
            !!h.hp &&
            !!h.open &&
            !h.closing,
        traffic: !!priorView && (!!aroundSection || !!passage || traffic),
        fill: !!layout && !editGates && (mode === "home" || mode === "farm"),
        gates: !!trace && !closed(trace.draft),
        enclose: mode === "wall" && !trace,
        redraw: !!district,
        harvestPlan: h?.kind === "mill",
        reserveGrain: h?.kind === "mill",
        sheep: !!s.frost &&
            !!h &&
            upperCroft(s, h) &&
            (pasture(s, h) || (!s.frost.flock && !cold(s))),
        cart: h?.kind === "farm" && complete(h) && !h.cart && !pasture(s, h),
        bakehouse: h?.kind === "market" && complete(h) && !h.bakery,
        tradeRoute: h?.kind === "market" && !h.villageOven && complete(h),
        wallCrew: barrier && (actions || !!h?.repair),
        fitGate: actions && !h?.request && h?.kind === "wall",
        design: !editGates &&
            (mode === "farm" ||
                mode === "home" ||
                mode === "market" ||
                mode === "gate"),
        rotate: !fixedSite &&
            !editGates &&
            !trace &&
            !district &&
            (mode === "wall" ||
                mode === "gate" ||
                mode === "home" ||
                mode === "market" ||
                mode === "wood" ||
                mode === "quarry"),
        less: !trace && !district && mode === "wall",
        more: !trace && !district && mode === "wall",
        toggle: actions && h?.kind === "gate" && !!h.hp,
        weather: !s.siege &&
            actions &&
            !!h?.hp &&
            (!s.frost || s.workers.every((w) => isolated(s, w))),
        brace: actions && !!s.stone && canBrace(s, h),
        repair: actions && !h.closing && !h.request && h.hp < strength(h),
        masonry: actions && !h.closing && !h.request && !h.masonry && stoneTrade,
        cross: !s.siege && !s.frost && actions && !h.closing,
        access: !!lostDestination(),
        orders: !!h && projectDue(h),
        crew: h?.kind === "hall" && complete(h),
        milestone: !s.siege &&
            !s.frost &&
            availableStart &&
            queuedDelivery === undefined &&
            s.sites.some((a) => a.kind === "market" && a.output > 0 && complete(a)) &&
            s.sites.some((a) => a.kind === "gate" || a.charter !== undefined),
        charter: h?.kind === "market" && complete(h),
        staff: !!h && workplace(h) && complete(h) && !!guild(s) && !pasture(s, h),
        square: !!court?.cost && !!h && (h.kind === "mill" || !!quote),
        pave: !!quote?.cost,
        remove: !!h && h.kind !== "mill" && !pasture(s, h),
    };
    if (raising)
        visible.next = visible.trail = visible.visit = false;
    if (priorView) {
        if (h?.kind === "mill")
            visible.streets =
                visible.square =
                    visible.harvestPlan =
                        visible.reserveGrain =
                            false;
        visible.remove =
            visible.pave =
                visible.masonry =
                    visible.wallCrew =
                        visible.fitGate =
                            false;
        visible.cancel = false;
    }
    $("trail").textContent = trip ? "Close-up" : "Route";
    $("trail").setAttribute("aria-pressed", String(!!trip));
    $("watch").textContent =
        queuedDelivery !== undefined
            ? "Stop watch"
            : h?.kind === "farm"
                ? "Watch harvest"
                : "Watch sale";
    $("watch").setAttribute("aria-pressed", String(queuedDelivery !== undefined));
    $("cancel").textContent =
        showing || raising
            ? "Return"
            : returnGate
                ? "Back to gate"
                : mode || street
                    ? "Cancel"
                    : "Done";
    $("traffic").textContent = traffic ? "Close-up" : "Traffic";
    if (cue)
        for (const key of Object.keys(visible))
            visible[key] = key === "cancel" || key === cue.action;
    for (const [id, v] of Object.entries(visible)) {
        const button = $(id);
        if (button.hidden !== !v)
            button.hidden = !v;
    }
    $("masonry").disabled = !s.stone || !!bus.pending;
    $("hall").disabled = s.sites.some((h) => h.kind === "hall");
    $("more").disabled = length >= 7;
    $("less").disabled = length === 1;
    $("trace").textContent = trace ? "Straight wall" : "Trace";
    $("trace").title = trace
        ? "Discard the traced path and place a straight wall"
        : "Join posts to draw a wall around corners";
    $("inspect").textContent = priorView
        ? "Return"
        : h?.kind === "mill"
            ? "Hoists"
            : "Inspect";
    $("inspect").setAttribute("aria-pressed", String(!!priorView));
    $("fill").setAttribute("aria-pressed", String(filling));
    $("fill").textContent = filling ? "Stop fill" : "Fill area";
    $("fill").title = filling
        ? "Cancel area selection"
        : mode === "home"
            ? "Fill empty plots with mixed cottages"
            : "Fill empty plots with crofts";
    $("rotate").disabled = filling || !!frontier;
    $("design").disabled = filling;
    $("undo").disabled = !(corner ||
        street?.length ||
        trace?.canUndo ||
        layout?.canUndo);
    $("boundary").disabled = filling || !layout?.draft.lots.length;
    $("boundary").setAttribute("aria-pressed", String(!!layout?.draft.enclosed));
    $("boundary").textContent = layout?.draft.enclosed ? "Walled ✓" : "Enclose";
    $("boundary").title = layout?.draft.enclosed
        ? "Remove planned walls"
        : toolNotes.boundary;
    $("gates").disabled = !trace?.draft.sections.length;
    $("gates").setAttribute("aria-pressed", String(!!trace?.gates));
    $("gates").textContent = trace?.gates ? "Posts" : "Gates";
    $("enclose").textContent = district ? "Straight wall" : "Enclose";
    $("design").textContent =
        mode === "farm"
            ? layout
                ? "Crop"
                : "Crop · " + grains[crop]
            : layout
                ? "Style"
                : mode === "gate"
                    ? bellGate
                        ? "Design · Bell"
                        : "Design · Oak"
                    : mode === "market"
                        ? "Cloth · " + canopies[paint]
                        : "Design · " + designs[paint];
    $("place").disabled =
        filling ||
            !list.length ||
            !!why ||
            !!bus.pending ||
            !!(district && !district.b);
    $("place").title = toolNotes.place;
    $("place").textContent =
        (placing() ? "Build here" : "Build") +
            (count > 1 ? (layout ? " " : " × ") + count : "");
    if (street) {
        if (streetQuote?.revision !== s.revision || streetQuote.next !== s.next)
            streetQuote = streetPlan(s, street, wide);
        const q = streetQuote;
        $("place").disabled =
            !!q.error || !q.cost || s.coins < q.cost || !!bus.pending;
        $("place").textContent = "Pave now · " + crowns(q.cost);
        $("place").title =
            "Spend " +
                crowns(q.cost) +
                " now to pave " +
                q.cells.length +
                (wide ? " m²" : " m") +
                ". Paving also works while paused.";
    }
    $("toggle").textContent = h?.closing
        ? "Keep open"
        : h?.open
            ? "Close gate"
            : "Open gate";
    $("weather").disabled = !!bus.pending;
    if (visible.staff)
        $("staff").textContent =
            s.workers.find((w) => w.post === selected)?.name ?? "Staff";
    $("toggle").disabled = !!bus.pending;
    $("cross").disabled = !passage || !!bus.pending;
    $("cross").textContent = !passage
        ? "No passage"
        : passage.length > 3
            ? "Send around"
            : "Send through";
    $("cross").title = passage
        ? "Send the nearest available worker to the other side"
        : "Open a gate or breach a wall first";
    $("harvestPlan").textContent =
        millGoal(s) === null
            ? "Harvest"
            : millGoal(s) === 0
                ? "Paused"
                : "Target · " + millGoal(s);
    $("reserveGrain").textContent = s.reserveGrain
        ? "End reserve"
        : s.frost
            ? "Save 4 for arrivals"
            : "Reserve " + arrivalGrain + " grain";
    $("reserveGrain").disabled = !!bus.pending;
    $("cart").disabled = s.coins < cartCost || !!bus.pending;
    $("cart").textContent = "Handcart · " + cartCost + " crowns";
    $("bakehouse").disabled = s.coins < ovenCost || !!bus.pending;
    $("bakehouse").textContent = "Bakehouse · " + ovenCost + " crowns";
    $("tradeRoute").textContent = h?.exporting
        ? "Trade locally"
        : "Export for " + crowns(h?.bakery === "ready" ? breadExport : 7);
    if (visible.tradeRoute)
        $("tradeRoute").title = h?.exporting
            ? "Sell at the local counter without the journey to the bridge"
            : "Collect payment on the return trip" +
                (h?.charter !== undefined ? " · Pauses the local bonus" : "");
    $("square").textContent = "Square · " + (court?.cost ?? 0) + " crowns";
    $("square").disabled = !court || s.coins < court.cost || !!bus.pending;
    $("pave").textContent = "Pave to mill · " + crowns(quote?.cost ?? 0);
    $("pave").title =
        "Spend " + crowns(quote?.cost ?? 0) + " now to pave the road to the mill.";
    $("pave").disabled = !quote || s.coins < quote.cost;
    $("brace").disabled = !!bus.pending;
    if (visible.repair && h) {
        $("repair").textContent =
            s.frost && h.masonry
                ? s.stone
                    ? "Fix · 1 stone"
                    : h.hp < 2
                        ? "Brace to 2/3"
                        : "Need stone"
                : "Repair";
        $("repair").disabled = !!bus.pending || (!s.stone && stoneNeeded(s, h));
    }
    $("remove").textContent =
        remove && selected === remove ? "Confirm removal" : "Remove";
    $("save").disabled = $("load").disabled = !!bus.pending;
    const stockText = s.workers.length +
        " workers  ·  " +
        s.grain +
        " grain  ·  " +
        s.coins +
        " crowns" +
        (stoneTrade ? " · " + s.stone + " stone" : "");
    if ($("stores").textContent !== stockText)
        $("stores").textContent = stockText;
    const village = localBank();
    const vacantPlots = village
        ? plotCount(s, village) -
            s.sites.filter((h) => !edge(h) && bankAt(h) === village).length
        : 0;
    $("status").textContent =
        now < until
            ? message
            : mode
                ? why || labels[mode] + " · " + about[mode]
                : h
                    ? (h.masonry ? "Stone " : "") +
                        (h.belfry && !h.masonry ? "Bell gate" : labels[h.kind]) +
                        " · " +
                        (!complete(h)
                            ? Math.floor((h.work / 60) * 100) + "% built"
                            : !h.hp
                                ? "Breached"
                                : h.hp < strength(h)
                                    ? "Damaged" +
                                        (h.kind === "gate"
                                            ? h.open
                                                ? " · Open"
                                                : " · Closed"
                                            : "")
                                    : h.kind === "gate"
                                        ? h.open
                                            ? "Open"
                                            : "Closed"
                                        : "Complete")
                    : blocked.length
                        ? blocked.length + " waiting for access"
                        : jobs.length
                            ? jobs.length +
                                (jobs.length === 1 ? " building" : " buildings") +
                                (builders ? " underway" : " waiting for a worker") +
                                (held ? " · " + held + " held" : "")
                            : village
                                ? village.name +
                                    " · " +
                                    vacantPlots +
                                    (vacantPlots === 1 ? " plot free" : " plots free")
                                : "Choose something to build";
    $("hint").textContent = mode
        ? finger
            ? "Tap another lot to move · Tap the plan to build"
            : "Click a free plot to build · Shift-click to keep building" +
                (mode === "farm" ? "" : " · R to turn")
        : blocked.length
            ? "Open a gate or clear a route"
            : barrier
                ? "Storm damages this section"
                : active.length
                    ? active
                        .map((w) => w.name + " · " + activity(w))
                        .slice(0, 3)
                        .join(" / ")
                    : navigator.maxTouchPoints
                        ? "Drag to pan · pinch to zoom · slide two fingers to turn"
                        : "Drag to pan · right drag to turn · scroll to zoom";
    if (waitingStone && !mode && !h && !blocked.length && !follow && !builders)
        $("hint").textContent = s.sites.some((a) => a.kind === "quarry")
            ? "Waiting for stone · check quarry access"
            : "Build a quarry to supply your wall crew";
    const separated = s.workers.filter((w) => isolated(s, w)).length;
    $("stores").classList.toggle("cutOff", separated > 0);
    if (separated && !mode && !street && !h && !follow && now >= until)
        $("hint").textContent =
            separated +
                (separated === 1 ? " worker" : " workers") +
                " cut off · tap worker count to find a route";
    $("hint").classList.toggle("access", !!separated && !mode && !h && !follow && !street);
    $("toggle").classList.remove("risk");
    if (h && actions) {
        const tester = active.find((w) => w.job === h.id);
        const path = !passage
            ? "Sealed section"
            : passage.length === 3
                ? "Direct passage"
                : passage.length - 1 + " m around";
        const help = tester
            ? tester.name + " · " + tester.phase
            : !passage
                ? "Open a gate or breach a section"
                : passage.length > 3
                    ? "Send a worker on the detour"
                    : "Send a worker across";
        if (s.frost) {
            const field = winterFields(s).find((c) => windbreak(s, c) === h);
            const hits = field ? blowsLeft(s, field) : 0;
            $("hint").textContent = field
                ? (bankAt(field)?.name ?? "Oakmoot") +
                    " croft · " +
                    (!sheltered(s, field)
                        ? "Exposed to frost"
                        : hits >= h.hp
                            ? "At risk from " +
                                hits +
                                (hits === 1 ? " more storm" : " more storms")
                            : "Safe to thaw")
                : path;
        }
        else
            $("hint").textContent = path + " · " + help;
        if (gateChange) {
            const { closing, sites, bridge, detour } = gateChange;
            const workers = gateChange.workers();
            const summary = [
                workers.length === 1
                    ? workers[0].name
                    : workers.length
                        ? workers.length + " workers"
                        : "",
                sites.length === 1
                    ? labels[sites[0].kind]
                    : sites.length
                        ? sites.length + " sites"
                        : "",
                bridge ? "Bridge" : "",
            ]
                .filter(Boolean)
                .join(" · ");
            const hint = $("hint");
            const through = closing ? gateCrew(s, h) : [];
            const who = through.length > 1 ? through.length + " workers" : through[0]?.name;
            if (h.closing) {
                hint.textContent =
                    "Closing after " +
                        who +
                        (summary
                            ? " · Cuts off " + summary
                            : " · Waiting for the passage to clear");
            }
            else if (summary) {
                hint.textContent = (closing ? "Cuts off " : "Reconnects ") + summary;
                $("toggle").classList.toggle("risk", closing);
            }
            else if (detour && closing)
                hint.textContent =
                    "Closing adds a detour · " + (detour.length - 1) + " m around";
            else if (!detour && closing)
                hint.textContent = "Closing seals this passage";
            if (now >= until && closing && through.length) {
                $("status").textContent += h.closing
                    ? " · Closing queued"
                    : " · Closes after " + who;
            }
            else if (tester && now >= until)
                $("status").textContent += " · " + tester.name;
            hint.classList.add("access");
        }
    }
    if (h && !complete(h) && now >= until) {
        const crew = s.workers.find((w) => w.job === h.id && w.phase !== "Clearing");
        const action = h.bakery === "building"
            ? "Building bakehouse"
            : h.bracing
                ? "Timber brace"
                : h.upgrade
                    ? "Laying stone"
                    : h.fittingGate
                        ? "Fitting gate"
                        : h.repair
                            ? "Repairing"
                            : h.lodge
                                ? "Guild lodge"
                                : labels[h.kind];
        const state = h.schedule === "Hold"
            ? "On hold"
            : !reachable(s, h) && !h.work
                ? "No route to mill"
                : crew
                    ? crew.name + " · " + crew.phase
                    : h.schedule === "Next"
                        ? "Next available crew"
                        : "Waiting for crew";
        $("status").textContent =
            action +
                " · " +
                state +
                (h.work ? " · " + Math.floor((h.work / 60) * 100) + "%" : "");
        $("hint").textContent =
            h.schedule === "Hold"
                ? "Projects · choose Normal or Next to resume"
                : h.work
                    ? h.kind === "farm"
                        ? "Preparing the field"
                        : h.kind === "home"
                            ? h.work < 8
                                ? "Laying foundations"
                                : h.work < 19
                                    ? "Framing the walls"
                                    : h.work < 37
                                        ? "Raising roof trusses"
                                        : "Fitting tiles and joinery"
                            : "Scaffolding comes down as work finishes"
                    : !reachable(s, h)
                        ? "Open a gate or clear a route"
                        : h.upgrade
                            ? "Reserved one load at the mill · access stays unchanged"
                            : "White flag · queued / Gold · fetching timber / Green · unloading";
    }
    if (h && complete(h) && now >= until) {
        const courier = s.workers.find((w) => w.job === h.id);
        if (h.masonry)
            $("status").textContent += " · " + h.hp + "/3";
        if (h.kind === "mill") {
            const beds = capacity(s);
            const wait = Math.ceil((arrivalTicks - (s.tick % arrivalTicks)) / hz);
            const forecast = s.workers.length >= beds
                ? s.workers.length >= (guild(s) ? guildLimit(s) : 10)
                    ? "Crew limit reached"
                    : "No free beds"
                : s.grain < arrivalGrain
                    ? arrivalGrain - s.grain + " more grain needed"
                    : s.siege?.tide &&
                        s.siege.tide.passengers.length < 2 &&
                        s.workers.length >= 7
                        ? "Two beds reserved for the ferry"
                        : "Next arrival in " + wait + "s";
            $("status").textContent =
                "Mill · " +
                    s.grain +
                    (priorView
                        ? " grain stored"
                        : " grain · " + marketGrain(s) + " for trade") +
                    (!priorView && s.sites.some((p) => p.cart)
                        ? " · " + s.workers.filter(unloading).length + "/3 bays busy"
                        : "");
            $("hint").textContent =
                forecast +
                    " · " +
                    (s.reserveGrain ? "Saving 4 for arrivals" : "4 grain per new worker");
        }
        if (h.kind === "quarry") {
            const remaining = Math.ceil((h.ready - s.tick) / hz);
            $("status").textContent =
                (uplandAt(h) === ledge ? "Slate quarry · " : "Quarry · ") +
                    (courier
                        ? courier.phase === "Cutting stone"
                            ? courier.time < 15
                                ? "Lifting block"
                                : courier.time < 36
                                    ? "Turning crane"
                                    : "Lowering block"
                            : courier.phase
                        : cold(s)
                            ? "Closed for winter"
                            : !cutsLeft(s, h)
                                ? "Worked out · Fresh stone at thaw"
                                : s.stone >= stoneTarget
                                    ? "Mill stocked"
                                    : remaining > 0
                                        ? "Ready in " + remaining + "s"
                                        : "Awaiting crew") +
                    " · " +
                    h.output +
                    " delivered";
        }
        if (h.kind === "wood") {
            const remaining = Math.ceil((h.ready - s.tick) / hz);
            const held = reserved(s, h);
            $("status").textContent =
                "Woodyard · " +
                    h.stock +
                    "/4 bundles · " +
                    (courier?.phase === "Cutting poles"
                        ? "Binding " +
                            Math.min(3, 1 + Math.floor(Math.max(0, courier.time - 1) / 14)) +
                            "/3"
                        : held
                            ? held + " reserved"
                            : courier
                                ? courier.phase
                                : h.stock > 1
                                    ? "Stocked"
                                    : remaining > 0
                                        ? "Regrows in " + remaining + "s"
                                        : "Ready to cut");
        }
        if (h.kind === "farm") {
            const remaining = Math.ceil((h.ready - s.tick) / hz);
            $("status").textContent =
                (uplandAt(h) === spring ? "Spring croft · " : "Croft · ") +
                    grains[h.crop ?? 0] +
                    " · " +
                    (courier
                        ? courier.name + " · " + activity(courier)
                        : !canReap(s, h)
                            ? !summerCrops(s, h)
                                ? "Summer crop cut"
                                : frozenReason(s, h)
                            : remaining > 0
                                ? s.siege?.tide && wetPlot(s.siege.tide, h)
                                    ? "Flooded · Growth paused"
                                    : "Ripe in " + remaining + "s"
                                : ovenFor(s, h)
                                    ? "Ready for village oven"
                                    : s.grainTarget === 0
                                        ? "Harvest paused"
                                        : !harvestOpen(s)
                                            ? "Target covered"
                                            : "Ready for harvest") +
                    " · " +
                    h.output +
                    " grain delivered";
        }
        if (h.kind === "market")
            $("status").textContent =
                (h.bakery === "ready"
                    ? "Bakehouse · "
                    : h.bakery === "ordered"
                        ? "Bakehouse queued · "
                        : "Market · ") +
                    (courier
                        ? courier.name +
                            " · " +
                            courier.phase +
                            (courier.phase === "Baking"
                                ? " " + Math.floor((courier.time * 100) / bakeTicks) + "%"
                                : "")
                        : h.receipt !== undefined
                            ? "Sold 2 grain for " + receiptPrice(h) + " crowns"
                            : s.grain < 2
                                ? "Awaiting grain"
                                : !recoveryTrade(s)
                                    ? "Buyers return at harvest"
                                    : marketGrain(s) < 2
                                        ? "Mill reserve"
                                        : "Open") +
                    " · " +
                    h.output +
                    " crowns earned";
    }
    if (h && h.kind !== "mill" && !edge(h) && complete(h))
        $("hint").textContent = !quote
            ? "Disconnected · open a route to the mill"
            : !quote.cost
                ? "Paved road to the mill"
                : s.coins < quote.cost
                    ? "Trade grain at the market to pave this route"
                    : "Paved routes cut travel time by 40%";
    $("hint").classList.toggle("residents", h?.kind === "home" && complete(h));
    $("household").hidden = !(h?.kind === "home" &&
        complete(h) &&
        occupied(s, h.id));
    if (h?.kind === "home" && complete(h)) {
        const residents = s.workers.filter((w) => w.home === h.id);
        if (now >= until)
            $("status").textContent =
                (h.lodge
                    ? guild(s) && reachable(s, h)
                        ? "Guild lodge · +2 crew · "
                        : "Guild lodge · Inactive · "
                    : "Cottage · Complete · ") +
                    designs[h.paint & 3] +
                    " · " +
                    residents.length +
                    "/2 beds";
        if (rearView)
            residents.reverse();
        for (const i of [0, 1]) {
            const w = residents[i], btn = $("resident" + i);
            btn.hidden = !w;
            if (!w || btn.dataset.worker === String(w.id))
                continue;
            btn.dataset.worker = String(w.id);
            btn.title = "Follow " + w.name;
            btn.setAttribute("aria-label", btn.title);
            btn.querySelector("img").src = portraits[w.id - 1];
            btn.style.borderBottom =
                "3px solid #" + dyes[w.id - 1].toString(16).padStart(6, "0");
            btn.onclick = () => track(w.id);
        }
        const lane = rearView ? "Front door" : "Back lane";
        if ($("laneView").textContent !== lane)
            $("laneView").textContent = lane;
        const household = residents.map((w) => w.name).join(" & ") || "Vacant";
        $("hint").textContent = resident
            ? "Vacant · " + resident.name + " can move from cottage #" + resident.home
            : household +
                " · " +
                (!quote
                    ? "No route to the mill"
                    : quote.cost
                        ? "Pave to shorten walks"
                        : "Paved road to the mill");
    }
    if (h?.kind === "farm" && complete(h) && pasture(s, h)) {
        $("hint").textContent =
            s.frost.flock.mode === "milk" ? "Milk for supper" : "Cheese for market";
    }
    else if (h?.kind === "farm" && complete(h) && quote) {
        const farmer = s.workers.find((w) => w.job === h.id);
        $("hint").textContent =
            (h.cart
                ? farmer && !farmer.cart && farmer.phase !== "Fetching cart"
                    ? "Handcart next trip"
                    : "Handcart · " + cartLoad + " grain per trip"
                : "Handcart doubles harvests to " + cartLoad + " grain") +
                (!quote.cost ? " · Paved road to the mill" : "");
    }
    const activeCharter = h?.charter !== undefined && !!premium(s, h);
    if (visible.charter)
        $("charter").textContent =
            h?.charter === undefined
                ? "Sales +1"
                : activeCharter && !h.exporting
                    ? "Charter +1"
                    : "Bonus paused";
    if (h?.kind === "market" && complete(h) && quote) {
        const carrier = s.workers.find((w) => w.job === h.id);
        if (carrier?.blocked)
            $("hint").textContent = "Courier stranded · open a gate to the bridge";
        else if (h.bakery === "ordered")
            $("hint").textContent = carrier
                ? "Finish this trade, then bring timber for the oven"
                : "Crews will bring timber for the oven";
        else if (h.bakery === "ready")
            $("hint").textContent = h.exporting
                ? bridgeOpen(s)
                    ? "Bread export · 2 grain for " + breadExport + " crowns on return"
                    : "River route cut off · open a gate"
                : "Fresh bread · 2 grain for " +
                    localPrice(s, h) +
                    " crowns · export for " +
                    breadExport;
        else if (h.exporting)
            $("hint").textContent = bridgeOpen(s)
                ? "River trade · 2 grain for 7 crowns on return"
                : "River route cut off · open a gate";
        else
            $("hint").textContent =
                "Local trade · " + localPrice(s, h) + " crowns per load · export for 7";
        if (h.charter !== undefined &&
            !h.exporting &&
            !carrier?.blocked &&
            h.bakery !== "ordered") {
            const bonus = Number(activeCharter);
            $("hint").textContent =
                (bonus ? "Bonus +1" : "Bonus paused") +
                    " · " +
                    (localPrice(s, h) + bonus) +
                    " crowns per local sale";
        }
        if (!quote.cost)
            $("hint").textContent += " · Paved road to the mill";
    }
    if (h?.request && now >= until)
        $("status").textContent +=
            " · " +
                (h.schedule === "Hold"
                    ? "On hold"
                    : stoneNeeded(s, h) && !s.stone
                        ? "Waiting for stone"
                        : h.request + " queued");
    if (district && now >= until) {
        const design = ring();
        $("status").textContent = !district.a
            ? "Tap the first corner plot"
            : !district.b
                ? "Tap the opposite plot · repeat for one lot"
                : !list.length
                    ? "Perimeter already occupied"
                    : list.length -
                        (design?.gate ? 1 : 0) +
                        " walls · " +
                        (design?.gate ? "1 new gate" : "existing gate") +
                        (design?.existing.length
                            ? " · " + design.existing.length + " reused"
                            : "");
        $("hint").textContent = !district.b
            ? "The wall follows the outer edges of the selected plots"
            : !list.length
                ? "Redraw or select a wall to fit a gate"
                : "Tap an edge for the gold gate · Redraw sets new corners";
    }
    if (trace) {
        const { sections, nodes } = trace.draft;
        const reused = sections.length - list.length;
        const gates = list.filter((a) => a.kind === "gate").length;
        const walls = list.length - gates;
        const summary = walls +
            (walls === 1 ? " wall · " : " walls · ") +
            gates +
            " " +
            (gates === 1 ? "gate" : "gates") +
            (reused ? " · " + reused + " reused" : "");
        const key = s.revision + "/" + s.next + "/" + link?.id + "/" + JSON.stringify(list);
        if (key !== forecastKey) {
            forecastKey = key;
            impact = list.length ? accessLoss(s, list) : { lots: 0, bridge: false };
            bedWarning = "";
            if (impact.lots) {
                const before = capacity(forecastTown(s));
                const after = capacity(forecastTown(s, list));
                if (after < before)
                    bedWarning = "Connected beds " + before + " → " + after;
            }
        }
        const lostPlots = impact.lots
            ? impact.lots + " " + (impact.lots === 1 ? "lot" : "lots") + " cut off"
            : "";
        const warning = [
            bedWarning || lostPlots,
            impact.bridge ? "Bridge cut off" : "",
        ]
            .filter(Boolean)
            .join(" · ");
        if (now >= until)
            $("status").textContent =
                warning ||
                    (!nodes.length
                        ? "Tap a post to start your wall"
                        : !sections.length
                            ? "Tap the next post"
                            : summary);
        if (!list.length && reused && now >= until)
            $("status").textContent = "All sections already exist";
        $("hint").textContent = trace.gates
            ? warning
                ? (bedWarning ? lostPlots : summary) + " · Tap a section to add a gate"
                : "Tap a section to switch wall and gate · Gold marks gates"
            : closed(trace.draft)
                ? "Loop complete · Choose Gates to edit entrances"
                : "Tap corners in order · Return to the first post to close";
    }
    if (h?.fittingGate && now >= until)
        $("status").textContent =
            "Fitting gate · " + Math.floor((h.work / 60) * 100) + "%";
    if (mode === "hall")
        $("hint").textContent =
            "Assign crew priorities and raise the worker limit to 16";
    if (h?.kind === "hall" && guild(s))
        $("hint").textContent =
            connectedBeds(s) +
                " connected beds · Crew limit " +
                guildLimit(s) +
                " · +2 per outpost or lodge";
    if (h && complete(h) && outpost(h) && quote)
        $("hint").textContent =
            outpost(h).name +
                " · Half the wait · " +
                (guild(s) ? "+2 crew limit" : "Build a guildhall for +2 crew limit");
    if (follow && now >= until) {
        const w = s.workers.find((w) => w.id === follow);
        const crossing = s.crossings?.find((c) => c.builder === w.id);
        const roof = s.frost?.roofs?.find((c) => c.builder === w.id);
        const provisions = s.frost?.runs.find((r) => r.worker === w.id);
        const roadWorksite = s.riverRoad?.builder === w.id ? s.riverRoad : undefined;
        const woodland = s.clearings?.find((c) => c.builder === w.id);
        const cutOff = isolated(s, w);
        const job = s.sites.find((h) => h.id === w.job);
        const cargo = w.bread
            ? "Fresh bread"
            : w.cargo
                ? w.cargo +
                    " grain" +
                    (provisions?.pony ? " with Bracken" : w.cart ? " by cart" : "")
                : w.cart
                    ? "Empty cart"
                    : w.payment
                        ? w.payment + " crowns"
                        : w.stone
                            ? provisions?.slate
                                ? "Masons’ stone"
                                : "Cut stone"
                            : w.timber
                                ? "Timber"
                                : "";
        $("status").textContent =
            w.name +
                " · " +
                (cutOff
                    ? "Cut off from mill"
                    : w.blocked
                        ? "Waiting for access"
                        : activity(w));
        $("hint").textContent = [
            trip && w.path.length && destination(w)
                ? destination(w)
                : provisions
                    ? provisions.returning
                        ? "Bracken → Mill"
                        : provisions.to
                            ? villageNames[provisions.from ?? 0] +
                                " → " +
                                [villageNames[provisions.to], porterWay(s, provisions)]
                                    .filter(Boolean)
                                    .join(" · ")
                            : "Toll bridge → Mill"
                    : roof
                        ? banks.find((b) => b.x === roof.span)?.name +
                            " roof · " +
                            Math.floor((100 * roof.work) / spanLength) +
                            "%"
                        : roadWorksite
                            ? "North road · " +
                                Math.floor((100 * roadWorksite.work) / roadWork) +
                                "%"
                            : woodland
                                ? banks.find((b) => b.center === woodland.center)?.name +
                                    " woodland · " +
                                    Math.floor((100 * woodland.work) / clearingWork) +
                                    "%"
                                : crossing
                                    ? banks.find((b) => b.x === crossing.x)?.name +
                                        " bridge · " +
                                        Math.floor((100 * crossing.work) / spanLength) +
                                        "%"
                                    : job
                                        ? job.bakery === "ready"
                                            ? "Bakehouse"
                                            : job.lodge
                                                ? "Guild lodge"
                                                : labels[job.kind]
                                        : !residence(s, w)
                                            ? "Needs a bed"
                                            : w.phase === "At home" || w.phase === "Going home"
                                                ? w.id === 1
                                                    ? "Mill"
                                                    : residence(s, w).lodge
                                                        ? "Guild lodge"
                                                        : designs[residence(s, w).paint & 3]
                                                : "",
            cargo,
            cutOff
                ? "Find route to reconnect"
                : w.blocked
                    ? "Open a route"
                    : tracking
                        ? trip
                            ? w.path.length
                                ? w.path.length + " m left"
                                : "At stop"
                            : "Following · drag to pan"
                        : "Camera free",
        ]
            .filter(Boolean)
            .join(" · ");
    }
    if (watching && now >= until) {
        const { comparison: t, receipt } = watching;
        $("hint").textContent =
            receipt ??
                t.goal +
                    " · " +
                    (t.closed.state === "arrived"
                        ? "Expected " + seconds(t.closed.ticks)
                        : "Watching route");
        $("hint").classList.add("access");
    }
    $("status").parentElement.classList.toggle("earned", !!showing?.finished);
    if (queuedDelivery !== undefined && now >= until) {
        $("hint").classList.add("access");
        $("hint").textContent =
            h?.kind === "farm" ? harvestWait(s, h) : waiting(s, queuedDelivery);
    }
    passageMap.show(s, showing?.trip instanceof Harvest ? showing.trip : undefined, !!showing?.finished);
    if (showing && now >= until) {
        $("hint").classList.add("access");
        const carrier = s.workers.find((w) => w.id === showing.trip.worker);
        const deliveryTrip = showing.trip;
        if (deliveryTrip instanceof Harvest) {
            const { title, detail } = deliveryTrip.caption(carrier, !!showing.finished);
            $("status").textContent = title;
            $("hint").textContent = detail;
        }
        else {
            const shop = s.sites.find((h) => h.id === deliveryTrip.market);
            const price = shop
                ? showing.finished
                    ? shop.output - deliveryTrip.output
                    : localPrice(s, shop) + premium(s, shop)
                : 3;
            $("status").textContent =
                carrier.name +
                    (showing.finished
                        ? " · +" + price + " crowns"
                        : carrier.phase === "Trading"
                            ? " · At the counter"
                            : " · Mill to market");
            $("hint").textContent = showing.finished
                ? "2 grain sold · " + s.coins + " crowns in town"
                : "2 grain for " +
                    price +
                    " crowns · " +
                    (shop && northernBonus(s, shop)
                        ? "3 base + 3 Eastmere" + (premium(s, shop) ? " + 1 charter" : "")
                        : speed + "×");
        }
    }
    if (layout && mode) {
        const key = s.revision + "/" + s.next + "/" + JSON.stringify(list);
        if (key !== layoutKey) {
            layoutKey = key;
            const predicted = withLink(s, link);
            report = layoutReport(predicted, list);
            planLanes = survey(predicted, list);
            impact =
                list.length && layout.draft.enclosed
                    ? accessLoss(predicted, list)
                    : { lots: 0, bridge: false };
        }
        const n = layout.draft.lots.length;
        const brush = mode === "home"
            ? designs[paint] + " · " + ["South", "West", "North", "East"][facing]
            : mode === "market"
                ? canopies[paint] + " · " + ["South", "West", "North", "East"][facing]
                : mode === "farm"
                    ? grains[crop]
                    : labels[mode];
        const gateCount = list.filter((p) => p.kind === "gate").length + Number(!!link);
        const status = [
            annex ? annex.name + " district" : "",
            editGates
                ? "Gate"
                : annex && (mode === "market" || mode === "home")
                    ? "Facing " + ["south", "west", "north", "east"][facing]
                    : brush,
            n + " " + (n === 1 ? "plot" : "plots"),
            report?.walls ? report.walls + " walls" : "",
            gateCount ? gateCount + (gateCount === 1 ? " gate" : " gates") : "",
        ]
            .filter(Boolean)
            .join(" · ");
        const risk = [
            report?.cut.length ? report.cut.length + " unreachable" : "",
            impact.lots ? impact.lots + " lots cut off" : "",
            impact.bridge ? "Bridge cut off" : "",
        ]
            .filter(Boolean)
            .join(" · ");
        if (now >= until)
            $("status").textContent = why || risk || status;
        $("hint").textContent = risk
            ? status
            : !n
                ? "Tap empty plots to plan · switch buildings below"
                : layout.draft.enclosed
                    ? editGates
                        ? "Tap a wall to fit a gate · tap again to cancel"
                        : link
                            ? "Fit gate #" +
                                link.id +
                                " · " +
                                count +
                                " timber runs · Gate to edit"
                            : "Tap a wall to move the first gate · Gate adds more"
                    : "Tap again to remove · switch buildings to replace · Enclose adds walls";
    }
    if (founding &&
        !editGates &&
        layout?.draft === founding &&
        now >= until &&
        !filling &&
        mode === "market" &&
        facing === 1 &&
        paint === 2) {
        $("status").textContent = "Market quarter · 8 plots · 1 gate";
        $("hint").textContent = gateStart
            ? "8 plots · 9 new walls · keep the mill gate"
            : "3 crofts · 2 cottages · 2 markets · yard · 11 walls";
    }
    if (street && streetQuote) {
        const { cells, cost, shared, error, plazas } = streetQuote;
        $("wide").setAttribute("aria-pressed", String(wide));
        $("plaza").setAttribute("aria-pressed", String(plazaBrush));
        if (now >= until)
            $("status").textContent =
                error ||
                    (plazaBrush
                        ? "Tap an empty plot for a plaza"
                        : !street.length
                            ? wide
                                ? "Wide street · start at the mill"
                                : "Streets · start at the mill"
                            : (plazas.length
                                ? plazas.length +
                                    (plazas.length === 1 ? " plaza · " : " plazas · ")
                                : "") +
                                cells.length +
                                (wide ? " m² new" : " m new") +
                                (shared.length
                                    ? " · " + shared.length + (wide ? " m² paved" : " m paved")
                                    : "") +
                                " · " +
                                cost +
                                (cost === 1 ? " crown" : " crowns"));
        $("hint").textContent = error
            ? "Undo to redraw this street"
            : plazaBrush
                ? "21 m of paving · 1 extra crown for mosaic"
                : !street.length
                    ? wide
                        ? "Up to 3 m across · 1 crown per 3 m²"
                        : "Tap buildings or ground · 1 crown per 3 m"
                    : street.at(-1)?.loop && s.coins >= cost
                        ? "Loop back to the mill · Undo removes the return"
                        : s.coins < cost
                            ? "Earn " +
                                (cost - s.coins) +
                                " more at a market · Undo shortens the route"
                            : wide
                                ? streetQuote.narrow.length
                                    ? "Copper dots mark narrow spots · mint is already paved"
                                    : "3 m across · gold is new · mint is free"
                                : "Tap the line to branch · gold is new · mint is free";
    }
    // Hovering over a building explains it before you choose.
    if (described && now >= until && !mode && !$(described).hidden) {
        $("status").textContent = labels[described];
        $("hint").textContent = $(described).disabled
            ? "One guildhall is enough for the valley"
            : about[described];
    }
    const tide = s.siege?.tide;
    if (tide &&
        mode === "farm" &&
        list.length &&
        !why &&
        s.tick < ebb &&
        !layout) {
        const p = list[0];
        $("status").textContent =
            p.z > 0
                ? "Croft · High ground · Safe from flood"
                : shelteredPlot(s, p)
                    ? "Croft · Protected by river defences"
                    : "Low croft · Flood stops new growth";
    }
    if (tide && h?.kind === "farm" && !mode && wetPlot(tide, h))
        $("hint").textContent = "Flooded · New growth waits for drainage";
    if (tide && h?.kind === "gate" && complete(h) && h.hp && !mode && sluice(h)) {
        $("status").textContent =
            (h.x === 0 ? "East" : "West") +
                " sluice #" +
                h.id +
                (h.closing ? " · Closing" : h.open ? " · Open" : " · Shut");
        $("hint").textContent =
            s.tick >= ebb
                ? "Flood over · Close to slow raiders"
                : h.open
                    ? "Close to drain crops · Lose 1 crown per 8s of flood"
                    : "Open to earn 1 crown per 8s · Crops risk flooding";
    }
    if (h && bankAt(h) && complete(h) && !mode && now >= until) {
        const b = bankAt(h);
        if (!showing &&
            queuedDelivery === undefined &&
            h.kind === b.trade &&
            (h.kind !== "market" || !h.exporting)) {
            $("hint").classList.add("access");
            $("hint").textContent = !reachable(s, h)
                ? "Route blocked · Reopen the road to the mill"
                : !northernBonus(s, h)
                    ? "Settle a cottage here · " + b.benefit
                    : h.kind === "farm"
                        ? (h.cart ? cartLoad : 3) + " grain + 3 Alderbank per harvest"
                        : localPrice(s, h) -
                            3 +
                            " base + 3 Eastmere" +
                            (activeCharter ? " + 1 charter" : "") +
                            " · " +
                            (localPrice(s, h) + Number(activeCharter)) +
                            " crowns per sale";
        }
    }
    if (frontier && !why && now >= until) {
        const accessible = reachable(s, plannedSite(0, list[0]));
        const seconds = recoveryTicks(frontier, s) / hz;
        const material = frontier.kind === "wood" ? "Timber" : "Stone";
        $("status").textContent =
            frontier.name +
                (accessible
                    ? ` · ${material} replenishes in ${seconds}s instead of ${seconds * 2}s`
                    : " · Route blocked · Open a gate");
        $("hint").textContent =
            s.frost && s.frost.summer !== "rebuild" && frontier.kind === "quarry"
                ? cutsLeft(s, frontier) +
                    " blocks left here this year · 2 per year in town"
                : "Longer haul · +2 crew limit with a guildhall";
    }
    if (placing() && list.length === 1 && !why && now >= until) {
        const r = uplandAt(list[0]);
        if (r && r.kind === list[0].kind) {
            $("status").textContent =
                r === spring
                    ? "Spring croft · Warm water keeps crops growing"
                    : "Slate quarry · Long haul to the mill";
            $("hint").textContent =
                r === spring
                    ? "No winter wall needed · Ripens in 10s"
                    : s.frost && s.frost.summer !== "rebuild"
                        ? cutsLeft(s, list[0]) + " blocks left · 30s between harvest cuts"
                        : "Five seconds between cuts · 4 blocks in First Frost";
        }
        else if (r && !edge(list[0])) {
            $("hint").textContent =
                "This plot suits a " +
                    r.name.toLowerCase() +
                    ". You can still build here.";
        }
    }
    const tag = $("plotTag");
    tag.hidden = !placing() || !list.length;
    if (!tag.hidden) {
        const p = list[0];
        const { x, y, scale } = groundProjector()(p.x, p.z, edge(p) ? 4 : 6);
        const text = why ||
            (finger || !hover
                ? finger
                    ? "Tap plan to build"
                    : "Build here?"
                : "Click to build" + (count > 1 ? " all " + count : ""));
        if (tag.textContent !== text)
            tag.textContent = text;
        tag.toggleAttribute("data-blocked", !!why);
        const half = tag.offsetWidth / 2, side = half + 8;
        let left = Math.max(side, Math.min(innerWidth - side, x));
        let min = tag.offsetHeight + 5;
        for (const panel of upperPanels) {
            const b = panel.getBoundingClientRect();
            if (b.width && b.left < left + half && b.right > left - half)
                min = Math.max(min, b.bottom + tag.offsetHeight + 4);
        }
        const max = $("controls").getBoundingClientRect().top - 12;
        // A raid banner can cover the top of the building. Put the pointer
        // beside its footprint and keep the centre of the plan tappable.
        const feature = uplandAt(p);
        if ((y < min || !!feature) && min <= max) {
            const right = feature ? feature === ledge : x < innerWidth / 2;
            const foot = groundProjector()(p.x, p.z);
            left = Math.max(side, Math.min(innerWidth - side, foot.x +
                (right ? 1 : -1) *
                    (half + (feature ? Math.max(27, foot.scale * 3.3) : 23))));
            tag.dataset.side = right ? "right" : "left";
            tag.style.transform = `translate(-50%,-100%) translate(${left}px,${Math.min(max, Math.max(min, foot.y + tag.offsetHeight / 2))}px)`;
        }
        else {
            delete tag.dataset.side;
            tag.style.transform = `translate(-50%,-100%) translate(${left}px,${Math.min(max, y)}px)`;
        }
        if (scale <= 0 || min > max)
            tag.hidden = true;
    }
    const flat = cam.pitch > 1.2 && !localBank() && !mode && !street && !layout;
    const surveying = flat &&
        !s.siege &&
        !selected &&
        !follow &&
        !lesson &&
        !target &&
        !crossings.bank;
    const wanted = firstSteps.draw(s, !s.frost &&
        !surveying &&
        !crossings.bank &&
        !localBank() &&
        !mode &&
        !selected &&
        !lesson &&
        !layout &&
        !street &&
        !trace &&
        !district &&
        !priorView &&
        !follow &&
        !bridgeView &&
        !s.siege?.foes.length &&
        !watchGame.replaying);
    for (const k of kinds)
        $(k).toggleAttribute("data-next", k === wanted);
    $("moreWays").hidden = !visible.tour && !visible.found && !visible.visitTown;
    if ($("map").ariaPressed !== String(flat))
        $("map").ariaPressed = String(flat);
    $("anchor").hidden = !corner;
    if (corner) {
        const { x, y, scale } = groundProjector()(corner.x, corner.z);
        $("anchor").hidden = scale <= 0;
        Object.assign($("anchor").style, {
            left: x + "px",
            top: y + "px",
            width: scale * 5.6 + "px",
            height: scale * 5.6 + "px",
        });
    }
    if (filling) {
        if (now >= until)
            $("status").textContent =
                (mode === "farm" ? grains[crop] : "Mixed cottages") +
                    " · " +
                    (corner ? "Tap opposite corner" : "Tap first corner");
        $("hint").textContent = "Only empty plots · Undo removes the fill";
    }
    builderStrip.show(s, !!builders &&
        !mode &&
        !street &&
        !follow &&
        !lesson &&
        !priorView &&
        !traffic &&
        !cargoTick &&
        !bridgeView &&
        !blocked.length &&
        queuedDelivery === undefined &&
        (!selected || (!!h && !complete(h))), selected, portraits);
    if (raising && now >= until) {
        const site = s.sites.find((a) => a.id === raising.site), worker = s.workers.find((w) => w.id === raising.worker);
        $("status").textContent = raising.finished
            ? raising.kind + " complete · " + raising.name
            : raising.name + " · " + worker.phase;
        $("hint").textContent = raising.finished
            ? "Returning to town"
            : raising.kind +
                " #" +
                site.id +
                " · " +
                (site.work
                    ? Math.floor((site.work / 60) * 100) + "% built"
                    : worker.timber
                        ? "Timber on board"
                        : worker.stone
                            ? "Carrying stone"
                            : worker.source
                                ? "From the yard"
                                : "From the mill");
        $("hint").classList.add("access");
    }
    drawPins();
    const flags = priorView && !traffic && h?.kind === "gate"
        ? heraldry.read(s).filter((f) => f.gate === h)
        : [];
    $("colors").hidden = !flags.length;
    flags.forEach((flag, i) => {
        const b = $("face" + i);
        const img = b.querySelector("img");
        const pic = bannerIcons[banners.indexOf(flag.banner)];
        if (img.src !== pic)
            img.src = pic;
        const text = b.querySelector("span"), label = flag.banner + " #" + flag.market.id + (flag.active ? "" : " · Furled");
        if (text.textContent !== label)
            text.textContent = label;
        b.setAttribute("aria-pressed", String(Math.cos(cam.yaw + flag.angle) > 0.65));
        b.onclick = () => faceStandard(flag);
    });
    $("face1").hidden = flags.length !== 2;
    hoists.show(s, !!priorView && h?.kind === "mill", now);
    let labelTop = 0;
    if (priorView && h) {
        const top = Math.max(...["header", "nav"].map((t) => document.querySelector(t).getBoundingClientRect().bottom));
        const bottom = $("controls").getBoundingClientRect().top;
        const available = Math.max(70, bottom - top);
        if (traffic && wards)
            labelTop = top + 17;
        const factor = traffic ? 1 : Math.min(1, Math.max(0, (31 - cam.dist) / 6));
        const y = top +
            available *
                (traffic
                    ? 0.5
                    : h.kind === "mill"
                        ? 0.49
                        : h.kind === "gate"
                            ? 0.628
                            : 0.445);
        frameSection(innerHeight * 0.5 + (y - innerHeight * 0.5) * factor);
        if (h.kind === "mill" && target)
            target.dist = Math.max(9.8, (8.2 * innerHeight) / innerWidth, (4.45 * innerHeight) / available);
        else if (flags.length && target)
            target.dist = Math.max(10.45, (7.82 * innerHeight) / innerWidth, (5.93 * innerHeight) / available);
        else if (traffic && target) {
            const around = [h, ...(wards ?? []), ...(aroundSection ?? [])];
            const rotated = h.vertical && !wards;
            if (wards &&
                now >= until &&
                h.open &&
                !h.closing &&
                !gateCrew(s, h).length)
                $("status").textContent = "Shared gate #" + h.id + " · Open";
            const bounds = (k) => {
                const coords = around.map((p) => p[k]);
                const low = Math.min(...coords), high = Math.max(...coords);
                target[k] = (low + high) / 2;
                return high - low;
            };
            const dx = bounds("x"), dz = bounds("z");
            target.dist = Math.min(124, Math.max(19, 1.05 *
                innerHeight *
                Math.max(((rotated ? dz : dx) + 9) / innerWidth, ((rotated ? dx : dz) + 8.5) / available) +
                2));
        }
        else if (target)
            target.dist = Math.max(wards ? 11 : 14.4, (8.6 * innerHeight) / innerWidth, (7.95 * innerHeight) / available);
    }
    else if (trip && follow) {
        const top = Math.max(...["header", "nav"].map((tag) => document.querySelector(tag).getBoundingClientRect().bottom));
        const bottom = $("controls").getBoundingClientRect().top;
        frameSection((top + bottom) / 2);
        const frame = frameTrip(alternative ? [...trip.line, ...alternative.path] : trip.line, innerWidth, innerHeight, bottom - top);
        frame.yaw =
            cam.yaw +
                Math.atan2(Math.sin(frame.yaw - cam.yaw), Math.cos(frame.yaw - cam.yaw));
        target = frame;
    }
    else if (cargoTick !== undefined) {
        const load = s.freight.find((f) => f.tick === cargoTick);
        if (load && now >= until) {
            $("status").textContent =
                (load.bread ? "Fresh bread" : "Grain") +
                    (s.tick - load.tick >= 1190 ? " · East granary" : " · Eastern pass");
            $("hint").textContent = "Trade to return · Drag to leave the cart";
        }
        const arrive = approachEase((s.tick + (acc * hz) / 1000 - cargoTick - 1040) / 164);
        frameSection(innerHeight *
            ((innerHeight < 480 ? 0.29 : 0.36) +
                arrive * (innerHeight < 480 ? 0.241 : 0.216)));
    }
    else if (raising?.atSite) {
        const top = Math.max(...["header", "nav"].map((tag) => document.querySelector(tag).getBoundingClientRect().bottom));
        const bottom = $("controls").getBoundingClientRect().top;
        frameSection(top + (bottom - top) * 0.605);
    }
    else if (follow && tracking) {
        // Leave space for feet and the selection ring above the action bar.
        const paired = s.frost?.pony &&
            s.frost.runs.some((r) => r.worker === follow &&
                r.pony &&
                (r.returning || s.workers[follow - 1].cargo));
        const shift = (innerHeight < 480 ? 0.114 : 0.055) + (paired ? 0.051 : 0);
        frameSection(innerHeight *
            (0.5 - shift * Math.min(1, Math.max(0, (15 - cam.dist) / 6))));
    }
    else if (h?.kind === "home" && target && complete(h)) {
        const top = Math.max(...["header", "nav"].map((tag) => document.querySelector(tag).getBoundingClientRect().bottom));
        const bottom = $("controls").getBoundingClientRect().top;
        frameSection(top + (bottom - top) * (rearView ? 0.585 : 0.467));
    }
    else if (h?.kind === "mill" &&
        s.frost?.loft &&
        !follow &&
        !mode &&
        !showing &&
        Math.hypot(cam.x - mill.x, cam.z - mill.z) < 0.8) {
        const top = Math.max(...Array.from(upperPanels, (el) => el.getBoundingClientRect().bottom));
        const bottom = $("controls").getBoundingClientRect().top;
        frameLevel(top + (bottom - top) * 0.62, 0.85);
    }
    else if (h &&
        target &&
        uplandAt(h)?.kind === h.kind &&
        !mode &&
        !follow &&
        !showing) {
        const top = Math.max(...Array.from(upperPanels, (el) => el.getBoundingClientRect().bottom));
        const bottom = $("controls").getBoundingClientRect().top;
        const space = Math.max(80, bottom - top);
        frameLevel(top + space * 0.55, 1.08);
        target.dist = Math.max(target.dist, (innerHeight * 9.45) / space + 0.65);
    }
    else if (s.frost && !flat && !priorView && !layout && !district && !trace) {
        // Keep the point the player just visited in the visible window when
        // the tool palette changes height, including after leaving inspection.
        const top = Math.max(...["header", "nav"].map((tag) => document.querySelector(tag).getBoundingClientRect().bottom));
        const bottom = $("controls").getBoundingClientRect().top;
        const room = Math.max(60, bottom - top);
        if (target && target === passCamera) {
            const spot = passShelf(passSide(s.frost.year));
            // Frame the tabletop and the mountain approach above the building palette.
            target.dist = Math.max(12.6, (6.92 * innerHeight) / innerWidth, (7.15 * innerHeight) / room);
            frameLevel(top + room * 0.478, spot.lift + 1.42);
        }
        else if (bridgeView && target && target === sailing) {
            frameLevel(top + room * 0.51, 1.92);
            target.dist = Math.max(target.dist, (innerHeight * 7.18) / room);
        }
        else
            frameSection(top + room * 0.53);
    }
    else
        frameSection(innerHeight *
            (target && sailing === target ? (innerWidth < 600 ? 0.42 : 0.34) : 0.5));
    if (cue) {
        $("cancel").textContent = cue.action === "done" ? "Done" : "Exit tour";
        if (now >= until)
            $("status").textContent = cue.status;
        $("hint").textContent = cue.hint;
        flow.hidden = true;
        if (cue.action === "place")
            $("place").textContent = "Build gate & walls";
    }
    if (s.frost)
        winter.palette(availableStart && !lesson && !crossings.bank && !priorView && !raising);
    if (frameTown) {
        frameTown = false;
        const top = Math.max(...["header", "nav"].map((name) => document.querySelector(name).getBoundingClientRect().bottom));
        const bottom = $("controls").getBoundingClientRect().top;
        const markers = surveying
            ? [
                ...landmarks.map(({ site }) => ({ x: site.x, z: site.z })),
                ...banks
                    .filter((b) => openBank(s, b) || s.crossings?.some((c) => c.x === b.x))
                    .flatMap((b) => villagePlots(s, b)),
                { x: 18, z: 18 },
            ]
            : [];
        Object.assign(cam, townView(s, innerWidth, innerHeight, top, bottom, markers));
    }
    watchGame.draw(s, !crossings.bank &&
        s.next === 3 &&
        s.workers.length === 3 &&
        !s.stone &&
        !s.coins &&
        availableStart &&
        !surveying &&
        !lesson, h, !!s.siege &&
        now >= until &&
        availableStart &&
        !bridgeView &&
        (!jobs.length || !!s.siege?.foes.length || (s.siege?.wave ?? 0) < 2) &&
        !showing &&
        !raising &&
        cargoTick === undefined, !mode && !street && !layout && !follow && !priorView && !selected, !showing ? follow : 0, now >= until && !trip);
    updateCrossings();
    $("winterInvite").hidden =
        !visible.crossRiver || surveying || !!s.frost || !!frostEntry(s);
    if (s.frost && !mode && !follow && !street && now >= until) {
        if (!s.frost.summer && bridgeView && target === sailing && target) {
            const [state, details] = winter.dock();
            $("status").textContent = "Rye boat · " + state;
            $("hint").textContent = details;
        }
        const fair = s.frost.fair;
        if (h?.kind === "market" &&
            fair &&
            fairMarket(s, fair.to, false) === h &&
            !showing &&
            !priorView) {
            const guestsHere = guests[fair.to];
            $("status").textContent =
                villageNames[fair.to] +
                    " fair · " +
                    (cold(s) || s.frost.outcome
                        ? fairTally(fair) + " · " + fairPay(fair, s.frost) + " from guests"
                        : "Guests arrive at first snow");
            $("hint").textContent =
                !fairMarket(s, fair.to) || !villageDoor(s, fair.to)
                    ? "Fair interrupted · Reopen the road"
                    : guestsHere.name +
                        " · Spend " +
                        guestsHere.grain +
                        " extra grain per meal" +
                        (fair.masons ? " · +1 in each village for masons" : "") +
                        " · " +
                        crowns(h.output) +
                        " from stall sales";
        }
        else if (h?.kind === "home" &&
            complete(h) &&
            !rearView &&
            !showing &&
            !priorView &&
            target) {
            const i = winterVillage(h);
            if (i && villageDoor(s, i) === h) {
                const { store, fire } = s.frost.homes[i];
                const need = winterNeeds(s)[i];
                const incoming = onTheWay(s, i);
                const names = s.workers
                    .filter((w) => w.home === h.id)
                    .map((w) => w.name)
                    .join(" & ");
                $("status").textContent =
                    villageNames[i] +
                        " stores · " +
                        store +
                        "/" +
                        villageCapacity(s, i) +
                        " grain · " +
                        fire +
                        (fire === 1 ? " flame" : " flames");
                $("hint").textContent =
                    names +
                        " · " +
                        (s.frost.summer
                            ? "Village pantry"
                            : need +
                                " needed" +
                                (incoming.soon
                                    ? " · " + incoming.soon + " on time"
                                    : incoming.late
                                        ? " · " + incoming.late + " running late"
                                        : store < need
                                            ? " · Short " + (need - store)
                                            : " · Enough for supper"));
            }
        }
        else if (h?.kind === "mill" && s.frost?.loft && !priorView) {
            const people = s.frost.loft.map((id) => s.workers[id - 1].name);
            $("hint").textContent =
                (people.length ? people.join(" & ") : "Waiting for crew") +
                    " · " +
                    drying(s) +
                    "/2 drying · Target 24 frees both";
        }
        else if (h?.kind === "quarry" && complete(h)) {
            $("hint").textContent = cold(s)
                ? uplandAt(h) === ledge
                    ? "Slate ledge · 4 blocks at thaw"
                    : "Quarry opens at thaw · Timber can brace walls to 2/3"
                : s.frost.summer === "rebuild"
                    ? "Restock stone freely while rebuilding"
                    : !cutsLeft(s, h)
                        ? "Open another quarry or brace walls with timber"
                        : cutsLeft(s, h) +
                            (cutsLeft(s, h) === 1 ? " block left" : " blocks left") +
                            " this year · " +
                            Math.ceil(recoveryTicks(h, s) / hz) +
                            "s between cuts";
        }
        else if (h?.villageOven &&
            h.bakery === "ready" &&
            !showing &&
            !priorView) {
            const batch = s.workers.find((w) => w.oven === h.id);
            const i = winterVillage(h);
            $("status").textContent =
                villageNames[i] +
                    " oven · " +
                    (batch ? batch.name + " · " + activity(batch) : "Feeding neighbors");
            $("hint").textContent =
                (s.frost.homes[i].baked ?? 0) +
                    " baked · Baskets only · Trade to change";
        }
        else if (h && pasture(s, h) && !showing && !priorView) {
            $("status").textContent = "Sheep · " + flockStatus(s, h);
            $("hint").textContent =
                villageNames[winterVillage(h)] +
                    " · " +
                    (s.frost.flock.mode === "milk"
                        ? "Milk for supper"
                        : "Cheese for market") +
                    " · Use Sheep to change";
        }
        else if (h?.kind === "farm" &&
            complete(h) &&
            reachable(s, h) &&
            !showing) {
            const route = cropRoute(s, h);
            $("hint").textContent = !summerCrops(s, h)
                ? "Start harvest to grow more"
                : uplandAt(h) === spring
                    ? "Warm spring · " +
                        route.amount +
                        " to " +
                        (route.oven ? "oven" : "mill") +
                        " · No wall needed"
                    : route.oven
                        ? "Basket · " + route.amount + " to the oven · Carts serve the mill"
                        : sheltered(s, h)
                            ? (route.cart ? "Cart" : "Basket") +
                                " · " +
                                route.amount +
                                " to mill · Sheltered"
                            : cold(s)
                                ? "Frozen · Plan → Crofts to restore growth"
                                : "Exposed · Plan → Crofts for a windbreak";
        }
        else if (target &&
            target === passCamera &&
            !h &&
            !crossings.bank &&
            !s.frost.outcome) {
            const [report, details] = winter.campReport();
            $("status").textContent = report;
            $("hint").textContent = details;
        }
        else if (visible.crossRiver &&
            !h &&
            !crossings.bank &&
            !bridgeView &&
            !localBank() &&
            !jobs.length &&
            !blocked.length) {
            const report = winter.report();
            $("status").textContent = report[0];
            $("hint").textContent = report[1];
        }
    }
    if (s.frost &&
        h &&
        !mode &&
        !showing &&
        !follow &&
        now >= until &&
        bankAt(h)) {
        const title = $("status"), name = bankAt(h).name;
        if (title.textContent && !title.textContent.includes(name))
            title.textContent = name + " · " + title.textContent;
    }
    winter.draw();
    // Reserve the real control heights. In landscape the two plot rows
    // otherwise land under the palette when the enclosure editor opens.
    const nearBank = localBank();
    if ((crossings.bank ||
        (nearBank && !selected && !follow && cam.pitch > 0.7 && !editGates)) &&
        !priorView) {
        const top = Math.max(...["header", "nav"].map((name) => document.querySelector(name).getBoundingClientRect().bottom));
        const bottom = $("controls").getBoundingClientRect().top;
        const space = Math.max(78, bottom - top);
        frameSection(top + space * (mode || street ? 0.45 : 0.47));
        if (nearBank &&
            (mode ||
                street ||
                !crossings.bank ||
                crossings.page === "village" ||
                crossings.page === "lodge"))
            cam.dist = Math.max(cam.dist, (innerHeight *
                ((mode === "farm" || mode === "quarry") &&
                    expanded(s, nearBank) &&
                    Math.hypot(cam.x - upland(nearBank).x, cam.z - upland(nearBank).z) < 4
                    ? 10.5
                    : expanded(s, nearBank)
                        ? 28.3
                        : 15.1)) /
                space +
                2);
    }
    if (visible.crossRiver) {
        const span = s.crossings?.find((c) => c.work < spanLength);
        const road = s.riverRoad, work = s.clearings?.find((c) => c.work < clearingWork);
        const text = road && road.work < roadWork
            ? "Road · " + Math.floor((100 * road.work) / roadWork) + "%"
            : work
                ? "Clearing · " + Math.floor((100 * work.work) / clearingWork) + "%"
                : span
                    ? "Bridge · " + Math.floor((100 * span.work) / spanLength) + "%"
                    : s.crossings?.length
                        ? "River settlements"
                        : "Cross river";
        if ($("crossRiver").textContent !== text)
            $("crossRiver").textContent = text;
        if (span)
            lastBank = banks.find((b) => b.x === span.x);
    }
    showLandmarks(surveying);
    orderMarker(now);
    const project = groundProjector();
    const spanQuote = crossings.approach;
    crossings.survey(s, project, spanQuote
        ? Math.max(...Array.from(upperPanels, (el) => el.getBoundingClientRect().bottom)) + 5
        : 0, spanQuote ? $("controls").getBoundingClientRect().top - 4 : 0);
    routeLine.style.display = trip && cam.pitch > 1 ? "block" : "none";
    if (trip && cam.pitch > 1) {
        const i = s.workers.findIndex((w) => w.id === follow);
        drawTrip(routeLine, people[i], s.workers[i].path, project, deck, alternative?.path);
    }
    const pins = gatePins($("gatePins"), (actions || (barrier && h.repair)) &&
        (traffic || (!priorView && cam.pitch > 0.76))
        ? h
        : undefined, exits, project, labelTop);
    let obstructions;
    screened =
        traffic && h
            ? new Set()
            : priorView &&
                h &&
                Math.hypot(cam.x - h.x, cam.z - h.z) < 3.5 &&
                cam.dist < 29
                ? cutaway(s, h, pointerRay(innerWidth / 2, innerHeight / 2).eye)
                : undefined;
    if (h &&
        target &&
        (uplandAt(h)?.kind === h.kind || (h.kind === "mill" && s.frost?.loft)) &&
        !follow &&
        !priorView &&
        !showing) {
        // A quarry boom stands between its viewer and the seam behind it.
        // Keep the selected yard even while peering over it at the cliff.
        obstructions = foreground(s, cam, pointerRay(innerWidth / 2, innerHeight / 2).eye);
        obstructions.delete(h.id);
    }
    else if (s.frost &&
        h?.kind === "market" &&
        !follow &&
        !priorView &&
        cam.dist < 22 &&
        Math.hypot(cam.x - h.x, cam.z - h.z) < 2.26) {
        const eye = pointerRay(innerWidth / 2, innerHeight / 2).eye;
        obstructions = new Set();
        // A single centre ray can miss a tower that covers a whole guest.
        for (const side of [-1.19, 1.19]) {
            const p = yardPoint(h, side, 2.16);
            const d = [p.x - eye[0], 1.18 - eye[1], p.z - eye[2]];
            for (const id of foreground(s, { x: h.x, z: h.z, dist: cam.dist }, eye, true, { eye, d }))
                if (id !== h.id)
                    obstructions.add(id);
        }
    }
    else if (showing?.counter && tracking && cam.dist < 11) {
        // Keep both sides of the exchange visible through the receipt.
        // The general lane cutaway can remove the entire destination stall.
        const { site } = showing.counter;
        const eye = pointerRay(innerWidth / 2, innerHeight / 2).eye;
        obstructions = foreground(s, { x: site.x, z: site.z, dist: cam.dist }, eye);
        for (const id of laneCutaway(s, cam, eye))
            obstructions.add(id);
        obstructions.delete(site.id);
    }
    else if ((returnGate ||
        (raising && !raising.atSite) ||
        (showing && (!showing.finished || showing.trip instanceof Harvest))) &&
        tracking &&
        target &&
        follow &&
        cam.dist < 10) {
        const p = showing?.finished && showing.trip instanceof Harvest
            ? showing.trip.head
            : people[s.workers.findIndex((w) => w.id === follow)];
        const eye = pointerRay(innerWidth / 2, innerHeight / 2).eye;
        if (showing?.trip instanceof Harvest)
            obstructions = harvestCutaway(s, p, eye, cam.dist);
        else
            screened = laneCutaway(s, p, eye);
    }
    else if (follow &&
        tracking &&
        !trip &&
        !raising &&
        !showing &&
        !returnGate &&
        !priorView &&
        cam.dist < 14) {
        // A worker can turn around a building long after the opening
        // sightline was chosen. Fade the whole obstruction on that leg,
        // preserving the player's heading and the arch being traversed.
        const p = people[s.workers.findIndex((w) => w.id === follow)];
        if (p) {
            const { eye, section } = followLens();
            obstructions = harvestCutaway(s, p, eye, cam.dist, section);
        }
    }
    const free = !screened && (!follow || raising?.atSite) && !priorView && !traffic;
    freeView.update(s, now, obstructions ??
        (free && cam.dist < 18
            ? foreground(s, cam, pointerRay(innerWidth / 2, innerHeight / 2).eye)
            : free && freeView.opacity.size
                ? new Set()
                : undefined));
    if (freeView.hidden.size)
        screened = freeView.hidden;
    // The close-up frames the person inside the arch. Keep the path ink on the wide view.
    const clearArch = (lesson?.around && h?.open && cam.pitch < 0.46) ||
        (barrier &&
            !traffic &&
            cam.pitch < 0.52 &&
            cam.dist < 18 &&
            Math.hypot(cam.x - h.x, cam.z - h.z) < 3.6);
    if (!clearArch &&
        h &&
        (traffic || (actions && active.some((w) => w.job === h.id))))
        journeys.draw(s, h, aroundSection ?? [], people, project, pins, !traffic, reportFlow.preferred, labelTop);
    else
        journeys.clear();
    if (traffic) {
        const w = journeys.worker;
        const name = w ? "Follow " + w.name : "No traffic";
        if ($("ride").textContent !== name)
            $("ride").textContent = name;
        $("ride").disabled = !w;
    }
    if (s.frost?.outcome) {
        // Show the markets themselves, even if a worker, lot or a proposed
        // road was selected when the last meal was served.
        journeys.clear();
        screened = undefined;
        animate(s, now / 1000, [], true, 0, [], null, s.frost.lanterns === 7 || daylight(s.tick, look).day < 0.72, people);
        return [];
    }
    // A centered cottage visit already identifies the selected household.
    // Keep the gold lot boundary and paving dots in the free planning view.
    const visiting = target &&
        h?.kind === "home" &&
        complete(h) &&
        cam.dist < 20 &&
        Math.hypot(cam.x - h.x, cam.z - h.z) < 2;
    animate(s, now / 1000, crossings.preview ? [crossings.preview] : list, !why, clearArch || visiting || (priorView && h?.kind === "mill") ? 0 : selected, lesson || visiting || (priorView && h?.kind === "mill")
        ? []
        : (quote?.cells ?? []), clearArch ? null : passage, daylight(s.tick, look).day < 0.72 || stormAt(s).front > 0.66, people, traffic
        ? (journeys.worker?.id ?? 0)
        : showing?.finished || raising?.finished
            ? 0
            : follow, (acc * hz) / 1000, trace, layout ? report?.cut : undefined, crossings.approach ?? streetQuote, clearArch ? undefined : gateChange, screened, free || obstructions ? freeView.opacity : undefined, !!trip || traffic, cargoTick, crossings.bank, crossings.page);
    return list;
}
// Bind every landscape sampler before drawing the first off-screen icon.
landscape();
const { styles, stalls, crops, belfry, bannerIcons, ...icons } = buildingIcons();
charterBook.setBanners(bannerIcons, (id, banner) => bus.send({ type: "banner", id, banner, tick: s.tick }), (flag) => {
    const previous = { ...cam };
    clear();
    priorView = previous;
    faceStandard(flag);
});
let pinKey = "";
function drawPins() {
    const key = layout && cam.pitch > 1
        ? [
            layoutKey,
            editGates,
            cam.x,
            cam.z,
            cam.yaw,
            cam.pitch,
            cam.dist,
            innerWidth,
            innerHeight,
        ].join("/")
        : "";
    if (key === pinKey)
        return;
    pinKey = key;
    const layer = $("lotPins");
    if (!key || !layout) {
        layer.replaceChildren();
        return;
    }
    const project = groundProjector();
    let i = 0;
    const shared = layout.link(s);
    const gate = shared ? { ...shared, kind: "gate" } : undefined;
    const pins = layout.plans(s).slice();
    if (gate)
        pins.push(gate);
    for (const lot of pins) {
        if (lot.kind === "mill" || (editGates ? !edge(lot) : lot.kind === "wall"))
            continue;
        const { x, y, scale } = project(lot.x, lot.z);
        const alpha = Math.min(1, (cam.pitch - 1) * 5, editGates || lot === gate ? 1 : (124 - 6 * scale) / 30);
        if (alpha <= 0 || scale <= 0)
            continue;
        let img = layer.children[i++];
        if (!img) {
            img = new Image();
            img.alt = "";
            layer.append(img);
        }
        const kind = lot.kind === "farm"
            ? "farm" + (lot.crop ?? 0)
            : lot.kind === "home" || lot.kind === "market"
                ? lot.kind + lot.paint
                : lot.belfry
                    ? "belfry"
                    : lot.kind;
        if (img.dataset.kind !== kind) {
            img.src =
                lot.kind === "farm"
                    ? crops[lot.crop ?? 0]
                    : lot.kind === "home"
                        ? styles[lot.paint ?? 0]
                        : lot.kind === "market"
                            ? stalls[lot.paint ?? 0]
                            : lot.belfry
                                ? belfry
                                : icons[lot.kind];
            img.dataset.kind = kind;
        }
        img.className =
            lot === gate
                ? "link"
                : report?.cut.some((p) => p.x === lot.x && p.z === lot.z)
                    ? "blocked"
                    : lot.kind;
        const size = Math.min(annex && !editGates && lot !== gate ? 35 : 47, Math.max(editGates ? 17 : 13, scale * (editGates ? 3.95 : lot.kind === "gate" ? 2.55 : 3.75)));
        Object.assign(img.style, {
            left: x + "px",
            top: y + "px",
            width: size + "px",
            height: size + "px",
            opacity: String(alpha),
        });
    }
    while (layer.children.length > i)
        layer.lastElementChild.remove();
}
const portraits = crewIcons();
for (const k of kinds) {
    const img = new Image();
    img.src = icons[k];
    img.alt = "";
    img.draggable = false;
    $(k).classList.add("lot");
    $(k).prepend(img);
}
const arrival = document.getElementById("arrival");
// A normal saved game generated by visit.mjs. A late response must never
// replace a load, a new order or an edit started while the request was out.
async function visitTown() {
    const from = s;
    if (bus.pending || from.next !== 3 || $("visitTown").disabled)
        return;
    $("visitTown").disabled = true;
    let town;
    const request = new AbortController();
    const timeout = window.setTimeout(() => request.abort(), 8000);
    try {
        const response = await fetch(new URL("../town.json", import.meta.url), {
            signal: request.signal,
        });
        if (!response.ok)
            throw Error("Missing town");
        town = restore(await response.text());
    }
    catch {
        if (s === from && !mode && !bus.pending && s.next === 3)
            note("Town unavailable · Try again");
        return;
    }
    finally {
        clearTimeout(timeout);
        $("visitTown").disabled = false;
    }
    if (s !== from ||
        s.next !== 3 ||
        mode ||
        street ||
        selected ||
        follow ||
        bus.pending ||
        roster.open ||
        lesson)
        return;
    openWorld(town);
    const portrait = innerWidth < innerHeight;
    Object.assign(cam, portrait
        ? { x: -4.6, z: 6, dist: 40, pitch: 0.59, yaw: 2.37 }
        : { x: 1, z: 8, dist: 36, pitch: 0.545, yaw: 2.57 });
    note("Two wards · Choose a gate to inspect");
    until = performance.now() + 5000;
}
$("visitTown").onclick = visitTown;
function aimFront(p, wide) {
    clear();
    target = {
        ...p,
        yaw: wide ? -0.58 : -0.33,
        pitch: wide ? 0.8 : 0.42,
        dist: wide
            ? Math.min(72, Math.max(34, (24 * innerHeight) / innerWidth))
            : Math.max(15, (9 * innerHeight) / innerWidth),
    };
    if (!wide)
        pursuing = target;
}
const watchGame = new Nightfall((next) => {
    if (bus.pending)
        return;
    openWorld(next);
    if (!s.siege)
        note("Free build · New scenario under Workers → Saves");
}, (c) => {
    if (!bus.pending)
        bus.send({ ...c, tick: s.tick });
}, aimFront, note, (id, focus) => {
    const post = s.sites.find((h) => h.id === id);
    if (!post)
        return;
    clear();
    if (focus)
        target = {
            x: post.x,
            z: post.z,
            yaw: post.vertical ? -0.95 : 0.22,
            pitch: 0.83,
            dist: Math.max(22, (innerHeight * 13) / innerWidth),
        };
    selected = id;
}, (id) => track(id), pace, () => !!target && target === pursuing, () => {
    clear();
    sailing = target = { x: 0, z: -24, yaw: 0.5, pitch: 0.57, dist: 17 };
    note("Following the ferry · Drag to pan");
}, (draft) => {
    clear();
    mode = "wall";
    trace = draft;
    overview();
    note(trace.draft.sections.some((h) => h.kind === "gate")
        ? "Open gate keeps the route clear · Tap to edit"
        : "Wall plan · Build, then resume time");
});
const winter = new FrostView({
    world: () => s,
    busy: () => !!bus.pending,
    save: saveWorld,
    open: (world, restoreClock) => {
        openWorld(world);
        if (world.frost) {
            if (!restoreClock) {
                pace(1);
                watchGame.freeze(true);
            }
        }
    },
    send: (c) => bus.send(c),
    bridge: showTradeBridge,
    link: () => planVillageStreet(banks[0], true),
    lane: (pins) => {
        clear();
        street = [];
        for (const pin of pins)
            addStreetPin(pin);
        if (!streetQuote)
            return;
        const top = Math.max(...["header", "nav"].map((name) => document.querySelector(name).getBoundingClientRect().bottom));
        const bottom = $("controls").getBoundingClientRect().top;
        target = undefined;
        Object.assign(cam, townView(s, innerWidth, innerHeight, top, bottom, [mill, ...streetQuote.cells, ...streetQuote.shared], true));
        note("Pasture road · Review before paving");
    },
    pass: (side) => {
        clear();
        frameTown = false;
        const spot = passShelf(side);
        target = passCamera = {
            x: spot.x,
            z: spot.z,
            yaw: side === 2 ? -0.14 : 0.14,
            pitch: 0.21,
            dist: 12.6,
        };
        note(passName(side) + " · Winter refuge");
    },
    cross: showCrossing,
    prospect: planUpland,
    deck: (b) => {
        clear();
        frameTown = false;
        const west = b === banks[0];
        target = {
            ...cam,
            x: b.x,
            z: west ? -22 : -24,
            yaw: west ? -0.94 : 0.93,
            pitch: 0.56,
            dist: Math.max(34, (innerHeight * 24) / innerWidth),
        };
    },
    focus: (h) => {
        inspectSite(h);
        if (h.kind === "home" && complete(h))
            cottageView(h, false);
    },
    follow: track,
    home: () => {
        clear();
        overview();
    },
    pause: (on) => watchGame.freeze(on),
    paused: () => watchGame.planning,
    preview: (p) => aimFront(p, false),
});
let last = performance.now(), acc = 0;
function frame(now) {
    const elapsed = Math.max(0, Math.min(250, now - last));
    if (pausedNotice && !watchGame.planning) {
        until = 0;
        pausedNotice = false;
    }
    const held = watchGame.planning ||
        winter.paused ||
        forecasts.dialog.open ||
        projectBook.dialog.open ||
        watchGame.paused ||
        (s.siege && document.querySelector("dialog[open]"));
    // A paused orders panel still owes one simulation tick per command.
    if ((held || s.frost?.outcome) && bus.pending)
        acc = 1000 / hz;
    if (!held && !s.siege?.result && !s.frost?.outcome)
        acc +=
            (slowChoice &&
                ((trip && !trip.resumeSpeed) || (lesson && !lesson.resumeSpeed))
                ? 0.25
                : speed) * elapsed;
    last = now;
    steer(elapsed);
    while (acc >= 1000 / hz &&
        !s.siege?.result &&
        (!s.frost?.outcome ||
            bus.pending?.type === "anotherWinter" ||
            bus.pending?.type === "summer")) {
        if (watchGame.replaying) {
            const next = watchGame.next(s);
            if (next)
                bus.send(next);
        }
        const command = bus.pending;
        const storm = command?.type === "weather";
        if (command && s.frost)
            winter.beforeOrder(s);
        const error = bus.advance(s);
        if (s.frost) {
            winter.tick(s, error);
            if (s.frost.outcome) {
                bus = new LocalTransport();
                acc = 1000 / hz;
            }
        }
        if (s.siege) {
            watchGame.tick(s, command);
            if (s.siege.result) {
                bus = new LocalTransport();
                acc = 1000 / hz;
            }
        }
        if (command?.type === "build" &&
            !error &&
            !watchGame.replaying &&
            !lesson) {
            const group = command.plans;
            const name = group.length > 1 ? group.length + " sites" : labels[group[0].kind];
            accepted = { lot: group[Math.floor(group.length / 2)], end: now + 2600 };
            $("orderLabel").textContent =
                "✓ " + (command.link ? group.length + 1 + " jobs" : name) + " queued";
            if (watchGame.planning && !mode)
                note("✓ " + name + " queued · Resume to build", true);
            else if (command.link)
                note(group.length + " new sites + 1 gate conversion queued");
            else if (innerHeight <= 500 && !mode)
                note("✓ " + name + " queued");
        }
        if (command?.type === "lodge" && !error) {
            accepted = { lot: s.sites.at(-1), end: now + 2600 };
            $("orderLabel").textContent = "✓ Guild lodge queued";
        }
        if (command?.type === "street" && !error)
            note("✓ Street paved");
        if (storm && !error)
            squall.strike(now / 1000);
        hoists.observe(s, now);
        if (showing?.trip instanceof Harvest && !showing.finished)
            showing.trip.observe(s);
        checkForecast(now);
        if (error)
            note(error);
        lesson?.observe(s);
        acc -= 1000 / hz;
    }
    people = crowd.update(s, elapsed, (acc * hz) / 1000);
    deliveryFrame(now);
    buildFrame(now);
    if (cargoTick !== undefined) {
        const load = s.freight.find((f) => f.tick === cargoTick);
        if (!load) {
            $("vista").click();
            note("Delivered to the east granary");
        }
        else {
            const { driver, bed } = freightPose(s.tick + (acc * hz) / 1000 - load.tick);
            const age = s.tick + (acc * hz) / 1000 - load.tick;
            const arrive = approachEase((age - 1040) / 164);
            const x = Math.min(90.62, (driver.x + bed.x) / 2), centerZ = Math.min(-32.48, (driver.z + bed.z) / 2), lead = target && innerWidth < innerHeight
                ? approachEase((age - 1152) / 87) * 0.8
                : 0, z = centerZ + (-32.48 - centerZ) * lead;
            if (target && arrive > 0) {
                const portrait = innerWidth < innerHeight;
                target.yaw = 0.23 - (portrait ? 1.71 : 1.45) * arrive;
                target.pitch = 0.31 - 0.127 * arrive;
                const end = portrait
                    ? Math.max(21, (10.1 * innerHeight) / innerWidth)
                    : innerHeight < 480
                        ? 22.2
                        : 17.8;
                const start = portrait ? 10 : 8.4;
                target.dist = start + (end - start) * arrive;
            }
            if (target) {
                target.x = x;
                target.z = z;
            }
            else {
                cam.x = x;
                cam.z = z;
            }
        }
    }
    if (trip && follow)
        trip.update(s.workers.find((w) => w.id === follow));
    else if (follow && tracking && !showing?.finished && !raising?.atSite) {
        const hand = people[s.workers.findIndex((w) => w.id === follow)];
        const pair = packView(follow, hand);
        const p = pair ?? hand;
        if (target) {
            if (pair)
                target.yaw = teamAngle(pair, target.yaw);
            target.x = p.x;
            target.z = p.z;
            if (showing && !(showing.trip instanceof Harvest)) {
                const w = s.workers.find((w) => w.id === follow);
                const market = showing.trip.market;
                const site = s.sites.find((h) => h.id === market);
                if (site && w.path.length <= 3) {
                    const shot = (showing.counter ??= {
                        site,
                        yaw: target.yaw,
                        pitch: target.pitch,
                    });
                    const end = w.path.at(-1) ?? { x: w.x / 5, z: w.z / 5 };
                    const finish = counterView(site, end, shot.yaw);
                    const approach = approachEase(1 -
                        (w.path.length
                            ? w.path.length -
                                1 +
                                Math.hypot(w.path[0].x - p.x, w.path[0].z - p.z)
                            : 0) /
                            3);
                    target.x += (finish.x - p.x) * approach;
                    target.z += (finish.z - p.z) * approach;
                    target.yaw = shot.yaw + (finish.yaw - shot.yaw) * approach;
                    target.pitch = shot.pitch + (finish.pitch - shot.pitch) * approach;
                }
            }
        }
        else {
            const ease = 1 - Math.exp(-elapsed * 0.017);
            cam.x += (p.x - cam.x) * ease;
            cam.z += (p.z - cam.z) * ease;
        }
    }
    if (target && target === sailing && s.frost && bridgeView) {
        const boat = traderPose(winterAge(s) + (acc * hz) / 1000);
        const near = boat.scale;
        const here = approachEase(1 - boat.speed);
        target.x = wharf.x + (boat.x - wharf.x) * near;
        target.z = wharf.z + (boat.z - wharf.z) * near;
        target.pitch = 0.43 + 0.12 * (1 - here);
        target.dist = Math.max(15.5 + 8 * (1 - near), (10 * innerHeight) / innerWidth);
        target.yaw = -0.42 - 0.27 * (1 - here);
    }
    if (target && target === sailing && s.siege?.tide?.launched) {
        const age = (s.tick - s.siege.tide.launched + (acc * hz) / 1000) / 20;
        const at = ferryPose(age);
        // Swing out over the channel as the sail comes down. Looking back
        // along the bridge keeps the newcomers clear of the gatehouse roof.
        const mooring = approachEase(1 - at.speed);
        target.x = at.x - 2.85 * mooring;
        target.z = at.z + 1.34 * mooring;
        const reveal = approachEase((age - 10) / 13);
        const bow = 0.72 - 1.54 * reveal - at.angle;
        target.yaw = bow + (1.3 - bow) * mooring;
        target.pitch = 0.41 + (1 - reveal) * 0.12 + 0.18 * mooring;
        target.dist = Math.max(13.2 + 3 * mooring, (innerHeight * 12) / innerWidth);
    }
    if (target && target === pursuing && s.siege) {
        const foe = s.siege.foes[0];
        if (foe) {
            const p = foe.path[Math.min(2, foe.path.length - 1)];
            const x = foe.x / 5, z = foe.z / 5;
            const near = 1 - Math.min(1, Math.hypot(x - mill.x, z - mill.z) / 20);
            target.x = x + (p ? p.x - x : 0) * 0.28;
            target.z = z + (p ? p.z - z : 0) * 0.28;
            target.pitch = 0.28 + 0.36 * near;
            target.dist = Math.max(9.5 + near * 7, (innerHeight * 7) / innerWidth);
            target.yaw = s.siege.wave === 1 ? -0.42 - near * 0.46 : -0.45;
        }
        else
            aimFront({ x: -5, z: 0 }, true);
    }
    if (target)
        for (const k of Object.keys(cam))
            cam[k] +=
                (target[k] - cam[k]) *
                    (1 -
                        Math.exp(-elapsed *
                            (trip?.line.length
                                ? 0.008
                                : follow || cargoTick !== undefined
                                    ? 0.018
                                    : 0.0067)));
    const draft = ui(now);
    const ceremony = winter.lanternView(now);
    const before = ceremony ? { ...cam } : undefined;
    if (ceremony) {
        Object.assign(cam, ceremony);
        frameLevel(innerHeight * 0.424, 2.24);
    }
    const grade = ceremony ? 3 : look;
    const storm = stormAt(s);
    setStorm(storm.front, storm.time);
    const manual = squall.sample(now / 1000);
    const weather = storm.wet || storm.rain
        ? {
            rain: Math.max(manual.rain, storm.rain),
            wet: Math.max(manual.wet, storm.wet),
        }
        : manual;
    audio?.update(s, cam, now / 1000, grade, weather.rain);
    render(now / 1000, [hills, land, ...flora, moving], s, guide, grade, people, s.frost?.outcome
        ? undefined
        : traffic && journeys.worker
            ? people[journeys.worker.id - 1]
            : showing?.finished && showing.trip instanceof Harvest
                ? showing.trip.head
                : follow && !showing?.finished
                    ? (packView(follow, people[follow - 1]) ??
                        people[s.workers.findIndex((w) => w.id === follow)])
                    : cargoTick !== undefined && s.tick - cargoTick < 1250
                        ? freightPose(s.tick + (acc * hz) / 1000 - cargoTick).driver
                        : undefined, draft, screened, screened === freeView.hidden, !s.frost?.outcome && layout ? planLanes : undefined, weather);
    if (before)
        Object.assign(cam, before);
    if (arrival?.isConnected)
        arrival.remove();
    requestAnimationFrame(frame);
}
if (new URLSearchParams(location.search).has("frost"))
    winter.brief();
else if (new URLSearchParams(location.search).has("town"))
    await visitTown();
else if (new URLSearchParams(location.search).has("nightfall"))
    watchGame.brief();
last = performance.now();
requestAnimationFrame(frame);
