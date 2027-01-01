import { checkPass, refugeOrder, strikeCamp, passTrip, passMeal, } from "./refuge.js";
import { checkFlock, dairySupplied, pasture, flockOrder, releaseFlock, shepherdTrip, } from "./flock.js";
import { setOven, bakerIn, breadDue, batchSize, validateOvens, } from "./bread.js";
import { docksAt, lastTrade, liftTicks, quay } from "./river-trade.js";
// First Frost. All durations are simulation ticks. A porter is an ordinary
// resident using the normal routing graph, not a separate courier animation.
import { banks, bankAt, spring, uplandAt, linkedBanks, plotCount, openBank, roadWork, riverRoadZ, spanLength, driftStart, driftLength, hasBridge, roofAt, roofCost, } from "./crossings.js";
import { initial, connected, worker, site, complete, edge, available, arrivalGrain, duration, bakeTicks, harvestTicks, crewRoute, bays, unloadTicks, northernBonus, isolated, approach, reachable, walk, bridgeOpen, mill, phase, key, paved, reason, perimeter, } from "./sim.js";
export const bellEvery = 400;
export const firstSnow = 6 * bellEvery;
export const whiteout = lastTrade;
export const thaw = 15 * bellEvery;
export const villageNames = ["Oakmoot", "Alderbank", "Eastmere"];
export const winterPack = 3;
export const winterPrice = 24;
export const winterLot = 15;
export const maxPorters = 6;
export const hearthCapacity = 12;
export const winterPhases = [
    "Collecting provisions",
    "Delivering provisions",
    "Meeting the barge",
    "Bringing rye",
    "Meeting the masons",
    "Bringing slate",
    "To the loft",
    "Drying grain",
    "Leading pony home",
    "Collecting for the pass",
    "Supplying the pass",
    "To the flock",
    "Tending sheep",
    "Carrying milk",
    "Selling cheese",
];
export const ponyPrice = 42;
export const ponyLoad = 2 * winterPack;
export const loadSize = (r) => (r.pony ? ponyLoad : winterPack);
// The extra grain feeds the pony on departure, not on assignment.
const toCollect = (r) => loadSize(r) + Number(!!r.pony);
const causes = [
    "empty",
    "cut",
    "porter",
    "oven",
    "mill",
    "crew",
    "unassigned",
];
// Keep just the latest missed bell per village. A later delivery is a
// measured event, distinct from an estimate made while the cart travels.
export function provisionArrived(s, to, by, amount) {
    const h = s.frost.homes[to];
    h.store += amount;
    const miss = h.shortage;
    if (!miss ||
        miss.arrival ||
        age(s) <= miss.at ||
        age(s) > miss.at + bellEvery)
        return;
    miss.arrival = { at: age(s), amount, by };
}
function missed(s, to, paid, needs, mill, people) {
    const f = s.frost;
    const cause = !people
        ? "empty"
        : !to
            ? "mill"
            : !villageDoor(s, to)
                ? "cut"
                : f.runs.some((r) => r.to === to && !r.returning && s.workers[r.worker - 1].cargo)
                    ? "porter"
                    : breadDue(s, to)
                        ? "oven"
                        : mill < needs[0] + winterPack
                            ? "mill"
                            : !f.hands
                                ? "unassigned"
                                : "crew";
    return { at: age(s), paid, need: needs[to], mill, cause };
}
function checkShortage(s, h, i) {
    const q = h.shortage;
    if (q === undefined)
        return true;
    const nat = (n) => Number.isSafeInteger(n) && n >= 0;
    if (!q ||
        !h.misses ||
        !nat(q.at) ||
        q.at < bellEvery ||
        q.at % bellEvery ||
        q.at > age(s) ||
        !nat(q.paid) ||
        !nat(q.need) ||
        !q.need ||
        q.paid > q.need ||
        !nat(q.mill) ||
        !causes.includes(q.cause) ||
        (q.paid === q.need && q.cause !== "empty"))
        return false;
    const a = q.arrival;
    return (a === undefined ||
        !!(a &&
            i &&
            nat(a.at) &&
            a.at > q.at &&
            a.at <= age(s) &&
            a.at - q.at <= bellEvery &&
            (a.by === "porter"
                ? a.amount === winterPack ||
                    (a.amount === ponyLoad && (s.frost?.pony?.delivered ?? 0) >= ponyLoad)
                : a.by === "oven" &&
                    (a.amount === 3 || a.amount === batchSize(i)))));
}
const hearth = (store) => ({
    store,
    fire: 3,
    misses: 0,
    eaten: 0,
    last: 0,
});
// Each cleared terrace doubles the village's footprint and winter stores.
// Access can change with a gate. No grain disappears on a closure.
export function villageCapacity(s, to) {
    return to ? 2 * plotCount(s, banks[to - 1]) : 0;
}
export function firstFrost(tick, valley) {
    const [, west, east] = valley ? winterNeeds(valley) : [0, 2, 2];
    const hands = Math.min(maxPorters, Math.max(2, Math.ceil((west + east) / winterPack)));
    return {
        year: 1,
        start: tick,
        hands,
        trade: "surplus",
        priority: 0,
        homes: [hearth(0), hearth(6), hearth(6)],
        runs: [],
        barges: 0,
        bought: 0,
        landed: 0,
        delivered: 0,
    };
}
export function age(s) {
    return s.frost && !s.frost.summer ? s.tick - s.frost.start : 0;
}
export function weatherName(s) {
    if (s.frost?.summer)
        return "Summer";
    if (s.frost?.outcome === "spring")
        return "Spring";
    return age(s) >= whiteout
        ? "Blizzard"
        : age(s) >= firstSnow
            ? "Frost"
            : "Harvest";
}
export function cold(s) {
    return age(s) >= firstSnow && s.frost?.outcome !== "spring";
}
// After a defeat the valley can grow food without a summer limit.
// Buyers still take only six cartloads until the next successful thaw.
// Count at pickup so two markets cannot promise the last load.
export const reliefLoads = 6;
export function recoveryTrade(s) {
    const f = s.frost;
    return f?.summer === "rebuild" ? (f.recoveryLoads ?? reliefLoads) : Infinity;
}
export function winterHold(s) {
    const f = s.frost;
    return !f ? 0 : f.trade === "hold" ? s.grain : f.trade === "surplus" ? 12 : 0;
}
export const wallCell = (p) => ({
    x: p.x,
    z: p.z - 3,
    kind: "wall",
    vertical: false,
});
export function windbreak(s, croft) {
    return s.sites.find((h) => edge(h) && !h.vertical && h.x === croft.x && h.z === croft.z - 3);
}
export function sheltered(s, croft) {
    if (uplandAt(croft) === spring)
        return true;
    const wall = windbreak(s, croft);
    return (!!wall &&
        !!wall.hp &&
        complete(wall) &&
        (wall.kind === "wall" || !wall.open));
}
export function frozenReason(s, h) {
    const wall = windbreak(s, h);
    if (!wall)
        return "Frozen · Needs a north wall";
    if (!complete(wall)) {
        if (wall.bracing)
            return "Frozen · Bracing with timber";
        if (wall.upgrade)
            return wall.masonry
                ? "Frozen · Rebuilding in stone"
                : "Frozen · Facing in stone";
        return wall.repair
            ? "Frozen · Wall under repair"
            : "Frozen · Building north wall";
    }
    if (!wall.hp)
        return "Frozen · Repair the breach";
    return "Frozen · Close the north gate";
}
export function winterFields(s) {
    return s.sites.filter((h) => h.kind === "farm" && complete(h));
}
// Only the short summer crop is finite. The site remembers a cut if
// the croft moves. Existing baskets still make their trip home.
export function summerCrops(s, h) {
    if (s.frost?.summer !== "peace")
        return Infinity;
    const limit = uplandAt(h) === spring ? 2 : 1;
    return (limit -
        (s.frost.stubble?.find((p) => p.x === h.x && p.z === h.z)?.cuts ?? 0));
}
export function canReap(s, h) {
    return (!pasture(s, h) && summerCrops(s, h) > 0 && (!cold(s) || sheltered(s, h)));
}
export function winterPopulation(s) {
    const pop = [0, 0, 0];
    for (const w of s.workers) {
        const house = w.home && s.sites.find((h) => h.id === w.home);
        const b = house && bankAt(house);
        pop[b === banks[0] ? 1 : b === banks[1] ? 2 : 0]++;
    }
    return pop;
}
// Guests spend the winter at a market. The village must feed them once
// the snow falls even if its gate is shut, but stalls only earn from an
// open road. This gives a failed bridge or fire a recoverable cost.
export const guests = [
    { name: "Ferrymen", grain: 1, reward: 3 },
    { name: "Timber fleet", grain: 2, reward: 7 },
    { name: "Hill caravan", grain: 3, reward: 11 },
];
export const fairMeals = (thaw - firstSnow) / bellEvery + 1;
export const lanternTarget = fairMeals - 2;
export const fairBells = (s) => Math.max(0, 1 + Math.floor((age(s) - firstSnow) / bellEvery));
// New fair books remember the order of lost meals. Older stories
// record the total only. Never make up a cause or a date for them.
export function lampAt(fair, bells, i) {
    if (!fair.missed)
        return i < fair.served
            ? "paid"
            : i >= fair.served + fairMeals - bells
                ? "lost"
                : "due";
    if (i >= bells)
        return "due";
    return fair.missed.some((m) => m.n === i + 1) ? "lost" : "paid";
}
export function lastSupper(s) {
    const fair = s.frost?.fair;
    const latest = fair?.missed?.at(-1);
    return latest && latest.n === fairBells(s) ? latest : undefined;
}
function pledgeAt(s) {
    const m = lastSupper(s);
    return m?.why === "market" ? "market" : m?.to;
}
export function missedSupper(m) {
    const cause = m.why === "empty"
        ? " stood empty"
        : m.why === "grain"
            ? " ran short"
            : m.why === "market"
                ? " market closed"
                : " road blocked";
    return ("Fair meal " +
        m.n +
        " · Bell " +
        (firstSnow / bellEvery + m.n - 1) +
        " · " +
        villageNames[m.to] +
        cause);
}
function fitsBook(fair, bells) {
    const list = fair.missed;
    return (list === undefined ||
        (Array.isArray(list) &&
            list.length === bells - fair.served &&
            list.every((m, j) => m &&
                Number.isInteger(m.n) &&
                m.n > (list[j - 1]?.n ?? 0) &&
                m.n <= bells &&
                [0, 1, 2].includes(m.to) &&
                (fair.masons || m.to === fair.to) &&
                ["grain", "market", "road", "empty"].includes(m.why) &&
                (m.why !== "market" || m.to === fair.to))));
}
export const masonPortions = 1;
export function stoneEarned(fair) {
    return fair.masons ? Math.floor(fair.served / 2) : 0;
}
export function fairPrice(f, to) {
    const rate = guests[to].reward;
    return f.lastHost === to ? Math.ceil(rate / 2) : rate;
}
export function fairPay(fair, f) {
    return fair.masons
        ? stoneEarned(fair) + " stone"
        : fair.served * (f ? fairPrice(f, fair.to) : guests[fair.to].reward) +
            " crowns";
}
export function slateHaul(s) {
    const f = s.frost;
    const carried = f.runs.filter((r) => r.slate && s.workers[r.worker - 1].stone).length;
    return { carried, waiting: (f.slate ?? 0) - carried };
}
export function district(h) {
    const b = bankAt(h);
    return b === banks[0] ? 1 : b === banks[1] ? 2 : 0;
}
export function fairMarket(s, to, connected = true) {
    return s.sites.find((h) => h.kind === "market" &&
        district(h) === to &&
        complete(h) &&
        (!connected || reachable(s, h)));
}
export function fairWork(s, to) {
    return s.sites.find((h) => h.kind === "market" && district(h) === to && !complete(h));
}
export function marketReason(s, to) {
    if (!fairMarket(s, to, false)) {
        const work = fairWork(s, to);
        if (!work)
            return "Build a market here";
        const label = work.bakery === "building" ? "Fitting oven" : "Building market";
        return (label +
            (work.work
                ? " · " + Math.floor((100 * work.work) / duration) + "%"
                : " · Waiting for supplies"));
    }
    return !fairMarket(s, to) || !villageDoor(s, to)
        ? "Open the road to the market"
        : "";
}
export function fairReason(s, to) {
    if (age(s) < docksAt)
        return "Choose when the rye boat docks";
    if (age(s) >= firstSnow)
        return "The fair opens at first snow";
    return marketReason(s, to);
}
export function fairCount(f) {
    return guests.filter((_, i) => ((f.lanterns ?? 0) & (1 << i)) !== 0).length;
}
export function honored(f, to) {
    return !!((f.lanterns ?? 0) & (1 << to));
}
export function stoneArch(f, to) {
    return !!((f.arches ?? 0) & (1 << to));
}
export function fairAppeal(s) {
    return (!!s.frost &&
        !s.frost.outcome &&
        !s.frost.fair &&
        age(s) >= docksAt &&
        age(s) < firstSnow);
}
// After a mild first year, a forecast crosswind hits a different district
// between the main storms. It depends on the original year seed only.
export const crosswind = 9 * bellEvery;
export function galeDistrict(s) {
    const f = s.frost;
    if (!f || f.year === 1)
        return;
    return ((((f.windSeed ?? 0) % 3) + f.year - 2) % 3);
}
// Pick the windward deck at the start of summer. Opening another bridge
// later is a way around that forecast, never a reason to move the storm.
function forecastIce(s) {
    const dir = galeDistrict(s);
    if (dir === undefined)
        return;
    const b = banks[dir ? dir - 1 : s.frost.year % 2];
    return hasBridge(s, b) ? b.x : banks.find((other) => hasBridge(s, other))?.x;
}
export function icySpan(s, at = age(s)) {
    const x = s.frost?.windward;
    if (x !== undefined &&
        at >= crosswind &&
        s.frost?.outcome !== "spring" &&
        roofAt(s, x)?.work !== spanLength)
        return x;
}
export function iceUnderfoot(s, x, z, at) {
    if (s.frost?.windward !== x ||
        z > -driftStart(x) ||
        z <= -driftStart(x) - driftLength)
        return false;
    return icySpan(s, at) === x;
}
export function roofReason(s, x) {
    if (!s.frost || !s.crossings?.some((c) => c.x === x && c.work === spanLength))
        return "Finish the bridge first";
    if (roofAt(s, x))
        return "Roof already ordered";
    if (!connected(s, { x, z: -10 }))
        return "Reconnect the south landing";
    const need = [];
    if (s.coins < roofCost.crowns)
        need.push(roofCost.crowns - s.coins + " crowns");
    if (s.stone < roofCost.stone)
        need.push(roofCost.stone - s.stone + " stone");
    return need.length ? "Still need " + need.join(" and ") : "";
}
export function blowsLeft(s, h) {
    const elapsed = age(s);
    return (Number(elapsed < firstSnow) +
        Number(elapsed < whiteout) +
        Number(elapsed < crosswind && galeDistrict(s) === district(h)));
}
export function winterRations(year) {
    return Math.min(2, Math.floor((year - 1) / 2));
}
export function winterNeeds(s, at = age(s) + bellEvery - (age(s) % bellEvery)) {
    const fair = s.frost?.fair;
    return winterPopulation(s).map((n, i) => Math.max(1, Math.min(i
        ? fair?.masons
            ? villageCapacity(s, i)
            : hearthCapacity
        : Infinity, 1 +
        (at >= firstSnow && fair?.to === i ? guests[fair.to].grain : 0) +
        (at >= firstSnow && fair?.masons ? masonPortions : 0) +
        Math.floor(n / 2) +
        Number(at >= whiteout && at < thaw) +
        winterRations(s.frost?.year ?? 1)) - dairySupplied(s, at, i)));
}
export function villageDoor(s, to) {
    if (to === 0)
        return s.sites[0];
    return s.sites.find((h) => h.kind === "home" &&
        bankAt(h) === banks[to - 1] &&
        complete(h) &&
        s.workers.some((w) => w.home === h.id) &&
        reachable(s, h));
}
export function frostEntry(s) {
    if (s.siege || s.frost)
        return "Choose a free-build settlement";
    if (!banks.every((b) => openBank(s, b)))
        return "Reach both river villages";
    if (!villageDoor(s, 1) || !villageDoor(s, 2))
        return "Connect an occupied cottage in each village";
    return "";
}
// Prospering on a single span. Alderbank's cottage is enclosed and its
// south gate is the only way in. A second bridge is possible, never assumed.
export function frostTown(seed = 1519) {
    const s = initial(seed);
    // The installed croft now occupies the founding crew's old meeting point.
    s.workers[0].x = mill.x * 5;
    s.workers[0].z = mill.z * 5;
    s.grainTarget = 24;
    s.grain = 18;
    s.coins = 15;
    s.stone = 1;
    s.crossings = [{ x: 2, work: spanLength }];
    s.riverRoad = { from: 2, work: roadWork };
    const add = (kind, x, z, paint = 0, vertical = false) => {
        const p = { x, z, kind, vertical };
        const error = reason(s, p);
        if (error)
            throw Error("Frost town: " + error + " " + x + "," + z);
        const h = site(s.next++, p, paint);
        s.sites.push(h);
        return h;
    };
    const town = add("home", -12, 0, 3);
    add("hall", 0, 6);
    add("farm", 0, 0);
    add("farm", 6, 6);
    add("market", -6, 6, 2);
    add("quarry", 12, -12, 0, true);
    add("wood", -24, 6);
    const west = add("home", 0, -48, 1);
    add("farm", -6, -48);
    add("market", 6, -48, 1);
    const east = add("home", 18, -48, 2);
    add("market", 12, -48, 3);
    add("farm", 24, -48);
    add("wall", 0, -3);
    for (const p of perimeter(west, west))
        add(p.z === -45 ? "gate" : "wall", p.x, p.z, 0, p.vertical);
    const road = (x, z) => {
        s.tracks[key(x, z)] = paved;
    };
    for (let z = -44; z <= -4; z++)
        road(2, z);
    for (let x = -6; x <= 2; x++)
        road(x, -4);
    for (let x = 2; x <= 16; x++)
        road(x, -44);
    s.trackVersion++;
    for (const h of [town, west, east]) {
        for (const dx of [-1, 1]) {
            const w = worker(s.workers.length + 1, h.x + dx, h.z + 2);
            w.home = h.id;
            s.workers.push(w);
        }
    }
    s.frost = firstFrost(s.tick);
    return s;
}
// The previous year's stock is already ashore. Early orders travel
// on the upriver boat and are not available to the crew before it docks.
export function ryeAshore(s) {
    const f = s.frost;
    return f.bought - f.landed - (f.inbound ?? 0);
}
export function nextLift(s) {
    const f = s.frost;
    return f.inbound
        ? (f.hoistAt ?? docksAt) + (f.inbound / winterLot) * liftTicks
        : Math.max(docksAt, age(s));
}
export function ryeReason(s) {
    const f = s.frost;
    if (f.summer)
        return "The rye boat returns at harvest";
    if (age(s) >= lastTrade)
        return "The river closed for winter";
    if (f.barges >= 3)
        return "All three loads sold";
    if (nextLift(s) + liftTicks > lastTrade)
        return "No time for another lift";
    if (!bridgeOpen(s))
        return "Reopen the toll bridge";
    if (s.coins < winterPrice)
        return "Need " + (winterPrice - s.coins) + " more crowns";
    return "";
}
export function winterOrder(s, c) {
    const f = s.frost;
    if (!f)
        return "No winter in progress";
    if (c.type === "anotherWinter" && f.summer) {
        f.start = s.tick;
        delete f.summer;
        delete f.stubble;
        s.revision++;
        return "";
    }
    if (c.type === "summer" || c.type === "anotherWinter") {
        if (!f.outcome || (c.type === "anotherWinter" && f.outcome !== "spring"))
            return "Reach spring first";
        const won = f.outcome === "spring";
        strikeCamp(s);
        releaseFlock(s);
        delete f.dairy;
        f.start = s.tick;
        // Rebuilding after defeat replays the same year with the same barge
        // quota. An interrupted preorder rides in on the next boat. Anything
        // already carried by a worker still belongs to that worker.
        if (won) {
            if (f.lanterns === 7 && f.fair?.served && !f.fair.masons)
                f.lastHost = f.fair.to;
            else
                delete f.lastHost;
            delete f.recoveryLoads;
            f.year++;
            f.windSeed ??= s.seed;
            f.windward = forecastIce(s);
            f.barges = 0;
            f.bought -= f.landed;
            f.landed = 0;
        }
        else if (f.inbound)
            f.hoistAt = docksAt;
        if (c.type === "summer")
            f.summer = won ? "peace" : "rebuild";
        if (!won)
            f.recoveryLoads ??= reliefLoads;
        delete f.fair;
        delete f.missedPledge;
        s.revision++;
        f.delivered = 0;
        delete f.shared;
        delete f.seams;
        for (const h of f.homes) {
            delete h.baked;
            delete h.shortage;
            h.fire = 3;
            h.misses = h.last = h.eaten = 0;
        }
        delete f.outcome;
        delete f.ended;
        return "";
    }
    if (f.outcome)
        return "The season has ended";
    if (c.type === "refuge")
        return refugeOrder(s, c);
    if (c.type === "flock")
        return flockOrder(s, c);
    if (c.type === "pony") {
        if (f.year < 2)
            return "Pack ponies arrive in year two";
        if (c.action === "buy") {
            if (f.pony)
                return "You already have a pony";
            if (s.coins < ponyPrice)
                return "Need " + (ponyPrice - s.coins) + " more crowns";
            s.coins -= ponyPrice;
            f.pony = { working: true, trips: 0, delivered: 0 };
        }
        else {
            if (!f.pony || (c.action !== "work" && c.action !== "rest"))
                return "Choose a pony order";
            f.pony.working = c.action === "work";
        }
        return "";
    }
    if (c.type === "winterShare") {
        if (typeof c.on !== "boolean")
            return "Choose a delivery policy";
        if (c.on && !linkedBanks(s))
            return "Pave the road between the villages";
        if (c.on)
            f.sharing = true;
        else
            delete f.sharing;
        return "";
    }
    if (c.type === "bridgeRoof") {
        const why = roofReason(s, c.x);
        if (why)
            return why;
        s.coins -= roofCost.crowns;
        s.stone -= roofCost.stone;
        (f.roofs ??= []).push({ span: c.x, work: 0 });
        return "";
    }
    if (c.type === "villageOven")
        return setOven(s, c);
    if (f.summer &&
        c.type !== "winterTrade" &&
        !(f.slate && c.type === "porters"))
        return "Start the harvest first";
    switch (c.type) {
        case "porters":
            if (!Number.isInteger(c.hands) || c.hands < 0 || c.hands > maxPorters)
                return "Choose a crew size";
            f.hands = c.hands;
            break;
        case "winterTrade":
            if (!["hold", "surplus", "sell"].includes(c.trade))
                return "Choose a trade policy";
            f.trade = c.trade;
            break;
        case "winterPriority":
            if (![0, 1, 2].includes(c.to))
                return "Choose a village";
            if (c.reserve !== undefined && (!c.to || c.reserve !== true))
                return "Choose a river store";
            f.priority = c.to;
            if (c.reserve)
                f.reserve = true;
            else
                delete f.reserve;
            break;
        case "winterFair": {
            if (c.masons !== undefined) {
                if (c.masons !== true || c.to === null)
                    return "Choose a fair for the masons";
                if (f.year < 2)
                    return "The masons visit from year two";
            }
            if (c.to === null) {
                if (age(s) < docksAt || age(s) >= firstSnow)
                    return "The invitation window has closed";
                delete f.fair;
            }
            else {
                if (![0, 1, 2].includes(c.to))
                    return "Choose a market";
                const err = fairReason(s, c.to);
                if (err)
                    return err;
                f.fair = { to: c.to, served: 0, missed: [] };
                if (c.masons)
                    f.fair.masons = true;
            }
            s.revision++;
            break;
        }
        case "barge": {
            const err = ryeReason(s);
            if (err)
                return err;
            s.coins -= winterPrice;
            f.barges++;
            f.bought += winterLot;
            if (!f.inbound)
                f.hoistAt = nextLift(s);
            f.inbound = (f.inbound ?? 0) + winterLot;
            break;
        }
    }
    return "";
}
// Planning orders advance a single tick. A worker can collect grain
// or a meal can fall due on the same tick as an unrelated order.
// Observe actual pickups rather than assigning the change to the order.
export function millBefore(s) {
    return { grain: s.grain, loads: s.workers.map((w) => w.cargo) };
}
export function millReceipt(s, prior) {
    const f = s.frost;
    if (!f || prior.grain === s.grain)
        return "";
    const diff = prior.grain - s.grain;
    let other = diff;
    const why = [];
    function taken(n, where) {
        if (!n)
            return;
        why.push(n + " " + where);
        other -= n;
    }
    for (const w of s.workers) {
        if (prior.loads[w.id - 1] !== 0 || !w.cargo)
            continue;
        if (w.phase === "Supplying market")
            taken(w.cargo, "to market");
        if (w.phase === "Delivering provisions") {
            const run = f.runs.find((r) => r.worker === w.id);
            if (run && !run.from)
                taken(w.cargo + (w.cargo > winterPack ? 1 : 0), "to " +
                    villageNames[run.to] +
                    (w.cargo > winterPack ? " incl. feed" : ""));
        }
    }
    if (!f.summer && age(s) && age(s) % bellEvery === 0)
        taken(f.homes[0].last, "for supper");
    taken((s.workers.length - prior.loads.length) * arrivalGrain, "for arrivals");
    if (other < 0)
        why.push("+" + -other + " delivered");
    if (other > 0)
        why.push(other + " used");
    return "Grain · " + why.join(" · ");
}
// Forecast only the loads already moving. walk() reaches the last
// doorstep on one tick and hands over the sacks on the following tick.
// A changed gate or a fractional reroute is unconfirmed until walk replans.
export function deliveryTime(s, r) {
    const w = s.workers[r.worker - 1];
    const door = r.to && !r.returning ? s.sites.find((h) => h.id === r.site) : undefined;
    const travel = loadedWalk(s, w, door ? approach(door) : [mill]);
    if (travel !== undefined)
        return travel + 1;
}
function loadedWalk(s, w, goals) {
    if ((!w.cargo && w.phase !== "Bringing slate") ||
        w.blocked ||
        w.revision !== s.revision)
        return;
    if (w.path.length &&
        s.sites.some((h) => h.kind === "gate" && ((h.open && h.swing !== undefined) || h.closing)))
        return;
    const end = w.path.at(-1) ?? { x: w.x / 5, z: w.z / 5 };
    if (!goals.some((p) => p.x === end.x && p.z === end.z))
        return;
    return walkTicks(s, w);
}
export function walkTicks(s, w, steady = false, offset = 0) {
    let x = w.x, z = w.z, t = 0;
    const now = age(s);
    for (const p of w.path) {
        const road = s.tracks[key(p.x, p.z)] === paved;
        const distance = Math.abs(p.x * 5 - x) + Math.abs(p.z * 5 - z);
        // A gust can arrive partway across a plank. Count fractional steps
        // the same way as walk(), including the worker's missed footfall.
        if (road && s.frost?.windward !== p.x)
            t += Math.ceil(distance / 2);
        else
            for (let n = 0; n < distance;) {
                t++;
                const at = steady ? now : now + offset + t;
                if (road && !iceUnderfoot(s, p.x, p.z, at))
                    n += 2;
                else if (at < firstSnow || (s.tick + offset + t + w.id) % 3 !== 0)
                    n++;
            }
        x = p.x * 5;
        z = p.z * 5;
    }
    return t;
}
// Keep the maximum basket reserved until a crop is cut. Once underway,
// its time to the meal includes the remaining bake as well as the walk.
export function ovenDelivery(s, to) {
    const w = bakerIn(s, to);
    if (!w?.cargo)
        return;
    const oven = s.sites.find((h) => h.id === w.oven);
    const farm = s.sites.find((h) => h.id === w.job);
    if (!oven || !farm || !reachable(s, oven) || !villageDoor(s, to))
        return;
    const travel = w.time ? 0 : loadedWalk(s, w, approach(oven));
    if (travel === undefined)
        return;
    return {
        amount: w.cargo + northernBonus(s, farm),
        ticks: travel + bakeTicks - w.time,
    };
}
// For the paused council only. A croft can freeze or a gate can close,
// so never count an uncut crop in food due before the bell.
export function plannedLoaf(s, to) {
    const w = bakerIn(s, to);
    if (!w ||
        w.blocked ||
        w.cargo ||
        (w.phase !== "To the croft" && w.phase !== "Harvesting"))
        return;
    const oven = s.sites.find((h) => h.id === w.oven), farm = s.sites.find((h) => h.id === w.job);
    if (!oven || !farm || !reachable(s, oven) || !villageDoor(s, to))
        return;
    let from = { x: w.x / 5, z: w.z / 5 }, offset = harvestTicks - w.time;
    if (w.phase === "To the croft") {
        const goals = approach(farm);
        const path = w.revision === s.revision && w.path.length
            ? w.path
            : Number.isInteger(from.x) && Number.isInteger(from.z)
                ? crewRoute(s, from, goals)
                : undefined;
        if (!path)
            return;
        from = path.at(-1) ?? from;
        if (!goals.some((p) => p.x === from.x && p.z === from.z))
            return;
        offset =
            walkTicks(s, { x: w.x, z: w.z, id: w.id, path }) + 1 + harvestTicks;
    }
    const path = crewRoute(s, from, approach(oven));
    if (!path)
        return;
    const ticks = offset +
        walkTicks(s, { x: from.x * 5, z: from.z * 5, id: w.id, path }, false, offset) +
        bakeTicks;
    if (!s.frost?.summer && age(s) + ticks > thaw)
        return;
    return { amount: 3 + northernBonus(s, farm), ticks };
}
// Only count a cut basket or a loaded cart. A farmer who still has to
// reach the field can lose a crop to a breach. A cart needs a free hoist.
export function millDelivery(s, w) {
    if (!w.cargo || w.oven || w.phase !== "Hauling grain")
        return;
    const h = s.sites.find((q) => q.id === w.job);
    if (!h)
        return;
    const amount = w.cargo + northernBonus(s, h);
    if (w.cart && w.time)
        return { amount, ticks: unloadTicks - w.time };
    const travel = loadedWalk(s, w, w.cart ? bays : [mill]);
    if (travel === undefined)
        return;
    if (w.cart) {
        const here = { x: w.x / 5, z: w.z / 5 };
        const end = w.path.at(-1) ?? here;
        // Drivers also stop at the first earlier bay that opens on their way.
        const bay = (p) => p.z === mill.z && bays.some((b) => b.x === p.x);
        if (w.path.length &&
            (bay(here) || w.path.some((p, i) => i + 1 < w.path.length && bay(p))))
            return;
        // A cart can claim a different bay when two drivers converge.
        // Keep it out of the meal total until their destinations separate.
        if (s.workers.some((other) => {
            if (other === w || !other.cart || other.phase !== "Hauling grain")
                return false;
            const p = other.path.at(-1) ?? { x: other.x / 5, z: other.z / 5 };
            return p.x === end.x && p.z === end.z;
        }))
            return;
    }
    return { amount, ticks: travel + (w.cart ? unloadTicks : 1) };
}
export function onTheWay(s, to) {
    const left = bellEvery - (age(s) % bellEvery);
    let soon = 0, late = 0, waiting = 0, first = Infinity;
    const add = (ticks, amount) => {
        if (ticks === undefined)
            waiting += amount;
        else if (ticks <= left) {
            soon += amount;
            first = Math.min(first, ticks);
        }
        else
            late += amount;
    };
    let promised = 0;
    for (const r of s.frost.runs) {
        if (r.returning) {
            if (!to && s.workers[r.worker - 1].cargo)
                add(deliveryTime(s, r), ponyLoad);
            continue;
        }
        if (r.to && (r.from ?? 0) === to && !s.workers[r.worker - 1].cargo)
            promised += toCollect(r);
        if (!r.slate && r.to === to)
            add(deliveryTime(s, r), loadSize(r));
    }
    const batch = ovenDelivery(s, to);
    if (batch)
        add(batch.ticks, batch.amount);
    if (to === 0)
        for (const w of s.workers) {
            const load = millDelivery(s, w);
            if (load)
                add(load.ticks, load.amount);
        }
    return { soon, late, waiting, first, batch, promised };
}
export function winterDue(s, to) {
    return s.frost.runs.reduce((n, r) => n + Number(!r.slate && !r.returning && r.to === to) * loadSize(r), breadDue(s, to));
}
export function unloaded(w) {
    return (!w.job &&
        !w.cargo &&
        !w.payment &&
        !w.timber &&
        !w.cart &&
        !w.stone &&
        !w.bread);
}
// A two-supper store is a delivery preference. The next bell may
// bring guests or a blizzard. Avoid sending a year's last load for an
// imaginary extra meal. It still takes grain, a real porter and shelf space.
export function secondMeal(s, to) {
    const later = age(s) - (age(s) % bellEvery) + 2 * bellEvery;
    return later <= thaw ? winterNeeds(s, later)[to] : 0;
}
export function pantryGoal(s, to, need) {
    const f = s.frost;
    if (!f.reserve || f.priority !== to)
        return need;
    return Math.min(villageCapacity(s, to), need + secondMeal(s, to));
}
export function porterRoom(s, to, need, load = winterPack) {
    // Leave space for the local baker. Extra porters can still cover an
    // emergency if the village already needs more for its next meal.
    const supply = s.frost.homes[to].store + winterDue(s, to);
    // A village requesting early deliveries doesn't count a working
    // oven as grain on its shelf. Keep physical room for the actual batch.
    if (s.frost.reserve &&
        s.frost.priority === to &&
        supply - breadDue(s, to) < pantryGoal(s, to, need))
        return supply + load <= villageCapacity(s, to);
    const local = s.sites.find((h) => h.villageOven && district(h) === to && h.bakery === "ready");
    const cap = local && reachable(s, local) && supply >= need
        ? villageCapacity(s, to) - batchSize(to)
        : villageCapacity(s, to);
    return supply + load <= cap;
}
// Keep a full meal for the donor. A porter leaving to collect food
// reserves a sack but only picks up the grain at a connected cottage.
function spare(s, from, need) {
    return s.frost.homes[from].store - pantryGoal(s, from, need);
}
export function neighborAid(s, need = winterNeeds(s)) {
    const f = s.frost;
    if (!f || !linkedBanks(s))
        return;
    for (const to of [1, 2]) {
        const from = to === 1 ? 2 : 1;
        let room = spare(s, from, need[from]);
        if (room < winterPack ||
            f.homes[to].store + winterDue(s, to) >= need[to] ||
            !porterRoom(s, to, need[to]))
            continue;
        for (const r of f.runs)
            if (r.from === from && !s.workers[r.worker - 1].cargo)
                room -= winterPack;
        if (room < winterPack)
            continue;
        const donor = villageDoor(s, from), recipient = villageDoor(s, to);
        if (donor && recipient)
            return { from, to, donor, recipient };
    }
}
function share(s, free, need, millAvailable) {
    const f = s.frost;
    if (!f.sharing)
        return false;
    const offer = neighborAid(s, need);
    if (!offer)
        return false;
    const { donor, recipient, to, from } = offer;
    // A porter near the mill should carry its grain north, unless doing so
    // would eat into Oakmoot's next meal.
    const distance = (w) => (w.post ? 5000 : 0) +
        Math.abs(w.x - donor.x * 5) +
        Math.abs(w.z - donor.z * 5);
    free.sort((a, b) => distance(a) - distance(b) || a.id - b.id);
    if (free[0].z > -27 * 5 && millAvailable >= need[0] + winterPack)
        return false;
    const w = free.shift();
    f.runs.push({ worker: w.id, to, site: recipient.id, from });
    phase(w, "Collecting provisions");
    return true;
}
// The mill can keep 24 grain dry without help. Two workers can turn
// another 24 by hand in the loft. Count only people at the racks.
// Delivered grain and trips already under way are never taken away.
export const loftHands = 2;
export function drying(s) {
    return (s.frost?.loft?.filter((id) => s.workers[id - 1].phase === "Drying grain")
        .length ?? 0);
}
export function dryLimit(s) {
    return s.frost ? 24 + drying(s) * 12 : Infinity;
}
export function millGoal(s) {
    if (!s.frost)
        return s.grainTarget;
    return s.frost.loft ? 48 : Math.min(24, s.grainTarget ?? 24);
}
export function workLoft(s, open) {
    const f = s.frost;
    if (!f)
        return;
    if (open) {
        f.loft ??= [];
        return;
    }
    for (const id of f.loft ?? []) {
        const w = s.workers[id - 1];
        phase(w, w.x % 5 || w.z % 5 ? "Returning" : "Idle");
    }
    delete f.loft;
}
export const dryingRack = (slot) => ({
    x: mill.x + (slot === 0 ? -1 : 1),
    z: mill.z,
});
export function staffLoft(s) {
    const crew = s.frost?.loft;
    if (!crew || crew.length >= loftHands)
        return;
    const distance = (w) => (w.post ? 5000 : 0) +
        Math.abs(w.x - mill.x * 5) +
        Math.abs(w.z - mill.z * 5);
    const free = s.workers
        .filter((w) => unloaded(w) && available(w) && !(w.x % 5 || w.z % 5) && !isolated(s, w))
        .sort((a, b) => distance(a) - distance(b) || a.id - b.id);
    for (const w of free) {
        if (crew.length >= loftHands)
            break;
        crew.push(w.id);
        phase(w, "To the loft");
    }
}
// When a village asks for a buffer, let a local hand take a distant
// baker's place. Neither worker may leave a step unfinished. Never
// interrupt a post, a cut already underway or a loaded basket.
function localRelief(s) {
    const f = s.frost;
    const w = bakerIn(s, f.priority);
    if (!w ||
        w.phase !== "To the croft" ||
        w.x % 5 ||
        w.z % 5 ||
        w.z <= -30 * 5 ||
        w.post === w.job)
        return;
    const farm = s.sites.find((h) => h.id === w.job);
    if (!farm)
        return;
    const dist = (a) => Math.abs(a.x / 5 - farm.x) + Math.abs(a.z / 5 - farm.z);
    const next = s.workers
        .filter((a) => a.z <= riverRoadZ * 5 &&
        !a.post &&
        !(a.x % 5 || a.z % 5) &&
        available(a) &&
        unloaded(a) &&
        dist(a) + 8 < dist(w) &&
        !isolated(s, a))
        .sort((a, b) => dist(a) - dist(b) || a.id - b.id)[0];
    if (!next)
        return;
    next.oven = w.oven;
    next.job = w.job;
    phase(next, "To the croft");
    phase(w, "Idle");
}
// Select a real idle villager at a whole cell. Reducing the crew never
// destroys a load or changes the route of someone already on the road.
export function sendPorters(s) {
    const f = s.frost;
    if (f.reserve && !f.summer)
        localRelief(s);
    // Muster at the start of each year before loading the first cart.
    // The first few planning orders should not appear to cost three grain.
    if ((!f.summer && age(s) <= 20) || f.runs.length >= f.hands)
        return;
    const free = s.workers.filter((w) => unloaded(w) && available(w) && !(w.x % 5 || w.z % 5) && !isolated(s, w));
    if (!free.length)
        return;
    const need = winterNeeds(s);
    while (free.length && f.runs.length < f.hands) {
        const reserved = f.runs.reduce((sum, r) => sum +
            (r.to && !r.from && !r.returning && !s.workers[r.worker - 1].cargo
                ? toCollect(r)
                : 0), 0);
        const stock = s.grain - reserved;
        if (!f.summer && share(s, free, need, stock))
            continue;
        const choices = [1, 2].filter((to) => !f.summer &&
            stock >= winterPack + need[0] &&
            porterRoom(s, to, need[to]) &&
            villageDoor(s, to));
        // Compare bells of food left, counting loads already committed to a
        // village. A priority is one bell of head start, never total starvation.
        const score = (to) => {
            const total = f.homes[to].store + winterDue(s, to);
            if (!f.reserve)
                return total / need[to] - Number(f.priority === to);
            // Keep an empty neighbor ahead of filling tomorrow's shelf.
            const usable = total - breadDue(s, to);
            if (usable < need[to])
                return usable / need[to] - 2;
            if (to === f.priority && usable < pantryGoal(s, to, need[to]))
                return 0;
            return total / need[to];
        };
        choices.sort((a, b) => score(a) - score(b));
        const buy = !f.summer && ryeAshore(s) > winterDue(s, 0) && bridgeOpen(s);
        // Food comes first. Once the next meal is covered we can spare a
        // porter for the quay. The last block can come home after the thaw.
        const slate = !!f.slate &&
            !buy &&
            f.slate > f.runs.filter((r) => r.slate).length &&
            (f.summer ||
                choices.every((i) => f.homes[i].store + winterDue(s, i) >= need[i])) &&
            bridgeOpen(s);
        const to = slate || (buy && (!choices.length || stock < 9 || score(choices[0]) >= 2))
            ? 0
            : choices[0];
        if (to === undefined)
            break;
        const destination = to ? mill : quay;
        const dist = (w) => (w.post ? 5000 : 0) +
            Math.abs(w.x - destination.x * 5) +
            Math.abs(w.z - destination.z * 5);
        free.sort((a, b) => dist(a) - dist(b) || a.id - b.id);
        const w = free.shift();
        const run = {
            worker: w.id,
            to,
            site: to ? villageDoor(s, to).id : 0,
        };
        if (slate)
            run.slate = true;
        if (to &&
            f.pony?.working &&
            stock >= need[0] + ponyLoad + 1 &&
            !f.runs.some((a) => a.pony) &&
            porterRoom(s, to, need[to], ponyLoad))
            run.pony = { steps: 0, trail: [] };
        f.runs.push(run);
        phase(w, to
            ? "Collecting provisions"
            : slate
                ? "Meeting the masons"
                : "Meeting the barge");
    }
}
function release(s, w) {
    const f = s.frost;
    f.runs.splice(f.runs.findIndex((r) => r.worker === w.id), 1);
    phase(w, "Idle");
}
// Retain the handler's last two metres in fifths, the same scale as
// worker motion. The animal follows the turn through a gate or onto the
// bridge instead of being offset from the worker's current heading.
function lead(s, w, r, goals) {
    const horse = r.pony;
    if (!horse)
        return walk(s, w, goals);
    let { x, z } = w;
    const arrived = walk(s, w, goals);
    while (x !== w.x || z !== w.z) {
        horse.trail.unshift({ x, z });
        if (horse.trail.length > 10)
            horse.trail.pop();
        horse.steps++;
        x += Math.sign(w.x - x);
        z += Math.sign(w.z - z);
    }
    return arrived;
}
export function provisionTrip(s, w) {
    const f = s.frost;
    if (f.refuge?.worker === w.id) {
        passTrip(s, w);
        return true;
    }
    if (f.flock?.worker === w.id) {
        shepherdTrip(s, w);
        return true;
    }
    const slot = f.loft?.indexOf(w.id) ?? -1;
    if (slot >= 0) {
        if (w.phase === "To the loft" && walk(s, w, [dryingRack(slot)]))
            phase(w, "Drying grain");
        return true;
    }
    const r = f.runs.find((r) => r.worker === w.id);
    if (!r)
        return false;
    const atNode = !(w.x % 5 || w.z % 5);
    if (r.returning) {
        if (lead(s, w, r, [mill])) {
            s.grain += w.cargo;
            w.cargo = 0;
            release(s, w);
        }
        return true;
    }
    if (r.to === 0) {
        if (!w.cargo && !w.stone) {
            if (atNode && !bridgeOpen(s))
                release(s, w);
            else if (walk(s, w, [quay])) {
                if (r.slate) {
                    w.stone = 1;
                    phase(w, "Bringing slate");
                }
                else {
                    w.cargo = winterPack;
                    phase(w, "Bringing rye");
                }
            }
        }
        else if (walk(s, w, [mill])) {
            if (r.slate) {
                s.stone += w.stone;
                w.stone = 0;
                if (f.slate === 1)
                    delete f.slate;
                else
                    f.slate = f.slate - 1;
            }
            else {
                f.landed += w.cargo;
                s.grain += w.cargo;
                w.cargo = 0;
            }
            release(s, w);
        }
        return true;
    }
    const h = s.sites.find((a) => a.id === r.site);
    if (atNode &&
        (!h || !reachable(s, h) || !s.workers.some((a) => a.home === r.site))) {
        const alt = villageDoor(s, r.to);
        if (!alt) {
            if (r.pony && w.cargo) {
                r.returning = true;
                phase(w, "Leading pony home");
                return true;
            }
            release(s, w);
            if (w.cargo)
                phase(w, "Returning grain");
            return true;
        }
        r.site = alt.id;
        phase(w, w.cargo ? "Delivering provisions" : "Collecting provisions");
        return true;
    }
    if (!w.cargo && r.from) {
        // A bell or a gate closure can invalidate the offer while the
        // porter walks. Finish a fractional step before changing course.
        if (!atNode) {
            walk(s, w, []);
            return true;
        }
        const donor = villageDoor(s, r.from);
        if (!donor || spare(s, r.from, winterNeeds(s)[r.from]) < winterPack) {
            release(s, w);
        }
        else if (walk(s, w, approach(donor))) {
            f.homes[r.from].store -= winterPack;
            w.cargo = winterPack;
            phase(w, "Delivering provisions");
        }
    }
    else if (!w.cargo) {
        if (walk(s, w, [mill])) {
            // At pickup, a meal or a sale may have used promised grain.
            if (r.pony && s.grain < toCollect(r))
                delete r.pony;
            if (s.grain < winterPack) {
                release(s, w);
                return true;
            }
            if (r.pony)
                f.pony.trips++;
            s.grain -= toCollect(r);
            w.cargo = loadSize(r);
            phase(w, "Delivering provisions");
        }
    }
    else if (lead(s, w, r, h ? approach(h) : [mill])) {
        provisionArrived(s, r.to, "porter", w.cargo);
        if (r.from)
            f.shared = (f.shared ?? 0) + w.cargo;
        else
            f.delivered += w.cargo;
        if (r.pony) {
            f.pony.delivered += w.cargo;
            w.cargo = 0;
            r.returning = true;
            phase(w, "Leading pony home");
        }
        else {
            w.cargo = 0;
            release(s, w);
        }
    }
    return true;
}
export function winterBell(s) {
    const f = s.frost, t = age(s);
    if (f.inbound && t === (f.hoistAt ?? docksAt) + liftTicks) {
        f.inbound -= winterLot;
        if (f.inbound)
            f.hoistAt = t;
        else {
            delete f.inbound;
            delete f.hoistAt;
        }
    }
    const stormBank = t === crosswind ? galeDistrict(s) : undefined;
    if (t === firstSnow || t === whiteout || stormBank !== undefined) {
        s.revision++;
        for (const h of winterFields(s)) {
            if (stormBank !== undefined && district(h) !== stormBank)
                continue;
            const a = windbreak(s, h);
            if (!a || !complete(a) || !a.hp)
                continue;
            if (!--a.hp) {
                delete a.closing;
                delete a.swing;
            }
            s.revision++;
        }
    }
    // Frost holds the growth clock, even if a sheltered croft loses its
    // wall just before ripening. Already cut grain stays with the farmer.
    if (t >= firstSnow) {
        for (const h of winterFields(s))
            if (h.ready >= s.tick && !sheltered(s, h))
                h.ready++;
    }
    if (!t || t % bellEvery)
        return;
    const portions = winterNeeds(s, t);
    const atMill = s.grain;
    const earlier = f.fair?.served;
    const pop = winterPopulation(s);
    // Settle a shared supper against the same pre-meal stocks regardless
    // of the host's position in the valley.
    if (f.fair?.masons && t >= firstSnow) {
        const miss = f.homes.findIndex((h, i) => !pop[i] ||
            (i ? h.store : atMill) < portions[i] ||
            !villageDoor(s, i));
        if (miss >= 0)
            f.missedPledge = miss;
        else if (!fairMarket(s, f.fair.to))
            f.missedPledge = "market";
        else
            delete f.missedPledge;
    }
    for (let i = 0; i < 3; i++) {
        const hearth = f.homes[i];
        const stock = i ? hearth.store : s.grain;
        const paid = Math.min(stock, portions[i]);
        if (i)
            hearth.store -= paid;
        else
            s.grain -= paid;
        hearth.eaten += paid;
        hearth.last = paid;
        if (paid < portions[i] || !pop[i]) {
            hearth.fire--;
            hearth.misses++;
            hearth.shortage = missed(s, i, paid, portions, atMill, pop[i]);
        }
        else {
            hearth.fire = Math.min(3, hearth.fire + 1);
            if (t >= firstSnow &&
                f.fair?.to === i &&
                f.missedPledge === undefined &&
                fairMarket(s, f.fair.to) &&
                villageDoor(s, f.fair.to)) {
                f.fair.served++;
                if (f.fair.masons) {
                    if (!(f.fair.served % 2))
                        f.slate = (f.slate ?? 0) + 1;
                }
                else
                    s.coins += fairPrice(f, f.fair.to);
            }
        }
    }
    if (f.fair?.missed && t >= firstSnow && earlier === f.fair.served) {
        const to = typeof f.missedPledge === "number" ? f.missedPledge : f.fair.to;
        const shortage = f.homes[to].shortage;
        const why = !pop[to]
            ? "empty"
            : !villageDoor(s, to)
                ? "road"
                : shortage?.at === t
                    ? "grain"
                    : "market";
        f.fair.missed.push({ n: fairBells(s), to, why });
    }
    if (f.homes.some((h) => !h.fire))
        f.outcome = "lost";
    else if (t >= thaw) {
        f.outcome = "spring";
        if (f.fair && f.fair.served >= lanternTarget) {
            if (f.fair.masons && !stoneArch(f, f.fair.to)) {
                f.arches = (f.arches ?? 0) | (1 << f.fair.to);
                s.revision++;
            }
            if (!honored(f, f.fair.to)) {
                f.lanterns = (f.lanterns ?? 0) | (1 << f.fair.to);
                (f.lanternYears ??= []).push({ ...f.fair, year: f.year });
                s.revision++;
            }
        }
    }
    if (f.refuge)
        passMeal(s);
    if (f.outcome)
        f.ended = s.tick;
}
export function checkWinter(s) {
    const f = s.frost;
    const nat = (n) => Number.isSafeInteger(n) && n >= 0;
    validateOvens(s);
    if (f === undefined) {
        if (s.workers.some((w) => winterPhases.includes(w.phase)))
            throw Error("Missing winter");
        return;
    }
    if (!f ||
        s.siege ||
        !banks.every((b) => openBank(s, b)) ||
        (f.windward !== undefined &&
            (f.year < 2 ||
                !s.crossings?.some((c) => c.x === f.windward && c.work === spanLength))) ||
        !nat(f.start) ||
        f.start > s.tick ||
        (f.recoveryLoads !== undefined &&
            (!nat(f.recoveryLoads) ||
                f.recoveryLoads > reliefLoads ||
                f.summer === "peace")) ||
        (f.summer !== undefined &&
            (!["peace", "rebuild"].includes(f.summer) ||
                (f.summer === "peace" && f.year < 2) ||
                f.homes?.some((h) => h?.fire !== 3 || h.misses || h.last || h.eaten))) ||
        !nat(age(s)) ||
        age(s) > thaw ||
        !nat(f.year) ||
        !f.year ||
        (f.windSeed !== undefined &&
            (!nat(f.windSeed) || f.windSeed > 0xffffffff)) ||
        (f.lanterns !== undefined &&
            (!nat(f.lanterns) ||
                f.lanterns > 7 ||
                fairCount(f) > f.year - 1 + Number(f.outcome === "spring"))) ||
        (f.arches !== undefined &&
            (!nat(f.arches) ||
                !f.arches ||
                f.arches > 7 ||
                (f.arches & (f.lanterns ?? 0)) !== f.arches ||
                guests.filter((_, i) => stoneArch(f, i)).length >
                    f.year - 2 + Number(f.outcome === "spring"))) ||
        (f.lastHost !== undefined &&
            (f.year < 4 || f.lanterns !== 7 || ![0, 1, 2].includes(f.lastHost))) ||
        (f.missedPledge !== undefined &&
            (!f.fair?.masons ||
                age(s) < firstSnow ||
                ![0, 1, 2, "market"].includes(f.missedPledge) ||
                f.fair.served > Math.floor((age(s) - firstSnow) / bellEvery))) ||
        (f.fair !== undefined &&
            (!f.fair ||
                age(s) < docksAt ||
                ![0, 1, 2].includes(f.fair.to) ||
                !nat(f.fair.served) ||
                !fitsBook(f.fair, fairBells(s)) ||
                (f.fair.masons && f.fair.missed && f.missedPledge !== pledgeAt(s)) ||
                (f.fair.masons !== undefined &&
                    (f.year < 2 || f.fair.masons !== true)) ||
                f.fair.served >
                    Math.max(0, Math.floor((age(s) - firstSnow) / bellEvery) + 1))) ||
        (f.pony !== undefined &&
            (!f.pony ||
                f.year < 2 ||
                typeof f.pony.working !== "boolean" ||
                !nat(f.pony.trips) ||
                f.pony.trips > s.tick ||
                !nat(f.pony.delivered) ||
                f.pony.delivered % ponyLoad ||
                f.pony.delivered > f.pony.trips * ponyLoad)) ||
        !nat(f.hands) ||
        f.hands > maxPorters ||
        ![0, 1, 2].includes(f.priority) ||
        (f.reserve !== undefined && (!f.priority || f.reserve !== true)) ||
        !["surplus", "sell", "hold"].includes(f.trade) ||
        (f.slate !== undefined &&
            (!nat(f.slate) ||
                !f.slate ||
                f.slate > Math.floor(s.tick / (2 * bellEvery)) ||
                f.year < 2)) ||
        !nat(f.delivered) ||
        f.delivered % winterPack ||
        (f.sharing !== undefined && (f.sharing !== true || !linkedBanks(s))) ||
        (f.shared !== undefined &&
            (!nat(f.shared) || f.shared % winterPack || !linkedBanks(s))) ||
        !nat(f.barges) ||
        f.barges > 3 ||
        !nat(f.bought) ||
        (f.inbound !== undefined &&
            (!nat(f.inbound) ||
                !f.inbound ||
                age(s) >= (f.hoistAt ?? docksAt) + liftTicks ||
                nextLift(s) > lastTrade ||
                (f.hoistAt !== undefined &&
                    (!nat(f.hoistAt) ||
                        f.hoistAt < docksAt ||
                        f.hoistAt > Math.max(docksAt, age(s)))) ||
                f.inbound > winterLot * f.barges ||
                f.inbound % winterLot !== 0)) ||
        (f.hoistAt !== undefined && !f.inbound) ||
        f.bought < f.barges * winterLot ||
        f.bought > f.year * 3 * winterLot ||
        !nat(f.landed) ||
        f.landed % winterPack ||
        f.bought % winterPack ||
        f.landed > f.bought ||
        !Array.isArray(f.homes) ||
        f.homes.length !== 3 ||
        f.homes.some((h, i) => !h ||
            !checkShortage(s, h, i) ||
            !nat(h.store) ||
            h.store > villageCapacity(s, i) ||
            !nat(h.fire) ||
            h.fire > 3 ||
            !nat(h.misses) ||
            h.misses > Math.floor(age(s) / bellEvery) ||
            (h.baked !== undefined && (!i || !nat(h.baked) || h.baked % 3)) ||
            !nat(h.eaten) ||
            !nat(h.last)) ||
        !Array.isArray(f.runs) ||
        f.runs.length > maxPorters)
        throw Error("Invalid winter stores");
    // Save the three first-light years only. Older snapshots containing
    // just the lantern bitset stay valid, without inventing past scores.
    if (f.lanternYears !== undefined) {
        const entries = f.lanternYears;
        if (!Array.isArray(entries) ||
            !entries.length ||
            entries.length > 3 ||
            entries.some((a, k) => !a ||
                ![0, 1, 2].includes(a.to) ||
                !honored(f, a.to) ||
                !nat(a.year) ||
                a.year <= (entries[k - 1]?.year ?? 0) ||
                a.year > f.year - Number(f.outcome !== "spring") ||
                (a.masons !== undefined &&
                    (a.year < 2 || a.masons !== true || !stoneArch(f, a.to))) ||
                !nat(a.served) ||
                a.served < lanternTarget ||
                a.served > fairMeals ||
                !fitsBook(a, fairMeals) ||
                entries.some((b, j) => j < k && b.to === a.to) ||
                (a.year === f.year &&
                    (f.fair?.to !== a.to ||
                        f.fair.served !== a.served ||
                        f.fair.masons !== a.masons ||
                        (a.missed?.length ?? -1) !== (f.fair.missed?.length ?? -1) ||
                        a.missed?.some((m, j) => {
                            const rec = f.fair?.missed?.[j];
                            return m.n !== rec?.n || m.to !== rec.to || m.why !== rec.why;
                        })))))
            throw Error("Invalid lantern years");
    }
    const ended = f.homes.some((h) => !h.fire)
        ? "lost"
        : age(s) === thaw
            ? "spring"
            : undefined;
    if (f.outcome !== ended || f.ended !== (ended ? s.tick : undefined))
        throw Error("Invalid winter result");
    const crew = new Set();
    checkPass(s, crew);
    checkFlock(s, crew);
    if (f.loft !== undefined) {
        if (!Array.isArray(f.loft) ||
            f.loft.length > loftHands ||
            s.grainTarget !== 48)
            throw Error("Invalid drying loft");
        for (const [slot, id] of f.loft.entries()) {
            const w = s.workers[id - 1], p = dryingRack(slot);
            if (!nat(id) ||
                !w ||
                crew.has(id) ||
                !unloaded(w) ||
                w.visit ||
                w.time ||
                !(w.phase === "To the loft" ||
                    (w.phase === "Drying grain" &&
                        !w.path.length &&
                        !w.blocked &&
                        w.x === 5 * p.x &&
                        w.z === 5 * p.z)))
                throw Error("Invalid miller");
            crew.add(id);
        }
    }
    for (const r of f.runs) {
        const w = s.workers[r?.worker - 1];
        if (!r ||
            !w ||
            !nat(r.worker) ||
            crew.has(r.worker) ||
            !nat(r.site) ||
            ![0, 1, 2].includes(r.to) ||
            !r.to !== !r.site ||
            (r.from !== undefined &&
                (!linkedBanks(s) ||
                    !r.to ||
                    ![1, 2].includes(r.from) ||
                    r.from === r.to)) ||
            w.job ||
            w.source ||
            (r.slate === undefined
                ? !!w.stone
                : r.slate !== true || !!r.to || !!w.cargo) ||
            w.payment ||
            w.bread ||
            w.cart ||
            w.timber ||
            (r.pony !== undefined &&
                (!f.pony ||
                    !r.pony ||
                    !r.to ||
                    r.from !== undefined ||
                    r.slate !== undefined)) ||
            (r.returning !== undefined && (!r.pony || r.returning !== true)) ||
            ![0, loadSize(r)].includes(w.cargo) ||
            w.phase !==
                (r.returning
                    ? "Leading pony home"
                    : r.to
                        ? w.cargo
                            ? "Delivering provisions"
                            : "Collecting provisions"
                        : r.slate
                            ? w.stone
                                ? "Bringing slate"
                                : "Meeting the masons"
                            : w.cargo
                                ? "Bringing rye"
                                : "Meeting the barge") ||
            ((w.x % 5 || w.z % 5) && !w.path.length))
            throw Error("Invalid winter delivery");
        if (r.pony) {
            const { steps, trail } = r.pony;
            if (!nat(steps) ||
                steps > s.tick * 2 ||
                !Array.isArray(trail) ||
                trail.length !== Math.min(10, steps) ||
                (!r.returning && !w.cargo && steps !== 0) ||
                ((r.returning || w.cargo) &&
                    f.pony.trips < f.pony.delivered / ponyLoad + Number(!!w.cargo)) ||
                (r.returning && !w.cargo && !f.pony.delivered))
                throw Error("Invalid pack train");
            let last = w;
            for (const p of trail) {
                if (!p ||
                    !Number.isInteger(p.x) ||
                    !Number.isInteger(p.z) ||
                    Math.abs(last.x - p.x) + Math.abs(last.z - p.z) !== 1)
                    throw Error("Invalid hoof trail");
                last = p;
            }
        }
        const dest = s.sites.find((h) => h.id === r.site);
        if (dest && (dest.kind !== "home" || bankAt(dest) !== banks[r.to - 1]))
            throw Error("Wrong hearth");
        crew.add(r.worker);
    }
    if (s.workers.some((w) => winterPhases.includes(w.phase) !== crew.has(w.id)) ||
        winterDue(s, 0) > ryeAshore(s) ||
        f.runs.filter((r) => r.pony).length > 1 ||
        f.runs.filter((r) => r.slate).length > (f.slate ?? 0) ||
        [1, 2].some((i) => f.homes[i].store + winterDue(s, i) > villageCapacity(s, i)))
        throw Error("Invalid winter crew");
}
