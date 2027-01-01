import { riverAlert, riverCouncil } from "./river-council.js";
import { rise, ebb, crossing, high, wheelCoins, wetPlot } from "./tide.js";
import { localTick } from "./lighting.js";
import { WatchKitchen } from "./kitchen.js";
import { nextMeal, mealNames, postingCost, bill } from "./provisions.js";
import { RoadWatch } from "./road-watch.js";
import { RaidReview } from "./after-action.js";
import { complete, capacity, bridgeOpen, edge, mill, restore, strength, } from "./sim.js";
import { foundingVale, highWater, raidReport, leaveWatch, night, noon, waves, waveAt, sheltered, range, } from "./siege.js";
import { forecastApproach } from "./assault.js";
import { PostPins, muster } from "./watch-posts.js";
import { groundProjector } from "./engine.js";
import { deck } from "./terrain.js";
const el = (id) => document.getElementById(id);
const say = (id, label) => {
    const x = el(id);
    if (x.textContent !== label)
        x.textContent = label;
};
const room = document.querySelector("#warRoom");
const ink = document.querySelector("#front");
const clock = (t) => {
    const seconds = Math.max(0, Math.ceil(t / 20));
    return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
};
const village = { x: -4, z: -1.8 };
export class Nightfall {
    load;
    order;
    aim;
    notice;
    select;
    follow;
    pace;
    trackingRaid;
    followFerry;
    preview;
    world;
    road = new RoadWatch();
    kitchen = new WatchKitchen((c) => this.order(c));
    review = new RaidReview();
    get replaying() {
        return this.review.active;
    }
    next(s) {
        return this.review.next(s);
    }
    controls(review) {
        el("playback").hidden = !review;
        for (const item of document.querySelectorAll("header,nav,#siegeBar,#defencePins,#controls"))
            item.inert = review;
    }
    pins;
    frozen = false;
    winter = false;
    flood = false;
    landed = 0;
    sacksLost = 0;
    returningGrain = false;
    queuedLoad = false;
    paths = [];
    showPins = false;
    get planning() {
        return this.frozen;
    }
    freeze(value) {
        this.frozen = value;
        el("holdTime").setAttribute("aria-pressed", String(value));
        say("holdTime", value ? "Resume" : "Pause");
        if (value)
            this.notice("Paused · You can still give orders", true);
    }
    post = 1;
    fallback = "";
    lastRoute = "";
    approaches = [];
    endShown = false;
    focusUntil = 0;
    lastPin = "";
    lastChange = "";
    constructor(load, order, aim, notice, select, follow, pace, trackingRaid, followFerry, preview) {
        this.load = load;
        this.order = order;
        this.aim = aim;
        this.notice = notice;
        this.select = select;
        this.follow = follow;
        this.pace = pace;
        this.trackingRaid = trackingRaid;
        this.followFerry = followFerry;
        this.preview = preview;
        this.pins = new PostPins((id) => this.select(id, false));
        el("holdTime").onclick = () => this.freeze(!this.frozen);
        el("scenario").onclick = () => this.brief();
        el("villageStory").onclick = () => {
            this.flood = false;
            this.winter = false;
            this.brief();
        };
        el("convoyStory").onclick = () => {
            this.flood = false;
            this.winter = true;
            this.brief();
        };
        el("tideStory").onclick = () => {
            this.flood = true;
            this.winter = false;
            this.brief();
        };
        el("council").onclick = () => this.brief(this.world);
        el("frontView").onclick = () => {
            const s = this.world;
            const d = s.siege;
            if (this.trackingRaid()) {
                this.aim(village, true);
                return;
            }
            const first = d.foes[0];
            const i = waveAt(s);
            this.focusUntil = s.tick + 400;
            this.aim(first
                ? { x: first.x / 5, z: first.z / 5 }
                : i === 0
                    ? { x: -11, z: -8 }
                    : i === 1
                        ? { x: -6, z: 4 }
                        : village, !first);
        };
        el("station").onclick = () => this.order({ type: "watch", id: this.post });
        el("salvo").onclick = () => this.order({ type: "volley" });
        el("supply").onclick = () => {
            const driver = this.world?.siege?.convoy?.driver;
            if (driver)
                this.follow(driver);
            else if (this.world?.siege?.relief === 18)
                this.order({ type: "mendMill" });
            else
                this.order({ type: "relief" });
        };
        for (const id of ["roadOrder", "councilOrder"])
            el(id).onclick = () => {
                const s = this.world;
                if (!s?.siege?.convoy || this.replaying || s.siege.result)
                    return;
                const action = this.road.read(s).action;
                if (!action)
                    return;
                if (room.open)
                    room.close();
                this.order({ type: "convoy", action });
            };
        el("resumeWatch").onclick = () => this.world?.siege?.result ? this.brief(this.world) : room.close();
        el("standDown").onclick = () => {
            const s = structuredClone(this.world);
            leaveWatch(s);
            room.close();
            this.load(s);
        };
        el("provisions").onclick = () => {
            room.close();
            this.begin("grain");
        };
        el("masons").onclick = () => {
            room.close();
            this.begin("stone");
        };
        el("retry").onclick = () => this.brief();
        el("reviewRaid").onclick = () => {
            const journal = this.review;
            const next = journal.begin(this.world, this.fallback);
            room.close();
            this.load(next);
            this.review = journal;
            this.fallback = journal.bookmark;
            this.freeze(false);
            this.controls(true);
            this.pace(3);
        };
        el("branch").onclick = () => {
            this.review.branch();
            this.controls(false);
            this.pace(1);
            this.freeze(true);
            this.notice("Your turn · Give orders, then resume");
        };
        el("skipRaid").onclick = () => {
            const journal = this.review;
            const end = journal.original;
            this.load(end);
            journal.finish(end);
            this.review = journal;
            this.fallback = journal.bookmark;
        };
        el("rewind").onclick = () => {
            const s = restore(this.fallback);
            room.close();
            this.load(s);
            this.freeze(true);
        };
        room.oncancel = (e) => {
            if (this.world?.siege?.result)
                e.preventDefault();
        };
    }
    // Raiders wait until the player has had a look around.
    begin(levy) {
        this.load(this.flood ? highWater(levy) : foundingVale(levy, 935, this.winter));
        this.freeze(true);
        this.notice("Paused · Plan your village, then press Resume", true);
    }
    brief(s) {
        const d = s?.siege, done = !!d?.result;
        const winterRoad = d ? !!d.convoy : this.winter;
        const flood = d ? !!d.tide : this.flood, goal = flood ? 9 : 7;
        el("chapterChoice").hidden = !!d;
        el("tideStory").setAttribute("aria-pressed", String(flood));
        el("villageStory").setAttribute("aria-pressed", String(!winterRoad && !flood));
        el("convoyStory").setAttribute("aria-pressed", String(winterRoad));
        const w = d && s ? waveAt(s) : 0;
        const wave = waves[w];
        const winter = d?.relief ?? 0, folk = d && s ? sheltered(s) : 3;
        say("chapterTag", done
            ? "Oakmoot Vale  /  After the raids"
            : d
                ? "War council  /  Paused"
                : flood
                    ? "Oakmoot Vale  /  River rescue"
                    : winterRoad
                        ? "Oakmoot Vale  /  Convoy challenge"
                        : "Oakmoot Vale  /  Founding scenario");
        say("chapter", done
            ? d.result === "won"
                ? "The vale holds"
                : !d.millHP
                    ? "The mill has fallen"
                    : "Winter comes early"
            : flood
                ? "High Water"
                : winterRoad
                    ? "The Winter Road"
                    : "Before Nightfall");
        say("account", done
            ? d.result === "won"
                ? flood
                    ? "Both passengers have a home. The valley kept its grain and the mill still turns."
                    : winterRoad
                        ? "Your final cart made the crossing. The valley can close the pass with every family fed."
                        : "The neighbours make it through the pass. Your mill has grain for every family."
                : !d.millHP
                    ? !d.guards.length
                        ? "The mill had no watch. Select the gate, close it and post a worker for 2 grain. Put a second watch at the mill."
                        : !d.breaches
                            ? "Raiders slipped through without breaking a wall. Follow the copper trail, close exposed gates and guard the new approach."
                            : "The last storehouse burned. Rebuild breached walls to restore their watch. Market sales pay for volleys when several raiders draw near."
                    : d.foes.length
                        ? "Raiders still surround the mill at dusk. Reinforce the final approach."
                        : d.tide && d.tide.passengers.length < 2
                            ? d.tide.launched
                                ? "Keep the bridge connected to the mill. Build three more cottages and call the ferry by 17:13."
                                : "The ferry never launched. Leave sluices open during high water or trade at a market to earn the 18 crowns."
                            : folk < goal
                                ? "Too few families had shelter at dusk. A cottage has two beds. Each arrival eats four grain."
                                : winterRoad
                                    ? "Too little grain reached the tollhouse. Allow time for each cart to return and send it while the road is clear."
                                    : "The store carts went away short. Grow more grain or hold back from trading."
            : flood
                ? d
                    ? "Hold the mill through three raids. Store 18 grain and house nine, including both ferry passengers. Stripes mark flood risk. Blue means growth has stopped."
                    : "Two neighbours are stranded upriver. Earn 18 crowns for their ferry, house nine and store 18 grain by 17:45. Three raids stand between you and dusk."
                : winterRoad
                    ? "The pass shelters families beyond the river. Hold the mill through three raids, house seven people and deliver three carts of 6 grain across the bridge before 17:45."
                    : d
                        ? "Hold the mill through three raids. House seven people and store 18 grain by 17:45. Each raider through costs one mill hit and up to three grain."
                        : "Three settlers hold the old toll gate. Survive three raids, house seven people and store 18 grain by 17:45. Each raider through costs one mill hit and up to three grain.");
        const cells = done
            ? [
                [d.repelled + " held", "Raiders stopped"],
                [d.breaches + " broken", "Walls & gates"],
                [d.millHP + " / 4", "Mill health"],
            ]
            : [
                [
                    folk > goal ? String(folk) : folk + " / " + goal,
                    folk > goal ? "Housed · goal " + goal : "Housed",
                ],
                [winter + " / 18", winterRoad ? "Over the bridge" : "Grain stored"],
                [d ? clock(night - s.tick) : "5:45", "Until dusk"],
            ];
        el("tally").replaceChildren(...cells.map(([n, label]) => {
            const box = document.createElement("div"), a = document.createElement("b"), b = document.createElement("span");
            a.textContent = n;
            b.textContent = label;
            box.append(a, b);
            return box;
        }));
        say("advice", done
            ? "Sheltered " +
                folk +
                (folk > goal ? " residents · " : " of " + goal + " · ") +
                (winterRoad ? "Delivered " : "Stored ") +
                winter +
                " of 18 grain. " +
                (d.tide
                    ? "The sluices earned " + wheelCoins(d.tide) + " crowns. "
                    : "") +
                (d.convoy?.lost
                    ? d.convoy.lost +
                        (d.convoy.lost === 1 ? " cart raided. " : " carts raided. ")
                    : "") +
                (d.kitchen?.spent || d.kitchen?.shortages
                    ? d.kitchen.spent +
                        " grain fed the watch" +
                        (d.kitchen.shortages
                            ? " · " +
                                d.kitchen.shortages +
                                (d.kitchen.shortages === 1
                                    ? " short meal"
                                    : " short meals")
                            : "") +
                        ". "
                    : "") +
                (this.fallback
                    ? "Retry keeps your village and pauses for new orders."
                    : "")
            : flood
                ? d
                    ? (s.tick < ebb
                        ? "Each open sluice earns 1 crown per 8s of flood. Close gates or build upstream walls to keep crops growing. "
                        : "The flood has passed. Cover the copper routes with overlapping guards. ") +
                        (d.tide?.launched
                            ? d.tide.passengers.length === 2
                                ? "The family is safe."
                                : "Keep two beds free and a route open to the bridge."
                            : "Call the ferry by 17:13.")
                    : "From 14:00 to 15:20, open sluices power the mill but flood the two riverside rows. Farm uphill or shut gates and trade instead. Build three cottages. Call the ferry in Council and allow 32s to land."
                : winterRoad
                    ? d
                        ? winter === 18
                            ? "All three loads delivered. Once the driver returns, 6 spare grain restores one mill hit between raids."
                            : "A red cart warns of danger. Turn back early to recover the grain at the mill. Queue 6 reserves grain for departure on return. Each delivery heals one mill hit."
                        : "Send 6 assigns a worker. Tap their name to follow, turn back or queue another load on the return trip. Raiders can steal grain on the road. They reach the bridge in 70 seconds."
                    : d
                        ? (wave
                            ? wave.name +
                                " · " +
                                wave.count +
                                " raiders · " +
                                wave.hp +
                                " hits each. "
                            : "") +
                            (w === 0
                                ? "Pick a highlighted post to plan. Close the west gate and cover the approach with overlapping guards. "
                                : "Overlap guards on the marked routes. Each arrow deals 1 hit. A market funds volleys for 3 crowns, hitting every raider within 14 m for 3 hits. ") +
                            (winter === 18
                                ? "Use 6 spare grain to mend one mill hit between raids."
                                : "Store 6 grain to restore one mill hit.")
                        : "Try two crofts and two cottages. The bridge raid comes in 70 seconds. Close the west gate, then post guards on the marked route and at the mill. The clock waits until you press Resume.");
        el("river").hidden = !d?.tide || done;
        if (s && d?.tide && !done)
            riverCouncil(s, (id) => {
                room.close();
                this.freeze(true);
                this.select(id, true);
            }, () => {
                room.close();
                this.order({ type: "ferry" });
            }, () => {
                room.close();
                this.followFerry();
            });
        const report = d ? raidReport(d) : "";
        el("losses").hidden = !report;
        say("losses", report);
        el("cartCouncil").hidden = !s || !d?.convoy || done;
        if (s && d?.convoy && !done) {
            const r = this.road.read(s);
            say("cartTrip", r.status + (d.relief === 18 && !d.convoy.driver ? "" : " · " + r.cost));
            say("cartAdvice", [r.warning, r.detail].filter(Boolean).join(" · "));
            el("cartCouncil").toggleAttribute("data-danger", !!r.warning);
            el("councilOrder").hidden = !r.action;
            if (r.label)
                say("councilOrder", r.label);
        }
        el("muster").hidden = !d || done;
        if (d && s && !done)
            muster(s, wave?.entries ?? [], (id) => {
                room.close();
                this.freeze(true);
                this.select(id, true);
            }, (wall) => {
                room.close();
                this.freeze(true);
                this.preview(wall);
            });
        el("levies").hidden = !!d;
        el("resumeWatch").toggleAttribute("data-exit", !d);
        el("retry").hidden = !done;
        el("reviewRaid").hidden = !done || !this.review.available;
        el("rewind").hidden = !done || !this.fallback;
        if (done && this.fallback) {
            const minutes = Math.floor(localTick(JSON.parse(this.fallback).tick) / 20);
            say("rewind", "Retry from " +
                Math.floor(minutes / 60) +
                ":" +
                String(minutes % 60).padStart(2, "0"));
        }
        el("standDown").hidden = !d;
        say("standDown", done ? "Keep building" : "End raids & free build");
        el("resumeWatch").hidden = done;
        say("resumeWatch", d
            ? this.frozen
                ? "Back to orders"
                : "Resume"
            : this.world?.siege
                ? "Back"
                : "Build without raids");
        if (!room.open)
            room.showModal();
        room.scrollTop = 0;
    }
    get paused() {
        return room.open;
    }
    // Keep one rewind point, separate from the manual save ring.
    remember(s) {
        if (s.siege && this.fallback)
            try {
                sessionStorage.setItem("oakmoot.watch", JSON.stringify([JSON.stringify(s), this.fallback, this.frozen]));
            }
            catch {
                /* Manual save is independent of session storage. */
            }
    }
    reset(s) {
        this.world = s;
        this.review = new RaidReview();
        this.review.start(s);
        this.controls(false);
        this.flood = !!s.siege?.tide;
        this.landed = s.siege?.tide?.passengers.length ?? 0;
        this.winter = !!s.siege?.convoy;
        this.sacksLost = s.siege?.convoy?.lost ?? 0;
        this.returningGrain = s.siege?.convoy?.homeward === "recalled";
        this.queuedLoad = !!s.siege?.convoy?.reserved;
        this.pins.clear();
        this.freeze(false);
        this.paths = [];
        this.endShown = false;
        this.lastPin = "";
        this.focusUntil = 0;
        this.lastRoute = "";
        this.fallback = "";
        this.lastChange = "";
        ink.replaceChildren();
        if (!s.siege)
            return;
        if (!s.siege.result)
            this.fallback = JSON.stringify(s);
        try {
            const [at, backup, held] = JSON.parse(sessionStorage.getItem("oakmoot.watch") || "[]");
            if (at === JSON.stringify(s) && backup) {
                this.freeze(held === true);
                const prior = restore(backup);
                if (prior.siege && !prior.siege.result && prior.tick <= s.tick)
                    this.fallback = backup;
            }
        }
        catch {
            /* Previous session data is optional. */
        }
    }
    tick(s, order) {
        const d = s.siege;
        if (this.replaying) {
            say("timeLeft", clock(this.review.original.tick - s.tick) + " · 3×");
            try {
                this.review.finish(s);
            }
            catch (err) {
                console.error(err);
                this.load(this.review.original);
                return;
            }
            if (!this.replaying)
                this.controls(false);
            return;
        }
        this.review.record(s, order);
        if (waves.some((w) => s.tick === w.at - 800))
            this.fallback = JSON.stringify(s);
        const change = [
            d.wave,
            d.leaks,
            d.breaches,
            d.relief,
            d.guards.map((g) => g.worker + "/" + g.site),
            d.millHP,
        ].join(".");
        if (this.lastChange && this.lastChange !== change) {
            const [wave, leaks, breaks, reserve, , hp] = this.lastChange
                .split(".")
                .map(Number);
            const last = d.guards.at(-1);
            const recall = d.guards.length < this.lastChange.split(".")[4].split(",").length;
            this.notice(d.leaks > leaks
                ? "Mill hit · " + d.millHP + " of 4 left"
                : d.breaches > breaks
                    ? "Breach · Send a repair crew"
                    : d.wave > wave
                        ? "Raid " + d.wave + " · " + waves[d.wave - 1].name
                        : d.relief > reserve
                            ? d.convoy
                                ? "Delivered 6 grain · " + d.relief / 6 + " of 3 carts"
                                : "Winter stores · " + d.relief + " of 18 grain"
                            : d.millHP > hp
                                ? "Mill mended · " + d.millHP + " of 4 · 6 grain used"
                                : last && !recall
                                    ? s.workers[last.worker - 1].name + " assigned to the watch"
                                    : "Worker recalled");
        }
        if (d.kitchen && this.lastChange === change) {
            const k = d.kitchen;
            const meal = nextMeal(s.tick - 1) === s.tick;
            const due = nextMeal(s.tick);
            if (meal && d.guards.length)
                this.notice(k.served === 0
                    ? "No grain for the watch · Fire slowed"
                    : mealNames[k.served] +
                        " rations · " +
                        d.guards.length * k.served +
                        " grain served");
            else if (order?.type === "rations")
                this.notice(mealNames[k.plan] + " rations from next meal");
            else if (order?.type === "buyGrain")
                this.notice("Bought 6 grain for 9 crowns");
            else if (due && due - s.tick === 300 && d.guards.length) {
                const short = bill(d) - s.grain;
                if (short > 0)
                    this.notice("Watch short " + short + " grain · Open the kitchen");
                else if (due === nextMeal(noon))
                    this.notice("First guard meal in 15s · Set rations in the kitchen");
            }
        }
        const run = d.convoy;
        if (run && this.lastChange === change) {
            if (this.returningGrain && !run.driver)
                this.notice("Recovered 6 at the mill · " + d.relief / 6 + " of 3 delivered");
            if (this.queuedLoad &&
                !run.reserved &&
                run.driver &&
                s.workers[run.driver - 1].phase === "Fetching relief")
                this.notice("Next cart leaving · 6 grain");
        }
        this.returningGrain = run?.homeward === "recalled";
        this.queuedLoad = !!run?.reserved;
        if (order?.type === "convoy" && d.convoy) {
            this.notice(order.action === "recall" && d.convoy.homeward === "recalled"
                ? "Turning back · Recover 6 at the mill"
                : order.action === "reserve"
                    ? "6 reserved · Leaving on return"
                    : "6 grain returned to stores");
        }
        if (d.convoy && d.convoy.lost !== this.sacksLost) {
            this.notice("Cart raided · Six grain lost");
            this.sacksLost = d.convoy.lost;
        }
        if (d.tide) {
            const t = d.tide;
            if (order?.type === "ferry" && t.launched === s.tick - 1)
                this.notice("Ferry called · 32s to landing · Council to follow");
            else if (t.passengers.length > this.landed) {
                const names = t.passengers
                    .slice(this.landed)
                    .map((id) => s.workers[id - 1].name);
                this.landed = t.passengers.length;
                this.notice("Welcome " + names.join(" & ") + " · Arriving at the bridge");
            }
            else if (t.launched && s.tick === t.launched + crossing)
                this.notice(bridgeOpen(s)
                    ? "Ferry at the bridge · Make room in the cottages"
                    : "Family waiting · Reopen the bridge route");
            else if (s.tick === rise - 600)
                this.notice("Flood in 30s · Check your sluices in Council");
            else if (s.tick === rise)
                this.notice("The river is rising · Open sluices earn crowns");
            else if (s.tick === ebb)
                this.notice("Flood receding · Mill earned " + wheelCoins(t) + " crowns");
        }
        this.lastChange = change;
    }
    draw(s, canStart, selected, quiet, pins, following, hints) {
        this.kitchen.draw(s, this.replaying);
        this.showPins = pins;
        const d = s.siege;
        el("scenario").hidden = !!d || !canStart;
        el("siegeBar").hidden = !d;
        el("vista").hidden =
            !!d || (!s.freight.length && !s.sites.some((h) => h.kind === "market"));
        const station = el("station");
        const inPalette = !!d && !!selected && (edge(selected) || selected.id === 1);
        if (inPalette && station.parentElement !== el("toggle").parentElement)
            el("toggle").before(station);
        if (!inPalette && station.parentElement !== el("siegeBar"))
            el("supply").before(station);
        const focus = !!following && following === d?.convoy?.driver;
        if (!focus)
            el("roadOrder").hidden = true;
        if (!d)
            return;
        if (!this.endShown && d.result) {
            this.endShown = true;
            for (const dlg of document.querySelectorAll("dialog[open]"))
                dlg.close();
            this.brief(s);
        }
        const w = waveAt(s), wave = waves[w], alert = !!d.foes.length;
        const guardable = selected && (edge(selected) || selected.id === 1);
        this.post = guardable ? selected.id : 1;
        const guard = d.guards.find((g) => g.site === this.post);
        const post = s.sites.find((h) => h.id === this.post);
        const worker = guard ? s.workers[guard.worker - 1] : null;
        const millPost = post.id === 1;
        say("watchLabel", guard ? "Recall " + worker.name : millPost ? "Guard mill" : "Post watch");
        say("watchCost", guard
            ? !post.hp
                ? "Breach"
                : worker.phase === "On watch"
                    ? "On watch · " + range(post) + " m"
                    : worker.blocked
                        ? "Cut off"
                        : "On the way"
            : "1 worker · " + postingCost(d) + " grain");
        el("station").title = guard
            ? worker.name + " · " + worker.phase + " · " + range(post) + " m"
            : "One worker · " + postingCost(d) + " grain · " + range(post) + " m";
        el("station").disabled = !guard && (!complete(post) || !post.hp);
        const driver = d.convoy?.driver
            ? s.workers[d.convoy.driver - 1]
            : undefined;
        const report = d.convoy ? this.road.read(s) : undefined;
        const risk = report?.warning;
        if (focus && report && driver) {
            const button = el("roadOrder");
            button.hidden = !report.action || !!d.result || this.replaying;
            if (report.label)
                say("roadOrder", report.label);
            button.title = report.detail;
            if (hints) {
                say("status", driver.name + " · " + report.status);
            }
            say("hint", [risk, report.detail].filter(Boolean).join(" · "));
        }
        el("supply").toggleAttribute("data-danger", !!risk);
        el("supply").toggleAttribute("data-road", !!driver);
        const mend = d.relief === 18 && !driver && d.millHP < 4;
        const inRaid = w !== d.wave;
        el("supply").title = mend
            ? "Use 6 spare grain to mend one mill hit between raids"
            : report
                ? [
                    driver ? "Follow " + driver.name : report.status,
                    report.detail,
                    report.cost,
                    risk,
                ]
                    .filter(Boolean)
                    .join(" · ")
                : "Store six grain and heal one mill hit";
        el("supply").toggleAttribute("data-ready", s.grain >= 6 && (d.relief < 18 || (mend && !inRaid)));
        el("supply").disabled = mend ? inRaid : d.relief === 18 && !driver;
        say("loadLabel", mend
            ? "Mend mill"
            : driver
                ? driver.name
                : d.relief === 18
                    ? "Stored"
                    : d.convoy
                        ? "Send 6"
                        : "Store 6");
        say("loadCost", mend
            ? inRaid
                ? "After raid"
                : "6 grain"
            : report
                ? d.relief === 18 && !driver
                    ? "3 carts"
                    : risk && !driver
                        ? risk === "Raiders nearby"
                            ? "Raiders"
                            : risk === "Road blocked"
                                ? "Blocked"
                                : risk.replace(" in ", " ")
                        : (risk ? "! " : "") + report.cost
                : d.relief === 18
                    ? "Winter"
                    : d.millHP < 4
                        ? "+1 mill HP"
                        : "Grain");
        const targets = d.foes.filter((f) => (f.x - mill.x * 5) ** 2 + (f.z - mill.z * 5) ** 2 <= 70 ** 2).length;
        el("salvo").hidden = !s.coins && !s.sites.some((h) => h.kind === "market");
        say("shotLabel", d.volley > s.tick ? clock(d.volley - s.tick) : "Volley");
        say("shotCost", targets && d.volley <= s.tick && s.coins >= 3
            ? targets + " in range"
            : "3 crowns");
        el("salvo").disabled = d.volley > s.tick || s.coins < 3 || !targets;
        say("health", "Mill " + d.millHP + "/4  ·  Council");
        const housed = sheltered(s), goal = d.tide ? 9 : 7;
        el("riverAlert").hidden = !d.tide;
        if (d.tide)
            say("riverAlert", riverAlert(s));
        say("targets", (housed >= goal
            ? housed + " housed ✓ · "
            : housed + "/" + goal + " housed · ") +
            (d.convoy ? d.relief / 6 + "/3 carts" : d.relief + "/18 grain"));
        say("frontTitle", this.trackingRaid() ? "Overview" : wave ? wave.name : "Dusk");
        say("frontClock", alert
            ? d.foes.length + " attacking"
            : (wave ? "Raid " + (w + 1) + " · " : "") +
                clock((wave?.at ?? night) - s.tick));
        el("siegeBar").toggleAttribute("data-alarm", alert);
        const wounded = s.sites.find((h) => edge(h) && complete(h) && !h.hp);
        if (quiet) {
            const advice = alert
                ? d.foes.length + " raiding · " + d.repelled + " repelled"
                : wounded
                    ? "Breach at " + wounded.kind + " #" + wounded.id
                    : !s.sites.some((h) => h.kind === "farm")
                        ? "Plant a croft for grain"
                        : d.guards.length < 2
                            ? "Post a watch on the copper route"
                            : housed < goal
                                ? d.tide
                                    ? "Build three cottages for nine"
                                    : "Make room for seven settlers"
                                : d.relief < 18
                                    ? d.convoy
                                        ? driver
                                            ? driver.name + " · " + driver.phase
                                            : "Send grain over the bridge"
                                        : "Pack grain for winter"
                                    : "Hold the mill until the last raid";
            say("status", advice);
            say("hint", wounded
                ? "Select the breach to send a repair crew"
                : alert
                    ? s.coins < 3
                        ? "Post workers for " +
                            postingCost(d) +
                            " grain · Markets pay for volleys"
                        : "Post a watch or fire when raiders are in range"
                    : !s.sites.some((h) => h.kind === "farm")
                        ? "Choose Croft below, then click the meadow"
                        : !d.guards.length
                            ? "Select a wall or guard the mill · Costs " +
                                postingCost(d) +
                                " grain"
                            : housed < goal
                                ? "Cottages add 2 beds · Arrivals eat 4 grain"
                                : d.convoy
                                    ? driver && report?.action === "reserve"
                                        ? "Tap " + driver.name + " to queue the next 6 grain"
                                        : d.relief === 18
                                            ? "All 3 deliveries made · Defend the mill"
                                            : "Avoid the bridge during raids · 3 deliveries needed"
                                    : d.relief === 18
                                        ? "Overlap guards on the marked approaches"
                                        : "Store 6 grain to restore one mill hit");
        }
        if (quiet && !wounded && !alert && wave) {
            const gate = s.sites.find((h) => h.kind === "gate" && h.id === 3);
            const farms = s.sites.filter((h) => h.kind === "farm").length;
            const near = wave.at - s.tick < 760;
            if (mend && !inRaid) {
                say("status", "Mill damaged · " + d.millHP + " of 4 left");
                say("hint", s.grain >= 6
                    ? "Mend mill uses 6 grain · Keep enough for the watch"
                    : "Harvest 6 spare grain to mend one hit");
            }
            else if (!w && gate?.open && (farms || near)) {
                say("status", (d.tide
                    ? "Bell gate #3 open · "
                    : "West gate open · Bridge raid in ") + clock(wave.at - s.tick));
                say("hint", d.tide
                    ? "Council → Bell gate #3 · Check the marked approach"
                    : "Tap Gate open or Council to close it and post guards");
            }
            else if (!w && d.guards.length < 2 && (farms || near)) {
                say("status", "Post two guards before the bridge raid");
                say("hint", "Council marks the route · Guard the mill too");
            }
            else if (w === 1 &&
                !s.sites.some((h) => edge(h) && h.z >= 3 && Math.abs(h.x + 6) <= 1)) {
                say("status", "South fields exposed · " + clock(wave.at - s.tick));
                say("hint", "Council plans walls · Markets fund volleys");
            }
            else if (w && !s.sites.some((h) => h.kind === "market")) {
                say("hint", "Build a market · Spend 3 crowns to hit all nearby raiders");
            }
            else if (w && s.coins >= 3) {
                say("hint", "Volley hits every raider within 14 m · Wait for a group");
            }
            else if (farms === 1 && d.guards.length) {
                say("hint", "A second croft helps feed the watch and fill stores");
            }
        }
        if (d.tide && quiet && !alert && !wounded) {
            const t = d.tide, n = s.sites.filter((h) => h.kind === "farm" && wetPlot(t, h)).length;
            if (t.launched && s.tick < t.launched + crossing) {
                say("status", "Ferry approaching · " + clock(t.launched + crossing - s.tick));
                say("hint", capacity(s) < 9
                    ? "Make room for nine · Build cottages"
                    : "Council → View ferry · Two beds reserved");
            }
            else if (!t.launched && s.coins >= 18) {
                say("status", "Ferry ready · Council to call");
                say("hint", "18 crowns · Reserve two beds for the family");
            }
            else if (t.launched &&
                s.tick >= t.launched + crossing &&
                t.passengers.length < 2) {
                say("status", bridgeOpen(s)
                    ? "Family waiting · Make room in the cottages"
                    : "Family waiting · Bridge cut off");
                say("hint", bridgeOpen(s)
                    ? "They need free beds with a path to the mill"
                    : "Open a gate between the bridge and the mill");
            }
            else if (high(s.tick) && n) {
                say("status", n + " flooded · Croft growth paused");
                say("hint", "Council → Close sluices or farm uphill");
            }
            else if (!t.launched && capacity(s) >= 9 && housed < 9) {
                say("status", housed < 7
                    ? "Nine beds ready · Arrivals need 4 grain"
                    : "Two beds reserved · Earn " + (18 - s.coins) + " more crowns");
                say("hint", s.tick >= ebb
                    ? "Trade at a market · Call the ferry by 17:13"
                    : "Trade or power the mill · Council to call the ferry");
            }
            else if (!t.launched && s.tick >= ebb)
                say("hint", "Trade at a market · Call the ferry by 17:13");
        }
        const lines = wave?.entries ?? [];
        const key = s.revision + "/" + w + "/" + lines.length;
        if (key !== this.lastRoute) {
            this.lastRoute = key;
            this.approaches = lines.map((p) => forecastApproach(s, p));
        }
        this.paths = alert
            ? d.foes.map((f) => [{ x: f.x / 5, z: f.z / 5 }, ...f.path])
            : this.approaches;
        this.project(s, guardable ? post : undefined);
    }
    project(s, selected) {
        const d = s.siege;
        const project = groundProjector();
        const path = (points) => points
            .map((p, i) => {
            const a = project(p.x, p.z, deck(p.z) + 0.18);
            return a.scale <= 0
                ? ""
                : (i ? "L" : "M") + Math.round(a.x) + " " + Math.round(a.y);
        })
            .join("")
            .replace(/^L/, "M");
        let html = "";
        if (this.showPins)
            this.pins.draw(s, this.paths, project);
        else
            this.pins.clear();
        for (const points of this.paths.slice(0, d.foes.length && this.focusUntil <= s.tick ? 1 : 3)) {
            const p = path(points);
            if (p)
                html +=
                    '<path d="' +
                        p +
                        '" stroke="#40251bd4" stroke-width="4"/><path class="march" d="' +
                        p +
                        '" stroke="#ffb167" stroke-width="2.4"/>';
        }
        if (selected && selected.hp) {
            const radius = range(selected);
            const g = d.guards.find((g) => g.site === selected.id);
            const worker = g ? s.workers[g.worker - 1] : undefined;
            const center = worker?.phase === "On watch"
                ? { x: worker.x / 5, z: worker.z / 5 }
                : selected.id === 1
                    ? mill
                    : selected;
            const ring = Array.from({ length: 49 }, (_, i) => ({
                x: center.x + radius * Math.cos((i * Math.PI) / 24),
                z: center.z + radius * Math.sin((i * Math.PI) / 24),
            }));
            html +=
                '<path d="' +
                    path(ring) +
                    '" stroke="#8cffdd" stroke-width="2" stroke-dasharray="5 4"/>';
        }
        const bar = (p, y, ratio, color, width = 30) => {
            const a = project(p.x, p.z, y);
            if (a.scale <= 0 ||
                a.x < 0 ||
                a.y < 0 ||
                a.x > innerWidth ||
                a.y > innerHeight)
                return;
            html +=
                '<g transform="translate(' +
                    Math.round(a.x - width / 2) +
                    " " +
                    Math.round(a.y) +
                    ')"><rect x="-2" y="-2" width="' +
                    (width + 4) +
                    '" height="8" rx="3" fill="#0c1618"/><rect width="' +
                    Math.max(1, Math.round(width * ratio)) +
                    '" height="4" rx="1" fill="' +
                    color +
                    '"/></g>';
        };
        for (const h of s.sites) {
            if (!edge(h) || (!complete(h) && !h.repair))
                continue;
            const height = h.kind === "gate" ? 5.9 : 3.1;
            if (h.hp < strength(h))
                bar(h, height, h.hp / strength(h), "#ffae4f", 40);
        }
        for (const g of d.guards) {
            const w = s.workers[g.worker - 1], p = project(w.x / 5, w.z / 5, 2.65);
            if (p.scale > 0)
                html +=
                    '<path transform="translate(' +
                        Math.round(p.x) +
                        " " +
                        Math.round(p.y) +
                        ')" d="M-6 -6H6V0L0 7L-6 0Z" stroke="#103c35" stroke-width="2" fill="' +
                        (w.phase === "On watch" ? "#8effd5" : "#ffda7d") +
                        '"/>';
        }
        const driver = d.convoy?.driver
            ? s.workers[d.convoy.driver - 1]
            : undefined;
        if (driver &&
            (driver.phase === "Winter convoy" ||
                driver.phase === "Returning from the pass")) {
            html +=
                '<path stroke="' +
                    (driver.cargo ? "#ffe794" : "#9ce4d2") +
                    '" stroke-width="2.5" class="march" d="' +
                    path([{ x: driver.x / 5, z: driver.z / 5 }, ...driver.path]) +
                    '"/>';
            const c = project(driver.x / 5, driver.z / 5, deck(driver.z / 5) + 2.85);
            if (c.scale > 0)
                html +=
                    '<g transform="translate(' +
                        Math.round(c.x) +
                        " " +
                        Math.round(c.y) +
                        ')"><circle r="11" fill="#233734" stroke="' +
                        (driver.cargo ? "#ffd875" : "#9ce4d2") +
                        '" stroke-width="2"/><path fill="none" d="' +
                        (driver.cargo
                            ? "M0 7V-6m-5 3L0 1l5-4m-10 4L0 5l5-4"
                            : "M-6 1L0-5L6 1M-4 0V5H4V0") +
                        '" stroke="' +
                        (driver.cargo ? "#ffe8a1" : "#9ce4d2") +
                        '" stroke-width="2"/></g>';
        }
        for (const f of d.foes)
            bar({ x: f.x / 5, z: f.z / 5 }, deck(f.z / 5) + 2.85, f.hp / waves[d.wave - 1].hp, "#ff7156");
        if (this.lastPin !== html) {
            this.lastPin = html;
            ink.innerHTML = html;
        }
    }
}
