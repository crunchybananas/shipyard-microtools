import { passPanel, passResult, passStatus, passWarning, } from "./refuge-view.js";
import { passUnlocked, atTable, passSide, passName, fed, refugePrice, } from "./refuge.js";
import { book, thirdLight, newBeacon, procession, eveningCamera, } from "./lanterns.js";
import { pasture, upperCroft, leaseReason, leasePrice, cheesePrice, milkPortions, foldBlocked, flockStatus, dairySupplied, } from "./flock.js";
import { porterWay, winterRoads } from "./haul.js";
import { townOven, breadDue, batchSize } from "./bread.js";
import { docksAt, lastTrade, liftTicks, passageTicks, turnTicks, } from "./river-trade.js";
import { fairCount, fairMarket, fairMeals, lampAt, fairBells, missedSupper, lastSupper, fairPay, fairPrice, stoneArch, masonPortions, slateHaul, fairAppeal, fairReason, fairWork, marketReason, millBefore, millReceipt, honored, guests, lanternTarget, crosswind, galeDistrict, roofReason, icySpan, blowsLeft, frostTown, firstFrost, frostEntry, age, firstSnow, bellEvery, whiteout, thaw, villageNames, weatherName, windbreak, wallCell, winterFields, frozenReason, millGoal, summerCrops, drying, dryLimit, sheltered, winterPopulation, winterDue, deliveryTime, onTheWay, plannedLoaf, secondMeal, pantryGoal, porterRoom, neighborAid, district, villageCapacity, winterNeeds, winterRations, recoveryTrade, winterPrice, winterLot, maxPorters, ponyPrice, ponyLoad, villageDoor, ryeReason, ryeAshore, cold, } from "./frost.js";
import { complete, reason, reachable, bridgeOpen, restore, strength, stoneNeeded, canBrace, claimed, cutsLeft, outpost, cartCost, approachLabel, crossingQuote, ovenCost, } from "./sim.js";
import { bankAt, expanded, upland, uplandAt, spring, ledge, linkedBanks, banks, roofAt, spanLength, roofCost, } from "./crossings.js";
import { dairyForecast } from "./fold-route.js";
import { loadSave, currentKey } from "./saves.js";
const pages = ["food", "fields", "roads", "trade", "fair", "pass"];
const el = (id) => document.getElementById(id);
function say(id, msg) {
    const node = el(id);
    if (node.textContent !== msg)
        node.textContent = msg;
}
// Names can come from an earlier valley save. Planner cells are markup.
function resident(name) {
    return name
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;");
}
function pad(n) {
    return String(n).padStart(2, "0");
}
function clock(t) {
    const seconds = Math.ceil(Math.max(t, 0) / 20);
    return Math.floor(seconds / 60) + ":" + pad(seconds % 60);
}
function arrivalText(q) {
    const a = q.arrival;
    if (!a)
        return "";
    const dt = a.at - q.at;
    const wait = dt < 20 ? "under 1s" : Math.ceil(dt / 20) + "s";
    return ("+" +
        a.amount +
        (a.by === "oven" ? " baked " : " delivered ") +
        wait +
        " later");
}
export function mealNote(q) {
    if (!q)
        return "";
    const why = {
        empty: "No residents",
        cut: "Road blocked",
        porter: "Porter en route",
        oven: "Oven in progress",
        mill: "Short at mill",
        crew: "No porter en route",
        unassigned: "No porters",
    };
    const what = q.paid + "/" + q.need + " eaten";
    const delay = arrivalText(q);
    return ("Meal " +
        q.at / bellEvery +
        " · " +
        what +
        (q.cause === "empty"
            ? " · No residents"
            : " · " + q.mill + " at mill · " + (delay || why[q.cause])));
}
export function fairTally(fair, compact = false) {
    if (fair.served >= lanternTarget)
        return String(fair.served) + (compact ? "" : " served");
    return (fair.served +
        "/" +
        lanternTarget +
        (compact ? "" : fair.masons ? " for arch" : " for lantern"));
}
function history(h) {
    const note = mealNote(h.shortage);
    return note ? '<small class="lastMiss">' + note + "</small>" : "";
}
function inTransit(s, to, due = onTheWay(s, to)) {
    const { soon, late, waiting, first, batch, promised } = due;
    return [
        soon ? soon + " before bell · Next in " + clock(first) : "",
        late ? late + " after bell" : "",
        waiting ? waiting + " awaiting pickup or route" : "",
        promised ? promised + " going out" : "",
        batch
            ? "Includes oven in " + clock(batch.ticks)
            : breadDue(s, to)
                ? "Local batch in progress"
                : "",
    ]
        .filter(Boolean)
        .join(" · ");
}
// Compare the actual mill routes a player can change, including both
// doorways when one span carries food to two villages.
function roadTable(roads, gale) {
    const { now, winter } = roads;
    const future = now !== winter;
    const cell = (route) => !route ? "Blocked" : Math.round(route.ticks / 20) + "s " + route.via.name;
    const head = future
        ? "<th scope='col'>" + (gale ? "Gale" : "Frost") + "</th>"
        : "";
    return ('<table class="winterMiles"><thead><tr><th scope="col">From mill</th><th scope="col">Now</th>' +
        head +
        "</tr></thead><tbody>" +
        now
            .map((r, i) => '<tr><th scope="row">' +
            banks[i].name +
            "</th><td>" +
            cell(r) +
            "</td>" +
            (future ? "<td>" + cell(winter[i]) + "</td>" : "") +
            "</tr>")
            .join("") +
        "</tbody></table>");
}
function benefit(roads, index, closed, gale) {
    const other = roads.works[index];
    if (!other)
        return "";
    const season = gale ? "in the gale" : "in frost";
    const seconds = other.map((route, i) => {
        const before = roads.winter[i];
        if (!route)
            return 0;
        return before ? Math.round((before.ticks - route.ticks) / 20) : Infinity;
    });
    if (seconds[0] === seconds[1] &&
        seconds[0] > 0 &&
        Number.isFinite(seconds[0]))
        return seconds[0] + "s faster to both villages " + season;
    const cuts = seconds.flatMap((value, j) => {
        if (value === Infinity)
            return ["Opens " + banks[j].name];
        return value > 0 ? [value + "s faster to " + banks[j].name] : [];
    });
    if (!cuts.length)
        return (closed ? "Backup route · " : "") + "No faster mill trip " + season;
    return cuts.join(" · ") + " " + season;
}
function porterCount(n) {
    return n + (n === 1 ? " porter" : " porters");
}
function next(s) {
    const t = age(s);
    return t < firstSnow
        ? "Frost in " + clock(firstSnow - t)
        : t < whiteout
            ? "Blizzard in " + clock(whiteout - t)
            : "Thaw in " + clock(thaw - t);
}
export const frostKey = currentKey + ".frost";
// Reuse the small rolling save format with an isolated storage namespace.
export function frostStore(store) {
    const slot = (key) => key.replace(currentKey, frostKey);
    return {
        getItem: (key) => store.getItem(slot(key)),
        setItem: (key, raw) => store.setItem(slot(key), raw),
    };
}
function latest() {
    try {
        const raw = localStorage.getItem(frostKey);
        if (raw) {
            const world = loadSave(raw);
            if (world.frost)
                return world;
        }
    }
    catch { }
}
const icon = `<svg viewBox="0 0 44 48" aria-hidden="true" fill="none"><path fill="#733c27" stroke="#ebbd75" stroke-width="1.6" d="M22 2c5 14-6 14-2 20q8-6 10-13c14 26 4 34-8 34C2 43 1 25 11 14q-1 8 4 9C10 10 21 12 22 2Z"/><path fill="#ffb954" d="M24 13c-6 9-1 13-9 16l-3-5C4 47 39 46 31 22q-1 5-6 7c4-10-2-9-1-16Z"/><path fill="#fff4c3" d="M21 28c3 7-9 7-1 12 9 2 8-8 1-12Z"/><path stroke="#efc370" stroke-width="2.5" d="m6 46 32-5M6 41l32 5"/></svg>`;
const hills = `<svg id="snowHills" viewBox="0 0 590 130" preserveAspectRatio="xMidYMax slice" fill="none" aria-hidden="true">
 <defs><linearGradient id="mist" x2="0" y2="1"><stop stop-color="#112f3a"/><stop offset="1" stop-color="#c7ae84"/></linearGradient></defs>
 <path fill="url(#mist)" d="M0 0H590V130H0Z"/><circle cx="394" cy="52" r="32" fill="#f6d495"/>
 <path fill="#759196" d="M0 91 75 29 104 65 144 34 192 82 218 42 236 55 266 16 321 78 344 44 399 83 426 61 454 12 481 51 510 25 534 74 590 7V130H0Z"/>
 <path fill="#c7ded9" d="m236 55 30-39 37 42-31-20-1 10-7-13-24 30 13-27Zm191 5 27-48 27 39-29-21-3 13-4-7Zm83-35-22 25 20-11 17 18ZM104 65l40-31 23 24-25-12Zm-50-17 21-19 15 19-16-10Z"/>
 <path fill="#355c62" d="M0 45Q125 83 304 99Q482 99 590 33V130H0Z"/>
 ${Array.from({ length: 62 }, (_, i) => {
    const x = i * 10 - 7, h = 10 + ((i * i * 23 + 17) % 37);
    return ('<path fill="#214347" transform="translate(' +
        x +
        " " +
        (107 - Math.abs(x - 295) * 0.17) +
        ") scale(" +
        h / 50 +
        ')" d="M0-50-7-29-4-31-11-14-6-16-15 2H15L6-16 11-14 4-31 7-29Z"/>');
}).join("")}
 <path fill="#132e31" d="M0 63Q340 149 590 61V131H0Z"/>
 ${[146, 188, 233, 288, 334, 389, 446].map((x, i) => '<g transform="translate(' + x + " " + (105 - Math.abs(x - 295) * 0.12) + ") scale(" + (i === 3 ? 1.3 : 0.7) + ')"><path d="M-13 0V-15L0-26 13-15V0Z" fill="#0f292d"/><path d="m-17-13 17-16 17 16-2 2L0-23-15-11Z" fill="#dae7d7"/><path fill="#ffbc62" d="M-8-11h5v7h-5zm10 0h5v7h-5Z"/><path stroke="#d2e9dd" opacity=".5" stroke-width="2" d="M9-19q8-10-4-17T9-52"/></g>').join("")}
 </svg>`;
export class FrostView {
    ui;
    plan;
    paging;
    strip;
    tab = "food";
    mode = "brief";
    recall;
    last;
    drawn = -1;
    dirty = true;
    rolling = [];
    beginning = "";
    loadedLoss = false;
    lastResult = false;
    previousMill;
    offer;
    grazing;
    message = "";
    constructor(ui) {
        this.ui = ui;
        const strip = (this.strip = document.createElement("section"));
        strip.id = "frostStrip";
        strip.hidden = true;
        strip.innerHTML = `<button id="winterPlan">${icon}<span><b id="winterClock"></b><em id="winterBell"></em></span></button>
 ${villageNames.map((name, i) => `<button class="hearth" id="hearth${i}"><b>${name}</b><span><i></i><em></em></span></button>`).join("")}
 <button id="campQuick" hidden>Camp</button><button id="openWinter">Plan</button><button id="winterBuild" aria-expanded="false">Build</button>`;
        el("controls").prepend(strip);
        el("winterBuild").onclick = () => {
            const open = strip.classList.toggle("building");
            el("winterBuild").setAttribute("aria-expanded", String(open));
            say("winterBuild", open ? "Close" : "Build");
        };
        const room = (this.plan = document.createElement("dialog"));
        room.id = "winterPlanner";
        room.setAttribute("aria-labelledby", "winterTitle");
        room.innerHTML = `
 <section id="winterIntro">${hills}</section>
 <div id="snowHead"><div><small id="winterTag"></small><h2 id="winterTitle"></h2><span id="lanternLine"></span><div id="snowSummary"></div></div><button id="snowClose" aria-label="Close">×</button></div>
 <div id="snowDeck">
 <div id="winterPitch">
 <div id="winterCopy" hidden>
 <b id="winterProspect"></b><span id="winterProvision"></span>
 <span id="winterKeep">Winter uses a copy. Your original is in Saves → Before winter until you refresh.</span>
 </div>
 <p>Three villages share one mill. Keep every hearth burning through the blizzard. Each missed supper costs a flame. A full meal restores one. Lose all three at any hearth and the valley falls.</p>
 <div class="snowStories">
 <div><b>Raise windbreaks</b><span>Build north walls to keep crofts growing. The warm spring needs none.</span></div>
 <div><b>Trade for rye</b><span>Buy rye and send porters to the toll bridge before the blizzard.</span></div>
 </div>
 <p class="muted">Meals every 20s · Frost at 2 minutes · Thaw at 5 minutes. You start paused with separate saves. When the boat docks, you can invite guests to a winter fair.</p>
 </div>
 <div id="snowAdvice">
 <div id="snowTabs" role="group" aria-label="Winter plans"><button id="showfood">Hearths</button><button id="showfields">Crofts</button><button id="showroads">Porters</button><button id="showtrade">Trade</button><button id="showfair">Fair</button><button id="showpass" hidden>Camp</button></div>
 <section id="winterBody"></section>
 </div>
 <section id="winterEnd"></section>
 </div>
 <div id="snowLine"><div id="winterNotice" role="status" hidden></div><button id="winterMore" aria-controls="snowDeck" hidden>More ↓</button></div>
 <div id="snowFoot"><button id="snowBack"></button><button id="snowAgain"></button><button id="snowLoad"></button><button class="sun" id="snowGo"></button></div>`;
        document.body.append(room);
        el("frostStory").onclick = () => {
            document.querySelector("#warRoom").close();
            this.brief();
        };
        el("openWinter").onclick = () => {
            const v = this.ui.world();
            this.council(fairAppeal(v) || v.frost?.fair || (v.frost && passUnlocked(v.frost))
                ? "fair"
                : "food");
        };
        el("campQuick").onclick = () => this.camp();
        el("winterPlan").onclick = () => this.council("food");
        for (const [i] of villageNames.entries())
            el("hearth" + i).onclick = () => {
                this.council("food", "hearthVisit" + i);
            };
        for (const k of pages)
            el("show" + k).onclick = () => {
                this.tab = k;
                el("snowDeck").scrollTop = 0;
                this.message = "";
                this.dirty = true;
                this.draw();
            };
        const deck = el("snowDeck");
        const more = el("winterMore");
        const ended = () => deck.scrollHeight - deck.scrollTop - deck.clientHeight <= 2;
        const page = () => {
            more.hidden =
                !this.plan.open ||
                    (this.mode !== "council" && this.mode !== "result") ||
                    deck.scrollHeight <= deck.clientHeight + 2;
            if (!more.hidden)
                say("winterMore", ended() ? "Top ↑" : "More ↓");
        };
        this.paging = page;
        more.onclick = () => {
            const space = deck.clientHeight - el("snowTabs").offsetHeight;
            if (ended())
                deck.scrollTop = 0;
            else
                deck.scrollTop += Math.max(32, space - 24);
            page();
        };
        deck.addEventListener("scroll", page, { passive: true });
        // A tab can be shorter than the scroll area. Observe both it and
        // the viewport so a rotation never leaves a stale navigation button.
        const size = new ResizeObserver(page);
        size.observe(deck);
        size.observe(el("snowAdvice"));
        size.observe(el("winterEnd"));
        el("snowClose").onclick = () => room.close();
        room.oncancel = (e) => {
            if (this.mode === "result")
                e.preventDefault();
            if (this.mode === "tour") {
                e.preventDefault();
                this.end(this.ui.world());
            }
        };
        this.strip.addEventListener("keydown", (ev) => {
            if (ev.key === "Escape")
                this.plan.close();
        });
    }
    get paused() {
        return this.plan.open;
    }
    action(id, label, fn, disabled = false) {
        const button = el(id);
        button.hidden = !label;
        button.disabled = disabled;
        say(id, label);
        button.onclick = fn;
    }
    display(title, sub) {
        say("winterTag", sub);
        say("winterTitle", title);
        el("winterPitch").hidden = this.mode !== "brief";
        el("winterEnd").hidden = this.mode !== "result";
        el(this.mode === "result" ? "snowHead" : "snowLine").append(el("winterMore"));
        el("snowAdvice").hidden = this.mode !== "council";
        el("snowSummary").hidden = this.mode !== "council";
        el("winterIntro").hidden = this.mode === "council" || this.mode === "tour";
        el("snowClose").hidden = this.mode === "result" || this.mode === "tour";
        el("snowDeck").scrollTop = 0;
        this.plan.dataset.screen = this.mode;
        if (this.mode !== "brief")
            this.plan.classList.remove("localValley");
        this.message = "";
        el("winterNotice").hidden = true;
        el("winterMore").hidden = true;
        if (!this.plan.open)
            this.plan.showModal();
        el("snowDeck").scrollTop = 0;
    }
    brief(town) {
        this.mode = "brief";
        this.recall = latest();
        this.offer = town && !frostEntry(town) ? town : undefined;
        this.plan.classList.toggle("localValley", !!this.offer);
        this.display("First Frost", "Oakmoot Vale  /  A winter story");
        el("winterCopy").hidden = !this.offer;
        if (this.offer) {
            const valley = this.offer;
            const needs = winterNeeds(valley);
            const fields = winterFields(valley).length;
            const ready = protectedFields(valley);
            const hands = firstFrost(valley.tick, valley).hands;
            say("winterProspect", "Your valley · " +
                valley.workers.length +
                " workers · " +
                valley.coins +
                " crowns");
            const harvest = !fields
                ? "No crofts yet. Build one before frost."
                : ready +
                    " of " +
                    fields +
                    " crofts sheltered with a route to the mill.";
            const food = valley.grain < needs[0]
                ? "Oakmoot needs " +
                    (needs[0] - valley.grain) +
                    " more grain for supper."
                : valley.grain +
                    " at the mill · " +
                    needs[0] +
                    " for Oakmoot’s first meal.";
            say("winterProvision", food +
                " " +
                harvest +
                " " +
                hands +
                " porters start on the river routes.");
        }
        this.action("snowBack", this.offer ? "Keep building" : "Back", () => this.plan.close());
        this.action("snowAgain", this.offer ? "Use my valley" : "", () => this.start(true));
        this.action("snowLoad", this.recall
            ? this.recall.frost?.summer
                ? "Load summer"
                : "Load winter"
            : "", () => {
            this.plan.close();
            this.ui.open(this.recall, true);
        });
        this.action("snowGo", this.offer ? "Story town" : "Begin story", () => this.start(false));
    }
    start(local) {
        const start = local ? restore(JSON.stringify(this.offer)) : frostTown();
        if (local)
            start.frost = firstFrost(start.tick, start);
        this.plan.close();
        this.ui.open(start);
        this.council("food");
    }
    pasture(h) {
        this.grazing = h.id;
        this.council("fields", "visitPasture");
    }
    trade() {
        this.council("trade");
    }
    palette(idle) {
        if (!this.ui.world().frost && !this.strip.classList.contains("idle"))
            return;
        this.strip.classList.toggle("idle", idle);
        if (!idle && this.strip.classList.contains("building")) {
            this.strip.classList.remove("building");
            el("winterBuild").setAttribute("aria-expanded", "false");
            say("winterBuild", "Build");
        }
    }
    campReport() {
        const s = this.ui.world(), f = s.frost, r = f.refuge;
        const title = passName(passSide(f.year)) + " · ";
        const t = age(s);
        if (!r)
            return [
                title + (t < firstSnow ? "Camp available" : "Closed for winter"),
                t < firstSnow
                    ? "Camp · Fund the refuge before snow"
                    : "Return in summer to sponsor a camp",
            ];
        const meal = atTable(s);
        if (meal !== undefined)
            return [
                title +
                    (meal ? "Party fed" : "No food at the bell") +
                    " · " +
                    fed(r) +
                    "/" +
                    fairMeals,
                passStatus(s),
            ];
        const alert = passWarning(s);
        if (alert)
            return alert;
        const arrival = f.summer
            ? "First party at frost"
            : "Party in " + clock(firstSnow + r.meals.length * bellEvery - t);
        return [title + arrival + " · " + r.cache + "/2 packs", passStatus(s)];
    }
    camp() {
        this.council("pass");
    }
    council(page, anchor) {
        const s = this.ui.world();
        if (!s.frost || s.frost.outcome)
            return;
        this.tab = page;
        this.mode = "council";
        this.display("Winter plan", "Paused");
        this.dirty = true;
        this.draw();
        if (anchor)
            this.showRow(anchor);
    }
    showRow(id) {
        const row = document.getElementById(id)?.closest(".snowRow");
        if (!row)
            return;
        const deck = el("snowDeck");
        const top = el("snowTabs").getBoundingClientRect().bottom + 3;
        const b = row.getBoundingClientRect();
        if (b.top < top || b.bottom > deck.getBoundingClientRect().bottom)
            deck.scrollTop += b.top - top;
        row.dataset.focus = "true";
        this.paging();
    }
    order(c, message) {
        this.issue({ ...c, tick: this.ui.world().tick }, message);
    }
    issue(c, message) {
        // LocalTransport stamps a tap burst onto successive simulation ticks.
        // Separate croft orders can arrive between two rendered frames.
        this.message = message;
        this.dirty = true;
        this.ui.send(c);
    }
    locate(h) {
        this.plan.close();
        this.ui.focus(h);
    }
    follow(id) {
        this.plan.close();
        this.ui.follow(id);
    }
    // The simulation is over. Only the lens and the festival animate.
    // A restored winning save opens at the result, never mid-pan.
    tour;
    firstLight = false;
    lights(s, celebrate = false) {
        const stops = procession(s).filter((h) => !celebrate || ("beacon" in h && h.active));
        if (!stops.length)
            return this.end(s);
        this.mode = "tour";
        this.tour = {
            stops,
            start: performance.now(),
            reduce: matchMedia("(prefers-reduced-motion: reduce)").matches,
            index: -1,
        };
        this.display("The Three Fires", "Lantern night");
        for (const id of ["snowAgain", "snowLoad"])
            this.action(id, "", () => { });
        this.action("snowBack", "Results", () => this.end(s));
        this.action("snowGo", "Next village", () => {
            if (!this.tour)
                return;
            this.tour.start =
                performance.now() - Math.max(1, this.tour.index + 1) * 4800;
        });
    }
    lanternView(now) {
        const p = this.tour;
        if (!p)
            return;
        const stage = Math.max(0, (now - p.start) / 4800);
        const frame = Math.floor(stage);
        const stop = p.stops[frame];
        if (!stop) {
            this.end(this.ui.world());
            return;
        }
        const phase = stage - frame;
        if (p.index !== frame) {
            p.index = frame;
            say("winterTag", ("beacon" in stop ? "High road" : "The Three Fires") +
                (p.stops.length === 1
                    ? " · Lantern night"
                    : " · " + (frame + 1) + " / " + p.stops.length));
            say("winterTitle", "beacon" in stop ? passName(stop.beacon) : villageNames[stop.to]);
            say("lanternLine", stop.line);
            say("snowGo", frame + 1 === p.stops.length ? "Finish" : "Next");
        }
        const dim = p.reduce ? 0 : Math.max(0, 1 - 10 * Math.min(phase, 1 - phase));
        this.plan.style.setProperty("--veil", String(dim * 0.9));
        return eveningCamera(stop, p.reduce ? 0.5 : phase, innerWidth / innerHeight);
    }
    end(s) {
        this.tour = undefined;
        const f = s.frost, ok = f.outcome === "spring";
        const empty = f.homes.flatMap((h, i) => (h.fire ? [] : [villageNames[i]]));
        const exposed = winterFields(s).filter((h) => !sheltered(s, h)).length;
        const short = f.homes.find((h, i) => i && !h.fire)?.shortage;
        const cause = f.homes
            .slice(1)
            .findIndex((h, i) => !h.fire && !villageDoor(s, (i + 1)));
        const deserted = f.homes.findIndex((h) => !h.fire && h.shortage?.cause === "empty");
        const advice = deserted >= 0
            ? "Settle a cottage in " +
                villageNames[deserted] +
                " before starting the next harvest."
            : cause >= 0
                ? "Reopen a gate or clear the route to " +
                    villageNames[cause + 1] +
                    "."
                : f.homes[0].fire && short?.cause === "unassigned"
                    ? "No porters were assigned. Send a crew from the mill or bake locally."
                    : f.homes[0].fire &&
                        (short
                            ? short.mill >= winterNeeds(s, age(s))[0] + 3
                            : s.grain >= 3)
                        ? "The mill had grain to spare. Pave the route, bake locally or send more porters."
                        : exposed
                            ? exposed +
                                (exposed === 1
                                    ? " croft lacked shelter. Protect it"
                                    : " crofts lacked shelter. Protect them") +
                                " with north walls or buy rye before the blizzard."
                            : f.trade === "hold"
                                ? "Shelter more crofts or buy rye before the mill runs dry."
                                : "Stop market sales sooner or bring in rye.";
        const misses = f.homes.reduce((n, h) => n + h.misses, 0);
        const fair = f.fair;
        const earned = fair && ok && fair.served >= lanternTarget;
        const finished = ok && fairCount(f) === 3;
        const colder = winterRations(f.year + 1) > winterRations(f.year);
        this.mode = "result";
        this.display(ok
            ? newBeacon(f)
                ? f.beacons?.length === 2
                    ? "Both passes alight"
                    : passName(passSide(f.year)) + " alight"
                : thirdLight(f)
                    ? "The Three Fires"
                    : "Spring in the vale"
            : "A hearth went dark", "Year " + f.year + "  /  " + clock(age(s)) + " elapsed");
        el("winterEnd").innerHTML =
            `<p>${ok ? (misses ? "Every hearth survived until the thaw." : "Every village ate at every bell.") : "No flame remains in " + empty.join(" and ") + ". " + advice}</p>
 <div class="snowStories">${f.homes.map((h, i) => `<div><b>${villageNames[i]}</b><span>${h.eaten} grain eaten · ${h.misses} ${h.misses === 1 ? "meal" : "meals"} missed</span>${history(h)}</div>`).join("")}</div>
 <p class="fairResult">${fair ? villageNames[fair.to] + " fair · " + fair.served + "/" + fairMeals + " meals served · " + fairPay(fair, f) + " earned. " + (earned ? (fair.masons ? "Stone arch lit. " : f.lanternYears?.at(-1)?.year === f.year ? "Lantern lit. " : "") : "") + (f.slate ? "Porters will collect " + f.slate + " stone when play resumes." : "") : ok ? "When the rye boat docks, host a fair for extra income." : ""}</p>
 ${fair?.missed?.length ? '<p class="fairMissed">' + fair.missed.map(missedSupper).join("<br>") + "</p>" : ""}
 ${passResult(f)}
 ${ok ? book(f) : ""}
 <p class="muted">${f.delivered} grain carried north · ${f.shared ? f.shared + " shared between villages · " : ""}${f.homes.some((h) => h.baked) ? f.homes.reduce((n, h) => n + (h.baked ?? 0), 0) + " baked locally · " : ""}${f.landed} rye brought home · ${f.dairy ? f.dairy.batches + " milk deliveries · " + f.dairy.earned + " crowns from cheese · " : ""}${s.coins} crowns left.</p><p class="tip">${ok ? (colder ? "Year " + (f.year + 1) + " adds one grain per village at every meal. " : "") + "Next winter starts with " + s.grain + " at the mill, " + f.homes[1].store + " in Alderbank and " + f.homes[2].store + " in Eastmere. Summer build lets you restock first." : "Rebuild in summer and face this winter again. Your land and damage stay."} Your valley saves are separate.</p>`;
        this.action("snowLoad", finished && procession(s).length
            ? "Tour the fires"
            : this.rolling.length && !ok
                ? "Rewind 40s"
                : "", () => (finished ? this.lights(s) : this.retry(this.rolling[0])));
        this.action("snowAgain", ok ? "Save" : "", () => {
            const saved = this.ui.save();
            say("snowAgain", saved ? "Saved" : "Retry save");
            el("winterNotice").hidden = false;
            say("winterNotice", saved
                ? "Saved in First Frost · Load from Scenarios → First Frost"
                : "Could not save · Check browser storage");
        });
        this.action("snowBack", ok ? "Build in summer" : "Rebuild", () => {
            this.plan.close();
            this.ui.home();
            this.order({ type: "summer" }, "");
            this.ui.pause(false);
        });
        this.action("snowGo", ok ? "Skip summer" : this.loadedLoss ? "New story" : "Try again", () => {
            if (ok) {
                this.plan.close();
                this.ui.home();
                this.order({ type: "anotherWinter" }, "");
                this.ui.pause(true);
            }
            else
                this.retry(this.beginning);
        });
        this.paging();
    }
    retry(raw) {
        this.plan.close();
        this.ui.open(restore(raw));
        this.council("food");
    }
    reset(s) {
        this.tour = undefined;
        this.firstLight = false;
        this.last = s;
        this.lastResult = false;
        this.drawn = -1;
        this.dirty = true;
        this.rolling = [];
        this.grazing = undefined;
        this.beginning = s.frost ? JSON.stringify(s) : "";
        this.strip.hidden = !s.frost;
        this.palette(false);
        this.loadedLoss = s.frost?.outcome === "lost";
        if (s.frost?.outcome)
            this.beginning = JSON.stringify(frostTown());
    }
    beforeOrder(s) {
        if (this.plan.open && this.mode === "council")
            this.previousMill = millBefore(s);
    }
    tick(s, error) {
        if (error && this.plan.open)
            this.message = error;
        if (this.previousMill) {
            const note = millReceipt(s, this.previousMill);
            if (note)
                this.message = [this.message, note].filter(Boolean).join("  /  ");
            this.previousMill = undefined;
        }
        if (!s.frost || s.frost.summer)
            return;
        if (thirdLight(s.frost) || newBeacon(s.frost))
            this.firstLight = true;
        if (age(s) === 1) {
            this.rolling = [];
            this.beginning = JSON.stringify(s);
            this.lastResult = false;
        }
        if (!s.frost.outcome && age(s) % bellEvery === 0) {
            this.rolling.push(JSON.stringify(s));
            if (this.rolling.length > 2)
                this.rolling.shift();
        }
    }
    dock() {
        const s = this.ui.world(), f = s.frost, t = age(s);
        const available = 3 - f.barges;
        if (f.inbound && t >= docksAt) {
            const due = (f.hoistAt ?? docksAt) + liftTicks - t;
            return [
                "Lifting rye · " + clock(due),
                f.inbound + " on board · " + ryeAshore(s) + " ashore or in transit",
            ];
        }
        const status = t < docksAt
            ? "Docks in " + clock(docksAt - t)
            : t < lastTrade
                ? "Leaves in " + clock(lastTrade - t)
                : t < lastTrade + passageTicks + turnTicks
                    ? "Leaving the valley"
                    : "River closed";
        const left = ryeAshore(s);
        return [
            status,
            left
                ? left + " rye to bring home · " + porterCount(f.hands)
                : t < lastTrade
                    ? available
                        ? f.inbound
                            ? f.inbound + " rye ordered · " + available + " loads left"
                            : available + " loads · Trade to buy rye"
                        : "All rye sold"
                    : "Returns next harvest",
        ];
    }
    report() {
        const s = this.ui.world(), f = s.frost, t = age(s), need = winterNeeds(s);
        if (f.summer)
            return [
                f.summer === "rebuild"
                    ? "Rebuild for year " + f.year
                    : fairCount(f) === 3
                        ? "The Three Fires · Summer"
                        : "Summer · No meal deadlines",
                f.slate
                    ? f.slate + " stone due at the mill · Plan → Trade"
                    : !recoveryTrade(s)
                        ? "Market orders filled · New buyers at harvest"
                        : f.trade === "hold"
                            ? "Sales stopped · Trade to sell surplus"
                            : "Expand at your pace · Plan to begin the harvest",
            ];
        const cargo = f.runs.reduce((n, r) => n + s.workers[r.worker - 1].cargo, 0);
        const warning = f.homes.findIndex((h, i) => {
            const loads = onTheWay(s, i);
            return (i ? h.store : s.grain) + loads.soon - loads.promised < need[i];
        });
        const farms = winterFields(s), ready = protectedFields(s);
        const activity = cargo
            ? cargo + " grain in transit · " + porterCount(f.runs.length) + " at work"
            : t <= 20
                ? f.pony?.working
                    ? "Bracken carries 6 and eats 1 · Foot porters carry 3"
                    : "Porters take 3 grain from the mill per trip"
                : ready + " of " + farms.length + " crofts sheltered";
        const last = f.homes.flatMap((h, i) => {
            const bell = t - (t % bellEvery);
            const missed = h.shortage?.at === bell ||
                (!h.shortage && h.fire < 3 && h.last < winterNeeds(s, bell)[i]);
            return missed ? [villageNames[i]] : [];
        });
        if (t >= bellEvery && t % bellEvery < 86 && last.length)
            return [
                "Missed meal · " + last.join(" & "),
                f.fair?.masons && t >= firstSnow
                    ? "Masons missed supper · No credit this bell"
                    : "A full meal restores one flame",
            ];
        const late = f.homes.findIndex((h) => {
            const q = h.shortage;
            return (q?.arrival &&
                t - Math.max(q.arrival.at, q.at + 86) < 98 &&
                t - q.at < bellEvery);
        });
        if (late > 0 && warning === -1) {
            const q = f.homes[late].shortage;
            return [
                villageNames[late] + " · Missed meal " + q.at / bellEvery,
                q.paid + "/" + q.need + " eaten · " + arrivalText(q),
            ];
        }
        if (warning !== -1)
            return [
                villageNames[warning] + " needs grain",
                warning && !f.sharing && neighborAid(s, need)?.to === warning
                    ? "Neighbor has grain · Open Porters to share"
                    : warning && !villageDoor(s, warning)
                        ? "Road blocked · Open the gate"
                        : onTheWay(s, warning).late
                            ? "Next load after this bell · Check Porters"
                            : warning !== 0 &&
                                s.grain >= need[0] + 3 &&
                                winterDue(s, warning) < need[warning]
                                ? "Grain waiting at the mill · Check Porters"
                                : activity,
            ];
        if (f.refuge) {
            const alert = passWarning(s);
            if (alert && t % bellEvery >= 106 && !fairAppeal(s))
                return alert;
        }
        if (f.refuge && t >= firstSnow && t % bellEvery < 106) {
            const r = f.refuge;
            return [
                passName(passSide(f.year)) +
                    " · " +
                    (r.meals.at(-1) ? "Party fed" : "No pack at the bell") +
                    " · " +
                    fed(r) +
                    "/" +
                    fairMeals,
                passStatus(s),
            ];
        }
        if (t >= docksAt && t < docksAt + 128)
            return ["The rye boat has docked", this.dock()[1]];
        if (fairAppeal(s))
            return [
                "Host a winter fair? · " + clock(firstSnow - t) + " to choose",
                "Feed guests for crowns · Optional",
            ];
        const lee = galeDistrict(s);
        if (lee !== undefined && t >= crosswind - 400 && t < crosswind + 140)
            return [
                villageNames[lee] +
                    (t < crosswind
                        ? " gale in " + clock(crosswind - t)
                        : " gale · Check windbreaks"),
                f.windward !== undefined && roofAt(s, f.windward)?.work !== spanLength
                    ? banks.find((b) => b.x === f.windward).name +
                        " bridge · " +
                        (t >= crosswind ? "Drifting" : "Drifts expected") +
                        " · See Porters"
                    : activity,
            ];
        if (f.fair && t >= firstSnow && t % bellEvery < 128) {
            const { to } = f.fair;
            const blocked = marketReason(s, to);
            const loss = lastSupper(s);
            return [
                villageNames[to] + " fair · " + fairTally(f.fair),
                loss
                    ? missedSupper(loss)
                    : blocked ||
                        fairPay(f.fair, f) +
                            (f.slate ? " earned · Collect at toll bridge" : " earned"),
            ];
        }
        if (t < lastTrade && t >= lastTrade - 235 && f.barges < 3)
            return ["Last call for rye · Trade", this.dock()[0]];
        if (t >= whiteout)
            return ["Blizzard · One extra grain per village", activity];
        if (t >= firstSnow && ready < farms.length)
            return [
                (farms.length - ready === 1
                    ? "One croft frozen"
                    : farms.length - ready + " crofts frozen") + " · Check Crofts",
                activity,
            ];
        const title = t >= firstSnow
            ? "Frost · All crofts sheltered"
            : this.ui.paused()
                ? "Harvest · Resume when ready"
                : "Harvest · " + ready + " of " + farms.length + " crofts sheltered";
        return [
            title,
            !cargo && t > 20
                ? (f.trade === "hold"
                    ? "Market sales stopped"
                    : f.trade === "sell"
                        ? "Selling freely"
                        : "Market retains 12 grain") +
                    " · " +
                    f.hands +
                    (f.hands === 1 ? " porter" : " porters")
                : activity,
        ];
    }
    draw() {
        const s = this.ui.world();
        if (this.last !== s)
            this.reset(s);
        const f = s.frost;
        if (!f)
            return;
        if (f.outcome) {
            this.strip.hidden = true;
            if (this.plan.open && this.mode === "council")
                this.plan.close();
            if (!this.lastResult && !document.querySelector("dialog[open]")) {
                if (this.firstLight &&
                    !matchMedia("(prefers-reduced-motion: reduce)").matches)
                    this.lights(s, newBeacon(f));
                else
                    this.end(s);
                this.firstLight = false;
                this.lastResult = true;
            }
            return;
        }
        this.strip.hidden = false;
        if (!this.dirty && this.drawn === s.tick)
            return;
        this.drawn = s.tick;
        this.dirty = false;
        const t = age(s), due = bellEvery - (t % bellEvery);
        const need = winterNeeds(s);
        const now = weatherName(s);
        const first = t < firstSnow;
        this.strip.dataset.weather = now;
        const summer = !!f.summer;
        const invitation = fairAppeal(s);
        const runningFair = t >= firstSnow ? f.fair : undefined;
        const high = passUnlocked(f);
        say("openWinter", high || invitation || f.fair ? "Fair" : "Plan");
        el("showpass").hidden = !high;
        const campAlert = !!f.refuge && !!passWarning(s);
        el("showpass").classList.toggle("stranded", campAlert);
        const quick = el("campQuick");
        quick.hidden = !high;
        if (high) {
            const refuge = f.refuge;
            const count = refuge ? fed(refuge) : 0;
            const left = fairMeals - (refuge?.meals.length ?? 0);
            const missed = !!refuge && count + left < lanternTarget;
            const display = campAlert
                ? "Help"
                : refuge
                    ? first
                        ? refuge.cache + "/2"
                        : count + "/" + (count >= lanternTarget ? fairMeals : lanternTarget)
                    : first
                        ? String(refugePrice) + "c"
                        : "Closed";
            if (quick.dataset.fed !== display)
                quick.dataset.fed = display;
            quick.classList.toggle("stranded", campAlert || missed);
            quick.classList.toggle("paid", count >= lanternTarget);
            const title = passName(passSide(f.year)) +
                " · " +
                (campAlert
                    ? passWarning(s).join(" · ")
                    : refuge
                        ? count +
                            " parties fed · " +
                            left +
                            " left · " +
                            refuge.cache +
                            " packs ready"
                        : first
                            ? refugePrice + " crowns for a winter refuge"
                            : "Sponsor next year");
            quick.title = title;
            quick.setAttribute("aria-label", "Camp · " + title);
        }
        say("showpass", campAlert ? "Camp!" : "Camp");
        el("openWinter").classList.toggle("invite", invitation);
        const fairButton = el("openWinter");
        if (!runningFair && fairButton.dataset.score) {
            delete fairButton.dataset.score;
            fairButton.removeAttribute("title");
            fairButton.classList.remove("tight");
        }
        if (runningFair) {
            const fair = runningFair;
            const button = fairButton;
            const left = fairMeals - fairBells(s), target = lanternTarget - fair.served;
            const out = left < target;
            const score = fairTally(fair, true);
            button.dataset.left =
                score + (target <= 0 ? " · ✓" : out ? " · ×" : " · " + left + " left");
            button.dataset.score =
                score + (target <= 0 ? "✓" : left === target ? "!" : out ? "×" : "");
            button.classList.toggle("tight", target > 0 && left === target);
            button.title =
                villageNames[fair.to] +
                    " fair · " +
                    fair.served +
                    " meals served · " +
                    left +
                    " left · " +
                    (out
                        ? "Too few for the " + (fair.masons ? "arch" : "lantern")
                        : target <= 0
                            ? "Survive until spring"
                            : target + " more needed");
            button.setAttribute("aria-label", button.title);
        }
        else if (invitation || f.fair) {
            const left = clock(firstSnow - t);
            el("openWinter").dataset.left = left;
            el("openWinter").setAttribute("aria-label", (invitation ? "Fair invitation · " : "Fair opens in ") +
                left +
                (invitation ? " left" : ""));
        }
        else if (el("openWinter").hasAttribute("data-left")) {
            delete el("openWinter").dataset.left;
            el("openWinter").removeAttribute("aria-label");
        }
        el("showfair").classList.toggle("invite", invitation);
        say("winterClock", summer ? "Summer" : next(s));
        say("winterBell", summer ? fairCount(f) + "/3 lit" : "Meal in " + clock(due));
        const pop = winterPopulation(s);
        for (const [i, h] of f.homes.entries()) {
            const button = el("hearth" + i);
            const food = i ? h.store : s.grain;
            const name = button.querySelector("b");
            const title = (honored(f, i) ? "✦ " : "") + villageNames[i];
            if (name.textContent !== title)
                name.textContent = title;
            button.classList.toggle("festival", f.fair?.to === i);
            const line = button.querySelector("em");
            const incoming = onTheWay(s, i);
            const net = incoming.soon - incoming.promised;
            const soon = !summer && food < need[i] && net > 0;
            const text = summer
                ? pop[i] + " people"
                : net < 0 && food + net < need[i]
                    ? food + "−" + -net + "/" + need[i]
                    : soon
                        ? food + "+" + net + "/" + need[i]
                        : food + " / " + need[i];
            if (line.textContent !== text)
                line.textContent = text;
            const fire = button.querySelector("i");
            fire.hidden = summer;
            if (fire.dataset.fire !== String(h.fire)) {
                fire.dataset.fire = String(h.fire);
                fire.innerHTML = icon.repeat(h.fire);
            }
            const danger = !summer && (food + net < need[i] || !pop[i]);
            button.classList.toggle("supplied", !!soon && !danger);
            button.classList.toggle("short", danger);
            button.classList.toggle("lastFlame", h.fire === 1);
            const detail = summer ? "" : inTransit(s, i, incoming);
            const label = summer
                ? title + " · " + pop[i] + " residents"
                : villageNames[i] +
                    " · " +
                    h.fire +
                    " flames · " +
                    food +
                    " grain here · " +
                    need[i] +
                    " needed at the next meal" +
                    (detail ? " · " + detail : "");
            if (button.title !== label)
                button.title = label;
        }
        if (!this.plan.open || this.mode !== "council")
            return;
        say("winterTitle", summer ? "Summer in the vale" : "Winter plan");
        say("showroads", summer ? "Bridges" : "Porters");
        say("showfood", summer ? "Villages" : "Hearths");
        say("winterTag", "Year " + f.year + " · " + now + " · Paused");
        say("snowSummary", (summer ? "No meal deadlines" : next(s) + "  ·  Meal in " + clock(due)) +
            "  ·  " +
            s.grain +
            " grain  ·  " +
            s.coins +
            " crowns");
        this.action("snowLoad", "", () => { });
        this.action("snowAgain", summer ? "Start harvest" : "", () => {
            this.plan.close();
            this.ui.pause(true);
            this.order({ type: "anotherWinter" }, "");
        });
        this.action("snowBack", this.ui.paused() ? "Keep paused" : "Pause & view", () => {
            this.ui.pause(true);
            this.plan.close();
        });
        this.action("snowGo", this.ui.paused() ? "Resume" : "Back to play", () => {
            this.ui.pause(false);
            this.plan.close();
        });
        for (const k of pages)
            el("show" + k).setAttribute("aria-pressed", String(k === this.tab));
        el("winterBody").dataset.page = this.tab;
        let markup = "";
        const bind = {};
        const control = (id, caption, click, disabled = false, pressed) => {
            bind[id] = click;
            return ('<button id="' +
                id +
                '" ' +
                (disabled ? "disabled" : "") +
                (pressed === undefined ? "" : ' aria-pressed="' + pressed + '"') +
                ">" +
                caption +
                "</button>");
        };
        const row = (label, description, button, risk = false, foot = "") => '<div class="snowRow' +
            (risk ? " scarce" : "") +
            '"><div><b>' +
            label +
            "</b><span>" +
            description +
            "</span>" +
            foot +
            "</div>" +
            button +
            "</div>";
        const rewardRow = (crewList = false) => {
            if (!f.slate)
                return "";
            const { carried, waiting } = slateHaul(s);
            const hauler = f.runs.find((r) => r.slate);
            const away = !bridgeOpen(s);
            const hint = away
                ? "Reopen the toll bridge"
                : !f.hands
                    ? "Assign a porter"
                    : hauler && crewList
                        ? "See quay trips below"
                        : hauler
                            ? resident(s.workers[hauler.worker - 1].name) +
                                " · " +
                                s.workers[hauler.worker - 1].phase
                            : "Porters take food first";
            return row("Masons · " +
                waiting +
                " stone at the quay" +
                (carried ? " · " + carried + " en route" : ""), hint, !f.hands
                ? control("slatePorter", "Assign 1", () => this.order({ type: "porters", hands: 1 }, "One porter assigned"))
                : hauler && crewList
                    ? ""
                    : hauler
                        ? control("followSlate", "Follow", () => this.follow(hauler.worker))
                        : control("slateVisit", "Visit", () => {
                            this.plan.close();
                            this.ui.bridge();
                        }), away || !f.hands);
        };
        const stable = () => {
            if (f.year < 2)
                return "";
            const pony = f.pony;
            if (!pony)
                return row("Bracken · Pack pony", "One porter leads 6 grain north and walks her home. She eats 1 grain per trip. Yours every winter.", control("buyPony", "Buy · " + ponyPrice + " crowns", () => this.order({ type: "pony", action: "buy" }, "Bracken is at the mill"), s.coins < ponyPrice));
            const trip = f.runs.find((r) => r.pony);
            const hand = trip && s.workers[trip.worker - 1];
            const packed = trip && hand && (hand.cargo || trip.returning);
            const villages = [1, 2].filter((i) => villageDoor(s, i));
            const space = villages.some((i) => porterRoom(s, i, need[i], ponyLoad));
            const fed = [1, 2].every((i) => {
                const due = onTheWay(s, i);
                return f.homes[i].store + due.soon - due.promised >= need[i];
            });
            const status = trip && hand
                ? (this.tab === "roads" ? "On duty" : resident(hand.name)) +
                    (hand.blocked
                        ? " · Road blocked"
                        : trip.returning
                            ? hand.cargo
                                ? " · Bringing 6 back"
                                : " · Leading her home"
                            : hand.cargo
                                ? " · 6 to " + villageNames[trip.to]
                                : " · Coming to the mill")
                : !pony.working
                    ? "Resting by the mill"
                    : summer
                        ? "Ready for harvest"
                        : !f.hands
                            ? "Assign a porter"
                            : !villages.length
                                ? "Both village roads cut off"
                                : !space && fed
                                    ? "Waiting · Both suppers covered"
                                    : !space
                                        ? "Six spaces needed after oven and porter loads"
                                        : s.grain - onTheWay(s, 0).promised <
                                            need[0] + ponyLoad + 1
                                            ? "Needs 7 spare grain at the mill"
                                            : f.runs.length >= f.hands
                                                ? "All porters on trips"
                                                : "Ready for the next full load";
            return row("Bracken · " + status, pony.delivered +
                " grain delivered · " +
                pony.trips +
                " eaten since purchase" +
                (trip && !pony.working ? " · Rests after this trip" : ""), control("ponyWork", pony.working ? "Rest" : "Work", () => this.order({ type: "pony", action: pony.working ? "rest" : "work" }, pony.working
                ? "Rest at the mill after current trip"
                : "Carry 6 grain · Eat 1 on departure")) +
                (trip && this.tab === "roads"
                    ? ""
                    : control("ponyVisit", packed ? "Follow" : "Visit mill", () => packed ? this.follow(trip.worker) : this.locate(s.sites[0]))));
        };
        const rescue = neighborAid(s, need);
        const outbound = f.runs.find((r) => r.from);
        const connectedRoad = linkedBanks(s);
        const sharing = () => {
            const from = outbound?.from ?? rescue?.from;
            const lead = from
                ? villageNames[from] + " → " + villageNames[from === 1 ? 2 : 1]
                : "Village deliveries";
            const hint = !connectedRoad
                ? "Pave the road between villages to share supplies."
                : outbound
                    ? (s.workers[outbound.worker - 1].cargo
                        ? "3 grain on the way"
                        : "Collecting 3 grain") +
                        (f.shared ? " · " + f.shared + " shared so far" : "")
                    : !f.hands
                        ? "Assign a porter to deliver supplies."
                        : !villageDoor(s, 1) || !villageDoor(s, 2)
                            ? "Reconnect both villages."
                            : rescue
                                ? "A porter can bring 3 grain. The donor keeps the next meal."
                                : "When a village runs short, its neighbor can send 3 grain and keep its own next meal.";
            return row(lead + (f.sharing ? " · Sharing" : ""), hint +
                (f.reserve && !summer && connectedRoad && secondMeal(s, f.priority)
                    ? " " +
                        villageNames[f.priority] +
                        " keeps two meals before sharing."
                    : ""), connectedRoad
                ? control("winterShare", f.sharing ? "Keep local" : "Share grain", () => this.order({ type: "winterShare", on: !f.sharing }, f.sharing
                    ? "Sharing off · Porters finish current trips"
                    : "Sharing on · Porters can use the north road"), false, !!f.sharing)
                : control("winterLink", "Link villages", () => {
                    this.ui.pause(true);
                    this.plan.close();
                    this.ui.link();
                }), !!rescue && !f.sharing);
        };
        const shelf = (i, stock) => stock + (i ? "/" + villageCapacity(s, i) : "") + " grain";
        // Make the next two bells legible here, while everything is paused.
        // Future harvests do not contribute to the estimate on the strip.
        const supperAhead = (i, loads, net) => {
            if (!i || summer)
                return "";
            const next = secondMeal(s, i);
            const bread = !loads.batch ? plannedLoaf(s, i) : undefined;
            const hold = f.reserve && f.priority === i;
            const target = pantryGoal(s, i, need[i]);
            const parts = [
                next && net >= 0
                    ? "After this meal · " + net + "/" + next + " for next"
                    : "",
                bread
                    ? "Oven +" +
                        bread.amount +
                        " in ~" +
                        clock(bread.ticks) +
                        (next && net < next && bread.ticks > due + bellEvery
                            ? " · Late for both meals"
                            : bread.ticks > due
                                ? " · After bell"
                                : " · Uncut")
                    : "",
                hold
                    ? target < need[i] + next
                        ? "2 meals need " + (need[i] + next) + " · Stores hold " + target
                        : "Porters aim for " + target + " grain"
                    : "",
            ].filter(Boolean);
            return parts.length
                ? '<small class="mealAhead">' + parts.join(" · ") + "</small>"
                : "";
        };
        const holdFood = (i) => {
            if (!i ||
                summer ||
                (!secondMeal(s, i) && !(f.reserve && f.priority === i)))
                return "";
            const held = !!f.reserve && f.priority === i;
            return control("keepAhead" + i, held ? "Release hold" : "Hold 2 meals", () => this.order(held
                ? { type: "winterPriority", to: 0 }
                : { type: "winterPriority", to: i, reserve: true }, held
                ? "Balancing deliveries"
                : villageNames[i] +
                    (f.hands
                        ? " · Calling local hands and stocking ahead"
                        : " · Assign a porter to stock up")), false, held);
        };
        const land = (i) => {
            if (!i || !villageDoor(s, i))
                return "";
            const b = banks[i - 1];
            if (expanded(s, b)) {
                const site = upland(b);
                const workshop = s.sites.find((h) => uplandAt(h) === site);
                if (workshop && workshop.kind !== site.kind)
                    return "";
                if (workshop)
                    return control("hearthSite" + i, site.name, () => this.locate(workshop));
                return control("hearthFind" + i, site.name, () => {
                    this.ui.pause(true);
                    this.plan.close();
                    this.ui.prospect(b);
                });
            }
            return control("hearthGrow" + i, "More land", () => {
                this.ui.pause(true);
                this.plan.close();
                this.ui.cross(b, "land");
            });
        };
        const bridges = () => {
            const target = s.frost?.windward;
            const routes = winterRoads(s);
            const titled = banks.find((b) => b.x === target);
            const slot = t === 0 && summer
                ? "next winter"
                : t < crosswind
                    ? "in " + clock(crosswind - t)
                    : "now";
            const ready = target !== undefined && roofAt(s, target)?.work === spanLength;
            const advice = !target
                ? "No gales this year. A permanent roof keeps a bridge clear in future gales."
                : ready
                    ? titled.name + " is sheltered. Its roof will keep the road clear."
                    : titled.name +
                        " bridge · Snowdrifts " +
                        slot +
                        ". Covered bridges stay clear.";
            let html = roadTable(routes, !!target) +
                '<p class="tip">Time and bridge from mill to village. The toll bridge serves trade. ' +
                advice +
                "</p>";
            for (const b of banks) {
                const x = b.x, link = s.crossings?.find((c) => c.x === x), project = roofAt(s, x);
                const closed = !link || link.work !== spanLength;
                const done = project?.work === spanLength;
                const why = roofReason(s, x);
                const activity = project?.builder
                    ? s.workers[project.builder - 1]
                    : undefined;
                const title = b.name +
                    (closed ? " crossing" : " bridge") +
                    (done
                        ? " · Covered"
                        : x === target
                            ? icySpan(s) === x
                                ? " · Drifting"
                                : " · In gale path"
                            : "");
                const label = closed
                    ? link
                        ? "Building · " + Math.floor((100 * link.work) / spanLength) + "%"
                        : approachLabel(crossingQuote(s, b))
                    : project
                        ? done
                            ? "Sheltered through every winter"
                            : activity
                                ? resident(activity.name) +
                                    " · " +
                                    (activity.blocked
                                        ? "Route blocked"
                                        : activity.phase === "Roofing bridge"
                                            ? "Roof " +
                                                Math.floor((project.work * 100) / spanLength) +
                                                "%"
                                            : activity.phase)
                                : "Waiting for a builder"
                        : "Roof · " +
                            roofCost.crowns +
                            " crowns + " +
                            roofCost.stone +
                            " stone · " +
                            (why || s.stone + " stone in stock");
                const pick = closed
                    ? control("winterCross" + x, link ? "Watch" : "Plan bridge", () => {
                        // A quote is still a planning action. Keep the player
                        // paused until they explicitly resume to start the job.
                        if (!link)
                            this.ui.pause(true);
                        this.plan.close();
                        this.ui.cross(b, "bridge");
                    })
                    : (!project
                        ? control("roof" + x, "Build roof", () => this.order({ type: "bridgeRoof", x }, b.name +
                            " roof ordered · Builder collects timber at the mill"), !!why)
                        : activity
                            ? control("followRoofer" + x, "Follow", () => this.follow(activity.id))
                            : "") +
                        control("winterSpan" + x, project && !done ? "Bridge" : "View", () => {
                            this.plan.close();
                            this.ui.deck(b);
                        });
                const effect = benefit(routes, banks.indexOf(b), closed, !!target);
                html += row(title, label, pick, target === x && !ready && !project, effect ? '<small class="faster">' + effect + "</small>" : "");
            }
            return html;
        };
        if (summer && this.tab === "food") {
            markup =
                '<p class="tip">Build at your pace. ' +
                    (f.summer === "rebuild"
                        ? "Recovery crews can quarry and harvest freely."
                        : "One summer crop per field, two at the spring. Stone per year · Ledge 4, ridge 3, town 2.") +
                    " Start harvest when ready for year " +
                    f.year +
                    ". You’ll begin paused.</p>";
            for (const [id, name] of villageNames.entries()) {
                const to = id;
                const place = villageDoor(s, to) ?? fairMarket(s, to, false);
                markup += row((honored(f, id) ? "✦ " : "◇ ") + name, pop[id] +
                    " people · " +
                    shelf(to, id ? f.homes[id].store : s.grain) +
                    " · " +
                    need[id] +
                    " per harvest meal", place
                    ? control("hearthVisit" + id, "Visit", () => this.locate(place)) +
                        land(to)
                    : "", !pop[id] || !villageDoor(s, to));
            }
            markup +=
                '<p class="tip">' +
                    fairCount(f) +
                    " of 3 lanterns lit. " +
                    (fairCount(f) === 3
                        ? "The Three Fires are lit. Invite masons to turn a fair arch to stone."
                        : "Choose an unlit market to light another village. Masons offer stone in place of crowns.") +
                    "</p>";
        }
        else if (this.tab === "food") {
            markup =
                '<p class="tip">A full meal every 20s restores a flame. Missing one costs a flame. Hold 2 meals calls local hands and sends grain early to one village. Fewer hands may be free elsewhere.</p>';
            markup += f.homes
                .map((h, id) => {
                const i = id;
                const store = i ? h.store : s.grain;
                const loads = onTheWay(s, i);
                const stock = inTransit(s, i, loads);
                const net = store + loads.soon - loads.promised - need[i];
                const balance = net < 0
                    ? -net + " short"
                    : i && secondMeal(s, i)
                        ? "Ready"
                        : net > 0
                            ? net + " left after meal"
                            : "Just enough";
                const home = villageDoor(s, i);
                const label = villageNames[i] +
                    " · " +
                    shelf(i, store) +
                    " · " +
                    need[i] +
                    " needed" +
                    (dairySupplied(s, t + due, id) ? " after milk" : "");
                const cause = !pop[i]
                    ? "No residents"
                    : !home
                        ? "Road cut off"
                        : stock
                            ? stock
                            : i === 0
                                ? "Mill stores"
                                : store < need[i]
                                    ? "No load coming"
                                    : pop[i] + " residents";
                return row(label, icon.repeat(h.fire) +
                    " " +
                    (pop[i] && home ? balance + " · " : "") +
                    cause, (home ? holdFood(i) : "") +
                    control("hearthVisit" + i, home ? "Visit" : "Find route", () => {
                        if (home)
                            this.locate(home);
                        else {
                            this.plan.close();
                            this.ui.preview({ x: banks[i - 1].center, z: -48 });
                        }
                    }) +
                    land(i), !home || !pop[i] || net < 0, (home ? supperAhead(i, loads, net) : "") + history(h));
            })
                .join("");
            const running = protectedFields(s);
            markup +=
                '<p class="tip">' +
                    (first
                        ? "Shelter keeps fields growing in frost. "
                        : "Dirt roads are slow in snow. ") +
                    running +
                    (running === 1
                        ? " croft ready for winter · "
                        : " crofts ready for winter · ") +
                    f.hands +
                    (f.hands === 1 ? " porter." : " porters.") +
                    " Use Trade for market sales and rye.</p>";
        }
        else if (this.tab === "pass") {
            markup = passPanel(s, control, (i) => this.order({ type: "refuge", from: i }, !i
                ? "Finish this load and free the worker"
                : f.refuge
                    ? "Next collection · " + villageNames[i]
                    : "Refuge funded for this winter"), () => {
                this.plan.close();
                this.ui.pass(passSide(f.year));
            }, (id) => this.follow(id), () => this.order({ type: "winterPriority", to: 0 }, "Hold released · The next village meal stays protected"));
        }
        else if (this.tab === "fair") {
            const open = t >= docksAt && t < firstSnow;
            const fair = f.fair;
            const timing = summer
                ? "Invitations reopen at harvest when the boat docks."
                : t < docksAt
                    ? "The boat arrives in " + clock(docksAt - t) + "."
                    : open
                        ? "Pick one host before frost in " + clock(firstSnow - t) + "."
                        : "The invitations have closed.";
            const offer = f.year >= 2 && first;
            if (fair && !first) {
                const bells = fairBells(s);
                const left = fairMeals - bells;
                const required = Math.max(0, lanternTarget - fair.served);
                const goal = required > left
                    ? "Lantern out of reach this year · Keep the hearths lit"
                    : !required
                        ? "Survive to the thaw to keep the " +
                            (fair.masons ? "stone arch" : "lantern")
                        : required +
                            " more for " +
                            (fair.masons ? "a stone arch" : "a lantern") +
                            " · " +
                            left +
                            " meals left";
                const ledger = Array.from({ length: fairMeals }, (_, j) => '<i class="' + lampAt(fair, bells, j) + '"></i>').join("");
                markup =
                    '<div class="fairRun"><b>' +
                        villageNames[fair.to] +
                        (fair.masons ? " · Masons’ fair" : " · " + guests[fair.to].name) +
                        "</b><span>" +
                        fairTally(fair) +
                        " · " +
                        fairPay(fair, f) +
                        ' earned</span><div aria-hidden="true">' +
                        ledger +
                        "</div>" +
                        goal +
                        "</div>";
                if (fair.masons) {
                    markup +=
                        '<p class="tip">Every village must eat and have an open road. ' +
                            (fair.served % 2
                                ? "Next shared meal earns a block."
                                : "Two shared meals earn a block.") +
                            "</p>";
                }
                else
                    markup +=
                        '<p class="tip">Feed ' +
                            villageNames[fair.to] +
                            " at each bell and keep the market connected for " +
                            fairPrice(f, fair.to) +
                            " crowns.</p>";
                const loss = fair.missed?.at(-1);
                if (loss)
                    markup +=
                        '<p class="fairResult">' +
                            missedSupper(loss) +
                            (loss.n === bells ? "" : " · Recovered") +
                            "</p>";
                else if (f.missedPledge !== undefined) {
                    const miss = f.missedPledge;
                    const affected = miss === "market"
                        ? "Market cut off"
                        : villageNames[miss] +
                            (f.homes[miss].shortage?.at === t - (t % bellEvery)
                                ? " ran short"
                                : " cut off");
                    markup +=
                        '<p class="fairResult">Last meal didn’t count · ' +
                            affected +
                            ".</p>";
                }
            }
            else {
                markup =
                    '<p class="tip">' +
                        timing +
                        (!first
                            ? " No guests this winter. Try again when the boat docks next harvest."
                            : " Serve " +
                                lanternTarget +
                                " of " +
                                fairMeals +
                                " meals and survive to light a lantern.") +
                        "</p>";
                if (first && f.lastHost !== undefined) {
                    const name = villageNames[f.lastHost];
                    markup +=
                        '<p class="tip"><b>' +
                            name +
                            "</b> still has last year’s goods. Repeat sales pay " +
                            fairPrice(f, f.lastHost) +
                            " crowns per meal. Choose a different host or invite masons to restore the " +
                            guests[f.lastHost].reward +
                            " crown rate next year.</p>";
                }
                if (offer)
                    markup +=
                        '<div class="fairOffer"><div><b>Crowns</b>Feed the host. Get paid each meal.</div><div><b>Stone</b>Feed all three. Keep roads open. Masons eat +' +
                            masonPortions +
                            " per village. Earn 1 stone every two meals and an arch at " +
                            lanternTarget +
                            ".</div></div>";
            }
            for (const [n, g] of guests.entries()) {
                const i = n;
                const active = fair?.to === i;
                const market = fairMarket(s, i);
                const reason = fairReason(s, i);
                const canVisit = market ?? fairMarket(s, i, false) ?? fairWork(s, i);
                const mark = stoneArch(f, i)
                    ? " ✦ Stone arch"
                    : honored(f, i)
                        ? " ✦"
                        : "";
                if (!first) {
                    const door = villageDoor(s, i);
                    const stock = i ? f.homes[i].store : s.grain;
                    const due = onTheWay(s, i);
                    const balance = stock + due.soon - due.promised - need[i];
                    const short = balance < 0;
                    const road = !door || !!(active && !market);
                    const place = active && canVisit ? canVisit : (door ?? canVisit);
                    const line = road
                        ? active
                            ? marketReason(s, i)
                            : "Open the road"
                        : short && due.late
                            ? "Grain due after bell"
                            : short
                                ? "Short " + -balance + " grain"
                                : due.soon && stock < need[i]
                                    ? due.soon + " due before bell"
                                    : "Ready";
                    markup += row(villageNames[i] + (active ? " · Host" : ""), stock +
                        "/" +
                        need[i] +
                        " grain · " +
                        (due.promised ? due.promised + " going out · " : "") +
                        line, (door ? holdFood(i) : "") +
                        (short
                            ? control("routeFood" + i, i ? "Porters" : "Trade", () => el(i ? "showroads" : "showtrade").click())
                            : "") +
                        (place
                            ? control("marketVisit" + i, "Visit", () => this.locate(place))
                            : ""), short || road, door ? supperAhead(i, due, balance) : "");
                    continue;
                }
                const invite = (masons) => {
                    const cancel = active && !!fair?.masons === masons;
                    const title = cancel
                        ? "Withdraw"
                        : masons
                            ? "Stone"
                            : offer
                                ? "Crowns"
                                : "Host";
                    return control((masons ? "masons" : "invite") + i, title, () => this.order(cancel
                        ? { type: "winterFair", to: null }
                        : masons
                            ? { type: "winterFair", to: i, masons: true }
                            : { type: "winterFair", to: i }, cancel
                        ? "Invitation withdrawn"
                        : villageNames[i] +
                            " · " +
                            (masons
                                ? "Masons invited · Serve all three villages"
                                : "Guests pay " + fairPrice(f, i) + " crowns per meal")), !cancel && !!reason, cancel);
                };
                const service = "Spend " +
                    g.grain +
                    " extra grain per meal" +
                    (active && fair.masons
                        ? " + 1 in each village"
                        : " · Earn " +
                            fairPrice(f, i) +
                            " crowns" +
                            (i === f.lastHost ? " · Repeat booking" : ""));
                const winter = first && active
                    ? "First snow · " +
                        winterNeeds(s, firstSnow)
                            .map((qty, k) => villageNames[k] + " " + qty)
                            .join(" · ")
                    : "";
                const caption = active
                    ? fair.masons
                        ? " · Masons"
                        : " · Crowns"
                    : "";
                markup += row(villageNames[i] + mark + " · " + g.name + caption, service +
                    (open && reason
                        ? " · " + reason
                        : active && (!market || !villageDoor(s, i))
                            ? " · " + marketReason(s, i)
                            : market?.bakery === "ordered"
                                ? " · Closed during oven work"
                                : ""), (open ? invite(false) + (offer ? invite(true) : "") : "") +
                    (canVisit
                        ? control("marketVisit" + i, "Visit", () => this.locate(canVisit))
                        : ""), active && (!market || !villageDoor(s, i)), winter ? '<small class="faster">' + winter + "</small>" : "");
            }
            markup +=
                '<p class="tip">' +
                    fairCount(f) +
                    " / 3 lanterns lit · " +
                    (fairCount(f) === 3
                        ? "The Three Fires are burning."
                        : first
                            ? "Light all three over successive winters. Hosting is optional."
                            : "Each market can light one lantern.") +
                    "</p>";
            if (f.refuge)
                markup += row(passName(passSide(f.year)) +
                    " · " +
                    fed(f.refuge) +
                    "/" +
                    fairMeals +
                    " fed", passStatus(s), control("passManage", "Camp", () => el("showpass").click()));
        }
        else if (this.tab === "trade") {
            markup = summer
                ? '<p class="tip"><b>Grain sales</b> · The same rule stays in place at harvest.</p>'
                : '<p class="tip"><b>Grain sales</b> · Keep 12 reserves grain for meals and porters.</p>';
            if (f.summer === "rebuild") {
                const left = recoveryTrade(s);
                markup =
                    '<p class="tip"><b>Rebuilding · ' +
                        left +
                        (left === 1 ? " sale" : " sales") +
                        " left</b> · Traders collect 6 loads across all attempts at this summer. Crops keep growing for food. Normal trade returns at harvest.</p>";
            }
            const choices = [
                ["sell", "Sell freely"],
                ["surplus", "Keep 12"],
                ["hold", "Stop sales"],
            ];
            markup +=
                '<div class="snowChoice">' +
                    choices
                        .map(([trade, title]) => control("policy" + trade, title, () => this.order({ type: "winterTrade", trade }, "Market policy · " + title), false, f.trade === trade))
                        .join("") +
                    "</div>";
            if (!summer) {
                const left = f.bought - f.landed;
                const error = ryeReason(s);
                markup += row(winterLot +
                    " rye for " +
                    winterPrice +
                    " crowns · " +
                    (3 - f.barges) +
                    " left", (left
                    ? left + (t < docksAt ? " ordered. " : " awaiting delivery. ")
                    : "") +
                    (error ||
                        (t < docksAt
                            ? "Pay now. Unloading takes 6s per lot."
                            : "6s to unload, then porters collect it.")), control("orderRye", t < docksAt ? "Order rye" : "Buy rye", () => this.order({ type: "barge" }, f.inbound || t < docksAt
                    ? "Rye ordered · Watch the boat at the toll bridge"
                    : "Crane lifting rye · Porters fetch each sack"), !!error));
                markup += row("Rye boat · " + this.dock()[0], f.landed +
                    " rye brought home · " +
                    f.hands +
                    (f.hands === 1 ? " porter" : " porters"), control("winterDock", t < docksAt - passageTicks ||
                    t >= lastTrade + turnTicks + passageTicks
                    ? "Visit bridge"
                    : "Watch boat", () => {
                    this.plan.close();
                    this.ui.bridge();
                }));
            }
        }
        else if (this.tab === "fields") {
            markup =
                '<p class="tip">North walls take a hit at frost and blizzard. Fix to 3/3 with 1 stone, or brace to 2/3 with timber and keep the stone.</p>';
            const wind = galeDistrict(s);
            if (wind !== undefined && t < crosswind)
                markup +=
                    '<p class="windNote">' +
                        villageNames[wind] +
                        (summer
                            ? " faces another gale next winter"
                            : " faces another gale in " + clock(crosswind - t)) +
                        ".</p>";
            const quarries = s.sites.filter((q) => q.kind === "quarry" && complete(q) && reachable(s, q));
            const left = quarries.reduce((n, h) => n + cutsLeft(s, h), 0);
            const ridge = quarries.find((h) => uplandAt(h) === ledge && cutsLeft(s, h)) ??
                quarries.find((h) => outpost(h) && cutsLeft(s, h)) ??
                quarries.find((h) => cutsLeft(s, h)) ??
                quarries[0];
            const ready = ridge
                ? Math.max(0, Math.ceil((ridge.ready - s.tick) / 20))
                : 0;
            const carrying = s.workers.filter((w) => w.phase === "Hauling stone").length;
            const hint = carrying
                ? carrying + " on the way"
                : cold(s)
                    ? "Closed for winter"
                    : ridge && !left
                        ? "Worked out until thaw"
                        : ridge
                            ? ready
                                ? "Next cut in " + ready + "s"
                                : "Open"
                            : "Build a quarry to stock stone";
            markup += row(s.stone + " stone · " + hint, ridge
                ? f.summer === "rebuild"
                    ? "Restock stone freely while rebuilding."
                    : cold(s)
                        ? "Thaw opens 4 blocks at the slate ledge, 3 on the ridge and 2 per town quarry."
                        : left === 0
                            ? "Open another quarry for 2 blocks or brace walls with timber."
                            : left +
                                (left === 1 ? " cut" : " cuts") +
                                " left this year · Slate ledge 4, ridge 3, town 2. " +
                                (summer
                                    ? "Summer cuts count toward harvest."
                                    : "Cuts take 30s to return at the ledge, 45s on the ridge, 90s in town. All close at frost.")
                : "The north ridge yields stone twice as fast.", ridge ? control("visitQuarry", "Quarry", () => this.locate(ridge)) : "");
            const crops = winterFields(s);
            if (!crops.length)
                markup += "<p>Build a croft to grow grain.</p>";
            const upper = crops.filter((h) => upperCroft(s, h));
            const a = f.flock;
            const focus = upper.find((h) => h.id === (a?.site ?? this.grazing)) ?? upper[0];
            if (focus && (a || first)) {
                const to = district(focus), spot = villageNames[to] + " · #" + focus.id;
                const warm = uplandAt(focus) === spring;
                const safety = warm
                    ? "Warm spring"
                    : sheltered(s, focus)
                        ? "Sheltered"
                        : "Needs a north wall by frost";
                const lease = leaseReason(s, focus);
                const w = a?.worker ? s.workers[a.worker - 1] : undefined;
                const visit = control("visitPasture", "Visit", () => this.locate(focus));
                const order = (action, msg) => this.order({ type: "flock", id: focus.id, action }, msg);
                const message = a && flockStatus(s, focus);
                let buttons = "", detail = "";
                if (!a) {
                    detail =
                        "One shepherd replaces grain farming here until spring. Each meal, deliver milk to a local cottage or sell cheese at a local market.";
                    buttons = control("leaseFlock", "Lease sheep · " + leasePrice, () => order("milk", "Shepherd called · Delivering milk at harvest"), !!lease);
                    if (upper.length > 1)
                        buttons += control("nextPasture", "Next croft", () => {
                            this.grazing =
                                upper[(upper.indexOf(focus) + 1) % upper.length].id;
                            this.dirty = true;
                            this.draw();
                            this.showRow("nextPasture");
                        });
                    buttons += visit;
                }
                else {
                    const trade = fairMarket(s, to);
                    buttons =
                        control("feedMilk", "Milk", () => order("milk", "Milk goes to a cottage here"), false, a.mode === "milk") +
                            control("sellCheese", "Cheese · " + cheesePrice, () => order("cheese", "Cheese goes straight to market"), !trade, a.mode === "cheese") +
                            (w
                                ? control("seeShepherd", "Follow", () => this.follow(w.id))
                                : "") +
                            visit;
                    const qty = f.dairy?.batches ?? 0;
                    detail =
                        (w ? resident(w.name) + " · " : "") +
                            message +
                            (trade ? "" : " · Connect a local market for cheese") +
                            " · " +
                            qty +
                            (qty === 1 ? " milk delivery" : " milk deliveries") +
                            " · " +
                            (f.dairy?.earned ?? 0) +
                            " crowns earned";
                }
                const warn = a ? !!foldBlocked(s, focus) || !!w?.blocked : !!lease;
                const { milk, cheese, lane } = dairyForecast(s, focus);
                const duration = (ticks) => ticks === undefined ? "no route" : (ticks / 20).toFixed(1) + "s";
                const plan = lane
                    ? control("planDairy", "Plan road · " + lane.cost, () => {
                        this.plan.close();
                        this.ui.lane(lane.pins);
                    })
                    : "";
                const trip = a?.mode === "cheese" ? cheese : milk;
                const riskText = trip && trip > bellEvery ? " · May miss a meal" : "";
                markup +=
                    '<section class="foldOffer">' +
                        row((a ? "Sheep · " : "Pasture · ") + spot + " · " + safety, detail + (lease && !a ? " · " + lease : ""), buttons, warn) +
                        "<p>Milk replaces up to " +
                        milkPortions +
                        " grain here. Keep at least 1 per meal. Cheese earns " +
                        cheesePrice +
                        " crowns instead. Six sales cover the lease. " +
                        (a ? "Only deliveries count." : "Lease before first snow.") +
                        '</p><div class="foldRoad"><span>Frost round trip · Milk ≈ ' +
                        duration(milk) +
                        " · Cheese ≈ " +
                        duration(cheese) +
                        " · Meals 20s apart" +
                        riskText +
                        (lane
                            ? "<br>Paved " +
                                (a?.mode === "cheese" ? "cheese" : "milk") +
                                " route ≈ " +
                                duration(lane.ticks)
                            : "") +
                        "</span>" +
                        plan +
                        "</div>" +
                        (a
                            ? '<div class="foldRelease">Free the shepherd and regrow grain. No refund.' +
                                control("leaveFlock", "End lease", () => order("release", "Lease ended · Grain growing again")) +
                                "</div>"
                            : "") +
                        "</section>";
            }
            else if (!upper.length && first && banks.some((b) => expanded(s, b))) {
                markup +=
                    '<p class="tip">Build an upland croft on cleared land to keep sheep for milk or cheese.</p>';
            }
            // This batch is only a shortcut. Every selected repair uses the
            // normal order stream and competes for an actual crew and block.
            const risk = crops
                .flatMap((h) => {
                const wall = windbreak(s, h);
                return uplandAt(h) !== spring &&
                    wall &&
                    complete(wall) &&
                    !wall.request &&
                    !wall.closing &&
                    !claimed(s, wall) &&
                    reachable(s, wall) &&
                    wall.hp < strength(wall) &&
                    wall.hp <= blowsLeft(s, h)
                    ? [wall]
                    : [];
            })
                .sort((a, b) => a.hp - b.hp || a.id - b.id);
            const needStone = risk.filter((w) => w.masonry).length;
            if (risk.length > 1 && needStone <= s.stone)
                markup +=
                    '<div class="stormCrew">' +
                        control("mendAtRisk", "Repair " +
                            risk.length +
                            " at risk" +
                            (needStone ? " · " + needStone + " stone" : ""), () => {
                            for (const wall of risk)
                                this.issue({ type: "repair", id: wall.id, tick: s.tick }, "Repairs queued · " + risk.length + " windbreaks");
                        }) +
                        "</div>";
            else if (risk.length +
                crops.filter((h) => {
                    const a = windbreak(s, h);
                    return a?.repair && a.hp < strength(a) && a.hp <= blowsLeft(s, h);
                }).length >
                1)
                markup +=
                    '<div class="stormCrew"><span>' +
                        (needStone > s.stone
                            ? "Low stone · Choose walls below"
                            : "Builders on the way") +
                        "</span></div>";
            for (const h of crops) {
                const warm = uplandAt(h) === spring;
                const wall = warm ? undefined : windbreak(s, h);
                const covered = sheltered(s, h);
                const label = (bankAt(h)?.name ?? "Oakmoot") + " · #" + h.id;
                const why = !reachable(s, h)
                    ? "Route blocked"
                    : !covered && cold(s)
                        ? frozenReason(s, h)
                        : warm
                            ? "Warm spring · No wall needed"
                            : !wall
                                ? cold(s)
                                    ? "Frozen · Needs a north wall"
                                    : "Exposed to frost"
                                : !complete(wall)
                                    ? wall.bracing
                                        ? "Bracing with timber"
                                        : wall.upgrade
                                            ? wall.masonry
                                                ? "Rebuilding in stone"
                                                : "Facing in stone"
                                            : wall.repair
                                                ? "Under repair"
                                                : "Building windbreak"
                                    : !wall.hp
                                        ? "Breached · No protection"
                                        : !covered
                                            ? "Open gate lets in frost"
                                            : (wall.masonry ? "Stone " : "Timber ") +
                                                wall.hp +
                                                "/" +
                                                strength(wall) +
                                                (wall.hp === 1 && blowsLeft(s, h) > 0
                                                    ? " · Next hit breaks"
                                                    : wall.hp <= blowsLeft(s, h)
                                                        ? " · At risk"
                                                        : " · Safe to thaw");
                const proposal = wallCell(h);
                const busy = !!wall &&
                    (!!wall.request ||
                        !complete(wall) ||
                        !!wall.closing ||
                        claimed(s, wall));
                const upgrade = wall?.hp === 2 && !wall.masonry;
                const cmd = wall && !busy && covered && upgrade && s.stone && reachable(s, wall)
                    ? "masonry"
                    : wall && !busy && wall.hp < strength(wall) && reachable(s, wall)
                        ? "repair"
                        : undefined;
                let act = warm
                    ? ""
                    : wall
                        ? cmd
                            ? control("protect" + h.id, cmd === "masonry"
                                ? "Stone · 1"
                                : !wall.masonry
                                    ? "Repair"
                                    : s.stone
                                        ? "Fix · 1 stone"
                                        : wall.hp < 2
                                            ? "Brace · 2/3"
                                            : "Need stone", () => this.issue({ type: cmd, id: wall.id, tick: s.tick }, cmd === "repair" && wall.masonry && !s.stone
                                ? "Timber brace queued · Restores 2/3"
                                : cmd === "repair" && !wall.masonry
                                    ? "Timber repair ordered"
                                    : "Stonework ordered · 1 stone"), cmd === "repair" && stoneNeeded(s, wall) && !s.stone)
                            : ""
                        : control("protect" + h.id, "Build wall", () => this.issue({ type: "build", plans: [proposal], tick: s.tick }, "Windbreak queued north of croft #" + h.id), !!reason(s, proposal));
                if (wall && !warm && cmd === "repair" && s.stone && canBrace(s, wall))
                    act += control("brace" + h.id, "Brace · 2/3", () => this.issue({ type: "brace", id: wall.id, tick: s.tick }, "Timber ordered · Kept your stone"));
                if ((!act ||
                    (wall?.masonry && wall.hp >= 2 && wall.hp > blowsLeft(s, h))) &&
                    covered &&
                    !busy &&
                    !h.cart &&
                    !pasture(s, h))
                    act += control("fieldCart" + h.id, "Cart · " + cartCost, () => this.issue({ type: "cart", id: h.id, tick: s.tick }, "Cart ready · +3 on mill trips only"), s.coins < cartCost);
                markup += row(label + (pasture(s, h) ? " · Sheep" : h.cart ? " · Cart" : ""), f.summer === "peace" && !pasture(s, h)
                    ? (summerCrops(s, h)
                        ? summerCrops(s, h) === 1
                            ? "1 summer crop left"
                            : "2 summer crops left"
                        : "Summer crop cut") +
                        " · " +
                        why
                    : why, act + control("see" + h.id, "Visit", () => this.locate(h)), !busy &&
                    (!covered || (!!wall && wall.hp === 1 && blowsLeft(s, h) > 0)));
            }
            markup +=
                '<p class="tip">' +
                    s.stone +
                    (cold(s) ? " stone left · Carts cost " : " stone · Carts cost ") +
                    cartCost +
                    " crowns. +3 grain on mill trips only.</p>";
        }
        else {
            if (summer)
                markup = bridges();
            else {
                markup = row("Porters · " + f.hands + " of " + s.workers.length, "Up to " +
                    maxPorters +
                    " at a time · " +
                    (f.pony ? "3 on foot, 6 with Bracken." : "3 grain each.") +
                    " Current trips finish.", control("lessWinter", "−", () => this.order({ type: "porters", hands: f.hands - 1 }, "Porter limit lowered"), !f.hands) +
                    "<strong>" +
                    f.hands +
                    "</strong>" +
                    control("moreWinter", "+", () => this.order({ type: "porters", hands: f.hands + 1 }, "Porter limit raised"), f.hands >= maxPorters));
                markup +=
                    '<p class="tip">' +
                        (f.reserve
                            ? villageNames[f.priority] +
                                " · Aiming for two meals. Choose a delivery preference to end the hold."
                            : "Balance both villages or favor one by a meal.") +
                        "</p>" +
                        '<div class="snowChoice">' +
                        ["Balance", "Alderbank", "Eastmere"]
                            .map((name, i) => control("first" + i, name, () => this.order({ type: "winterPriority", to: i }, i ? "Favoring " + name : "Balancing deliveries"), false, !f.reserve && f.priority === i))
                            .join("") +
                        "</div>";
                markup += stable() + sharing();
                markup += rewardRow(true);
                for (const r of f.runs) {
                    const w = s.workers[r.worker - 1];
                    const eta = deliveryTime(s, r);
                    const route = porterWay(s, r);
                    markup += row(resident(w.name) +
                        (r.pony ? " with Bracken · " : " · ") +
                        (r.from ? villageNames[r.from] + " → " : "") +
                        (r.returning
                            ? "Mill"
                            : r.to
                                ? villageNames[r.to]
                                : r.slate
                                    ? "Quay → Mill"
                                    : "Toll bridge"), w.blocked
                        ? "Blocked"
                        : w.phase +
                            (route ? " · " + route : "") +
                            (eta === undefined
                                ? ""
                                : " · " +
                                    clock(eta) +
                                    (r.slate || r.returning
                                        ? " to mill"
                                        : eta <= due
                                            ? " · Before bell"
                                            : " · After bell")), control("followPorter" + w.id, "Follow", () => this.follow(w.id)), w.blocked);
                }
                if (!f.runs.length)
                    markup +=
                        '<p class="tip">' +
                            (!f.hands
                                ? "No porters assigned. The villages will run out of food."
                                : t < docksAt && f.barges
                                    ? "Rye arrives in " +
                                        clock(docksAt - t) +
                                        ". Porters will meet the boat."
                                    : s.grain < need[0] + 3
                                        ? "Too little grain at the mill for another load."
                                        : t <= 20
                                            ? "Porters leave the mill after the first second."
                                            : !villageDoor(s, 1) && !villageDoor(s, 2)
                                                ? "Both roads blocked · Check gates."
                                                : [1, 2].every((i) => !villageDoor(s, i) || !porterRoom(s, i, need[i]))
                                                    ? "No space for a sack. Porters keep room for local ovens."
                                                    : "Next free worker will make the trip.") +
                            "</p>";
                markup += bridges();
                markup += row("Northern road", "Pave dirt roads to shorten trips through snow.", control("winterMap", "Map", () => {
                    this.plan.close();
                    this.ui.home();
                }));
            }
        }
        if (this.tab === "trade" && f.year >= 2)
            markup += stable();
        if (this.tab === "food" && !summer && (rescue || outbound))
            markup += sharing();
        if (this.tab === "roads" || (this.tab === "food" && summer)) {
            markup +=
                '<p class="tip">Stores · Alderbank ' +
                    villageCapacity(s, 1) +
                    " · Eastmere " +
                    villageCapacity(s, 2) +
                    ". Clearing woodland doubles storage.</p>";
        }
        if ((this.tab === "food" && s.grainTarget === 0) || this.tab === "trade") {
            const label = !millGoal(s)
                ? "Mill harvest paused"
                : f.loft
                    ? "Drying loft · " + drying(s) + "/2 on duty"
                    : "Mill target · " + millGoal(s) + " grain";
            markup =
                row(label, s.grainTarget === 0
                    ? "Ovens still get baskets. New mill trips stop."
                    : f.loft
                        ? drying(s) < 2
                            ? "Target " + dryLimit(s) + " · 48 when both millers arrive."
                            : "Target 48 · Set 24 to release both workers."
                        : s.grain >= millGoal(s)
                            ? s.grain +
                                " stored · New trips resume below target. You keep the surplus."
                            : "Trips stop at target. Two millers can raise it to 48.", this.tab === "food"
                    ? control("openHarvest", "Set target", () => el("showtrade").click())
                    : control("seeLoft", "Visit mill", () => this.locate(s.sites[0])), s.grainTarget === 0) +
                    (this.tab === "trade"
                        ? '<div class="snowChoice loftOrder" role="group" aria-label="Mill harvest target">' +
                            [0, 12, 24, 48]
                                .map((target) => control("fillTo" + target, target === 0
                                ? "Pause"
                                : target === 48
                                    ? "48 · 2 crew"
                                    : String(target), () => {
                                if (millGoal(s) === target)
                                    return;
                                this.issue({ type: "grainTarget", id: 1, target, tick: s.tick }, !target
                                    ? "Mill trips paused · Ovens still bake"
                                    : target === 48
                                        ? "Calling two millers · Target 48"
                                        : (f.loft ? "Millers released · " : "") +
                                            "Mill target " +
                                            target);
                            }, false, millGoal(s) === target))
                                .join("") +
                            "</div>"
                        : "") +
                    markup;
        }
        if (f.summer === "peace" &&
            (this.tab === "fields" || this.tab === "trade" || this.tab === "food")) {
            const left = winterFields(s).reduce((n, h) => n + (pasture(s, h) ? 0 : summerCrops(s, h)), 0);
            markup =
                '<p class="tip">' +
                    (left
                        ? left +
                            (left === 1 ? " summer crop uncut" : " summer crops uncut") +
                            " · Trade to set mill target"
                        : "Summer crops cut · Start harvest to grow more") +
                    "</p>" +
                    markup;
        }
        const b = banks.find((b) => b.x === f.windward);
        if (b && this.tab === "food" && roofAt(s, b.x)?.work !== spanLength) {
            const job = roofAt(s, b.x);
            const msg = job
                ? "Roof " + Math.floor((job.work * 100) / spanLength) + "%"
                : summer
                    ? "Gale next winter"
                    : t < crosswind
                        ? "Drifts in " + clock(crosswind - t)
                        : "Drifting · Check travel times";
            markup =
                row(b.name + " bridge", msg, control("firstBridge", "Bridges", () => {
                    el("showroads").click();
                    const miles = this.plan.querySelector(".winterMiles");
                    if (miles)
                        el("snowDeck").scrollTop +=
                            miles.getBoundingClientRect().top -
                                el("snowTabs").getBoundingClientRect().bottom -
                                5;
                }), !job) + markup;
        }
        if (this.tab === "trade" ||
            this.tab === "fair" ||
            (summer && this.tab === "roads"))
            markup += rewardRow();
        if (this.tab === "food" || this.tab === "trade") {
            markup +=
                '<div class="villageLoaves"><b>Village ovens</b><span>A local farmer takes the crop straight to the village oven. Carts and surplus harvests still go to the mill.</span></div>';
            for (const to of [1, 2]) {
                const oven = townOven(s, to);
                const crofts = winterFields(s).filter((h) => district(h) === to &&
                    reachable(s, h) &&
                    complete(h) &&
                    !pasture(s, h));
                const active = !!oven?.villageOven;
                const baker = oven && s.workers.find((w) => w.oven === oven.id);
                const buy = !oven?.bakery;
                const live = oven?.bakery === "ready";
                const hasCrop = crofts.some((h) => summerCrops(s, h) > 0 && (!cold(s) || sheltered(s, h)));
                const full = f.homes[to].store +
                    winterDue(s, to) -
                    breadDue(s, to) +
                    batchSize(to) >
                    villageCapacity(s, to);
                const desc = !oven
                    ? "Build a market in this village"
                    : !complete(oven) && !oven.bakery
                        ? "Finish the market"
                        : !reachable(s, oven) || !villageDoor(s, to)
                            ? "Road cut · Reconnect village"
                            : oven.bakery === "ordered"
                                ? "Waiting for a builder"
                                : oven.bakery === "building"
                                    ? "Building bakehouse"
                                    : baker
                                        ? resident(baker.name) +
                                            " · " +
                                            (baker.blocked
                                                ? "Blocked"
                                                : baker.phase === "Hauling grain"
                                                    ? baker.time
                                                        ? "Baking bread"
                                                        : "Walking to oven"
                                                    : baker.phase)
                                        : !crofts.length
                                            ? "Build a local croft"
                                            : !hasCrop
                                                ? summer
                                                    ? "Next crop at harvest"
                                                    : "Crops frozen · Check Crofts"
                                                : active
                                                    ? full
                                                        ? "Enough stored · Surplus to mill"
                                                        : "Next local crop goes here"
                                                    : buy
                                                        ? s.coins < ovenCost
                                                            ? "Need " + (ovenCost - s.coins) + " more crowns"
                                                            : "Feed " + villageNames[to] + " first"
                                                        : "Market bread for sale";
                const toggle = oven && (!buy || complete(oven))
                    ? control("oven" + to, active
                        ? "Sell instead"
                        : buy
                            ? "Build · " + ovenCost + " crowns"
                            : "Feed village", () => this.order({ type: "villageOven", id: oven.id, local: !active }, active
                        ? "Oven returned to market sales after current batch"
                        : buy
                            ? "Bakehouse ordered · A worker will bring timber"
                            : "Next harvest feeds " + villageNames[to]), !active && ((buy && s.coins < ovenCost) || !crofts.length), active)
                    : "";
                const follow = baker
                    ? control("baker" + to, "Follow", () => this.follow(baker.id))
                    : oven
                        ? control("ovenVisit" + to, "Visit", () => this.locate(oven))
                        : "";
                markup += row(villageNames[to] +
                    (live || active || f.homes[to].baked
                        ? " · " + (f.homes[to].baked ?? 0) + " baked"
                        : ""), desc +
                    (crofts.length && oven
                        ? " · " + batchSize(to) + " grain per basket"
                        : ""), toggle + follow, active && (!hasCrop || !oven || !reachable(s, oven)));
            }
        }
        if (this.tab === "trade" && f.flock) {
            const h = s.sites.find((p) => p.id === f.flock.site);
            markup += row("Sheep · " + villageNames[district(h)], flockStatus(s, h) + " · Separate from grain sales", control("tradeFlock", "Manage sheep", () => this.pasture(h)));
        }
        if (f.refuge &&
            (this.tab === "fair" || this.tab === "roads" || this.tab === "food")) {
            const alert = passWarning(s);
            if (alert)
                markup =
                    row(alert[0], alert[1], control("campRisk", "Camp", () => el("showpass").click()), true) + markup;
        }
        const scroll = el("snowDeck").scrollTop;
        el("winterBody").innerHTML = markup;
        for (const [id, fn] of Object.entries(bind)) {
            const button = el(id);
            button.onclick = () => {
                fn();
                if (this.ui.busy())
                    button.disabled = true;
            };
        }
        el("snowDeck").scrollTop = scroll;
        // Keep this line in the layout. In a centred dialog, adding it on
        // the first tap moves every remaining build target under the finger.
        const overview = this.tab === "fields"
            ? protectedFields(s) + " sheltered · " + s.stone + " stone available"
            : this.tab === "roads"
                ? summer
                    ? s.stone + " stone stored · Roofs last every winter"
                    : porterCount(f.runs.length) +
                        " on the road · " +
                        f.delivered +
                        " grain delivered north" +
                        (f.shared ? " · " + f.shared + " shared" : "")
                : this.tab === "pass"
                    ? (f.beacons?.length ?? 0) +
                        " / 2 beacons lit · " +
                        (f.year % 2 ? "East Pass" : "Alder Pass") +
                        " next year"
                    : this.tab === "fair"
                        ? fairCount(f) + " of 3 lanterns lit"
                        : this.tab === "trade"
                            ? !recoveryTrade(s)
                                ? "Traders return at harvest"
                                : f.trade === "hold"
                                    ? "Grain sales stopped"
                                    : f.trade === "surplus"
                                        ? "Selling surplus above 12"
                                        : "Selling all available grain"
                            : summer
                                ? "Summer · No meal deadlines"
                                : "Next meal · " +
                                    need.reduce((a, b) => a + b, 0) +
                                    " grain for the valley";
        el("winterNotice").hidden = false;
        say("winterNotice", this.message || overview);
        this.paging();
    }
}
function protectedFields(s) {
    return winterFields(s).filter((h) => sheltered(s, h) && reachable(s, h))
        .length;
}
