import { passDoor, passName, passSide, refugeReason, refugePrice, passReserve, fed, } from "./refuge.js";
import { approach, route } from "./sim.js";
import { age, firstSnow, lanternTarget, villageDoor, fairMeals, walkTicks, winterPack, winterNeeds, villageNames, villageCapacity, } from "./frost.js";
const sides = [1, 2];
function journey(s, from) {
    const f = s.frost, home = villageDoor(s, from);
    if (!home)
        return;
    // Quote in snow with the same road weights and door used by the runner.
    const town = {
        ...s,
        frost: {
            ...f,
            start: s.tick - Math.max(age(s), firstSnow),
            summer: undefined,
        },
    };
    const start = passDoor(passSide(f.year));
    const path = route(town, start, approach(home));
    if (!path)
        return;
    const p = path.at(-1) ?? start;
    const back = route(town, p, [start]);
    if (!back)
        return;
    const ticks = walkTicks(town, { path, x: start.x * 5, z: start.z * 5, id: 1 }, true) + 1;
    return (ticks +
        1 +
        walkTicks(town, { path: back, x: p.x * 5, z: p.z * 5, id: 1 }, true, ticks));
}
function history(f) {
    return ('<div class="passHistory">' +
        sides
            .map((i) => {
            const record = f.beacons?.find((a) => passSide(a.year) === i);
            return ('<span class="' +
                (record ? "lit" : "") +
                '">' +
                (record ? "✦ " : "◇ ") +
                passName(i) +
                (record
                    ? " · Year " + record.year + " · " + record.served + "/" + fairMeals
                    : "") +
                "</span>");
        })
            .join("") +
        "</div>");
}
export function passResult(f) {
    if (f.lanterns !== 7)
        return "";
    const r = f.refuge;
    const year = f.year + Number(f.outcome === "spring");
    const title = r
        ? passName(passSide(f.year)) +
            " · " +
            fed(r) +
            "/" +
            fairMeals +
            " parties fed"
        : "Beyond the Three Fires";
    const result = !r
        ? ""
        : f.outcome !== "spring"
            ? "The beacon needs a surviving valley. "
            : fed(r) >= lanternTarget
                ? "The beacon burns above the road. "
                : "The beacon needed " + lanternTarget + " meals. ";
    const two = f.beacons?.length === 2 && f.outcome === "spring";
    const total = f.beacons?.reduce((n, b) => n + b.served, 0) ?? 0;
    const onward = two
        ? "Both beacons will burn every winter. " +
            (total === fairMeals * 2
                ? "All " + total + " parties sheltered across your best winters."
                : "Best winters · " +
                    total +
                    " of " +
                    fairMeals * 2 +
                    " parties sheltered.") +
            " You can keep building or host another camp."
        : result +
            "Year " +
            year +
            " · " +
            passName(passSide(year)) +
            ". Use Camp to shelter travellers for " +
            refugePrice +
            " crowns before snow.";
    return ('<section class="passRecap"><b>' +
        title +
        "</b>" +
        history(f) +
        "<p>" +
        onward +
        "</p></section>");
}
// Warn before the buffer drains. A loaded runner has to finish the
// actual trip, even if the next supply order has already been paused.
export function passWarning(s) {
    const f = s.frost, r = f.refuge;
    if (!r || r.meals.length + r.cache >= fairMeals)
        return;
    const w = r.worker ? s.workers[r.worker - 1] : undefined;
    if (w?.blocked && w.cargo)
        return ["Camp runner blocked", "Reopen the gate to finish the delivery"];
    if (!r.from)
        return;
    const target = passReserve(s, r.from), capacity = villageCapacity(s, r.from);
    const peer = r.from === 1 ? 2 : 1;
    const spare = f.homes[peer].store >= passReserve(s, peer) && !!villageDoor(s, peer);
    const swap = spare
        ? "Camp · " + villageNames[peer] + " can spare 3"
        : "Camp · Switch source or release hold";
    if (target > capacity)
        return [
            villageNames[r.from] +
                " · Need " +
                target +
                " but storage holds " +
                capacity,
            swap,
        ];
    if (!villageDoor(s, r.from))
        return [
            "Camp supply cut off",
            spare ? swap : "Open the village gate or switch source",
        ];
    if (!w?.cargo &&
        !r.cache &&
        age(s) >= firstSnow &&
        f.homes[r.from].store < target &&
        spare)
        return ["Camp out of packs", swap];
}
export function passStatus(s) {
    const f = s.frost, r = f.refuge;
    const w = r.worker ? s.workers[r.worker - 1] : undefined;
    if (w?.blocked && w.cargo)
        return "Runner blocked · Reopen the gate to finish";
    if (!r.from)
        return w?.cargo ? "Finishing this trip" : "Deliveries paused";
    if (r.meals.length + r.cache >= fairMeals)
        return "Enough for every remaining party";
    const alert = passWarning(s);
    if (alert)
        return ((r.cache
            ? r.cache + (r.cache === 1 ? " pack" : " packs") + " left · "
            : "") + alert[1]);
    if (r.cache === 2)
        return "Both packs ready · Crew released";
    if (!villageDoor(s, r.from))
        return "Village cut off · Check gates";
    if (!w?.cargo && passReserve(s, r.from) > villageCapacity(s, r.from))
        return "Runner released · Switch supplier or release hold";
    if (!w)
        return "Waiting for a free worker";
    if (w.blocked)
        return "Route blocked · Check gates";
    if (w.cargo)
        return "Carrying 3 grain to the pass";
    if (f.homes[r.from].store < passReserve(s, r.from))
        return (villageNames[r.from] +
            " needs " +
            (passReserve(s, r.from) - f.homes[r.from].store) +
            " more grain");
    return "Collecting at " + villageNames[r.from];
}
export function passPanel(s, button, send, visit, follow, release) {
    const f = s.frost, r = f.refuge, side = passSide(f.year);
    const available = age(s) < firstSnow;
    const worker = r?.worker ? s.workers[r.worker - 1] : undefined;
    const season = passName(side);
    const store = (i) => f.homes[i].store;
    const tip = r
        ? "A party arrives every 20s from first snow. Each trip takes 3 grain above the meal reserve. Switch villages at any time."
        : available
            ? "Spend " +
                refugePrice +
                " crowns for one winter. A worker carries 3 spare grain per party from a river village. The first party arrives at first snow."
            : "The snow has closed the pass. Fund it before first snow next year.";
    const lamps = Array.from({ length: fairMeals }, (_, i) => '<i class="' +
        (r?.meals[i] === true
            ? "paid"
            : r?.meals[i] === false
                ? "lost"
                : r && i - r.meals.length < r.cache
                    ? "ready"
                    : "due") +
        '"></i>').join("");
    const card = '<div class="fairRun passRun"><b>' +
        season +
        " · " +
        (r ? "Refuge" : "Winter refuge") +
        "</b><span>" +
        (r
            ? fed(r) + "/" + fairMeals + " fed · " + r.cache + "/2 packs"
            : "Optional") +
        "</span>" +
        (r ? '<div aria-hidden="true">' + lamps + "</div>" : "<br>") +
        (r && r.meals.length - fed(r) > fairMeals - lanternTarget
            ? "Beacon out of reach this year. Pause runs to save food or keep feeding travellers."
            : r && fed(r) >= lanternTarget
                ? "Enough parties fed. Keep every hearth burning until spring."
                : "Feed " +
                    lanternTarget +
                    " of " +
                    fairMeals +
                    " parties and survive to light the beacon.") +
        "</div>";
    const meals = winterNeeds(s);
    const from = side === 1 ? [1, 2] : [2, 1];
    const choose = available || r
        ? from
            .map((i) => {
            const n = journey(s, i), why = refugeReason(s, i), active = r?.from === i;
            const trip = n === undefined
                ? "No route"
                : (n / 20).toFixed(1) + "s round trip in snow";
            const target = passReserve(s, i);
            const impossible = target > villageCapacity(s, i);
            const ready = store(i) >= target;
            const extra = target - winterPack - meals[i];
            const requirement = target +
                " required · " +
                meals[i] +
                " for supper" +
                (extra > 0 ? " + " + extra + " held" : "") +
                " + " +
                winterPack +
                " for camp";
            const stock = impossible
                ? "Only " +
                    villageCapacity(s, i) +
                    " spaces · " +
                    (extra > 0
                        ? "Release hold or switch"
                        : "Choose another village")
                : store(i) +
                    " stored · " +
                    (ready
                        ? "Can spare 3"
                        : "Need " + (target - store(i)) + " more");
            const label = active
                ? "Supplying"
                : r
                    ? "Supply here"
                    : "Fund · " + refugePrice;
            return ('<div class="snowRow' +
                (why || impossible || (n && n > 400)
                    ? " scarce"
                    : ready
                        ? " passFull"
                        : "") +
                '"><div><b>' +
                villageNames[i] +
                "</b><span>" +
                stock +
                "</span><span>" +
                requirement +
                "</span><span>" +
                trip +
                (why ? " · " + why : "") +
                "</span></div>" +
                button("passFrom" + i, label, () => send(i), !!why || active || impossible, active) +
                "</div>" +
                (extra > 0
                    ? '<div class="passDuty"><span>Hold 2 meals · Release to keep just ' +
                        meals[i] +
                        " for the next meal in " +
                        villageNames[i] +
                        ".</span>" +
                        button("passRelease", "Release hold", release) +
                        "</div>"
                    : ""));
        })
            .join("")
        : "";
    const active = r
        ? '<div class="passDuty"><span>' +
            (worker ? worker.name.split(" ")[0] + " · " : "") +
            passStatus(s) +
            "</span>" +
            (worker ? button("passFollow", "Follow", () => follow(worker.id)) : "") +
            (r.from ? button("passHold", "Pause runs", () => send(0)) : "") +
            "</div>"
        : "";
    return (card +
        '<p class="tip">' +
        tip +
        "</p>" +
        choose +
        active +
        '<div class="passDuty"><span>' +
        (r
            ? "A full cache frees the runner. Pausing lets a loaded trip finish."
            : available
                ? "Choose one village. Change supplier for free."
                : "After thaw the refuge moves to the other pass.") +
        "</span>" +
        button("passVisit", "Visit pass", visit) +
        "</div>" +
        history(f));
}
