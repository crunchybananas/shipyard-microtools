import { bill, nextMeal, mealNames, serving, shotDelay, afford, marketIssue, } from "./provisions.js";
const el = (id) => document.getElementById(id);
const box = document.querySelector("#mess");
const write = (id, text) => {
    const target = el(id);
    if (target.textContent !== text)
        target.textContent = text;
};
function cadence(portion) {
    return (shotDelay(portion) / 20).toFixed(1) + "s per shot";
}
export class WatchKitchen {
    send;
    s;
    constructor(send) {
        this.send = send;
        el("kitchen").onclick = () => this.open();
        el("messClose").onclick = () => box.close();
        for (const portion of serving)
            el("ration" + portion).onclick = () => {
                box.close();
                this.send({ type: "rations", portion });
            };
        el("buyGrain").onclick = () => {
            box.close();
            this.send({ type: "buyGrain" });
        };
    }
    draw(s, review) {
        this.s = s;
        const d = s.siege, k = d?.kitchen;
        const button = el("kitchen");
        button.hidden =
            !d ||
                !k ||
                !!d.result ||
                review ||
                (!d.guards.length && !s.sites.some((h) => h.kind === "market"));
        if (!d || !k || button.hidden)
            return;
        const at = nextMeal(s.tick), due = bill(d);
        const low = !!at && due > s.grain;
        button.toggleAttribute("data-low", low);
        write("kitchenName", low
            ? "Short " + (due - s.grain) + " grain"
            : d.guards.length
                ? at && k.plan !== k.served
                    ? mealNames[k.served] + " → " + mealNames[k.plan]
                    : mealNames[k.served] + " rations"
                : "Kitchen");
        write("kitchenTime", at && due
            ? due + " grain · " + Math.ceil((at - s.tick) / 20) + "s"
            : at
                ? "Watch meals"
                : "Last meal");
    }
    open() {
        const s = this.s, d = s.siege, k = d.kitchen;
        const at = nextMeal(s.tick);
        const n = d.guards.length;
        const predicted = afford(s.grain, n, k.plan);
        const due = bill(d);
        write("watchServed", n
            ? n +
                (n === 1 ? " guard · " : " guards · ") +
                mealNames[k.served] +
                " rations now · " +
                cadence(k.served)
            : "No guards posted. Choose meals for the next watch.");
        const incoming = s.workers.reduce((total, w) => total + (w.phase === "Hauling grain" && !w.blocked ? w.cargo : 0), 0);
        write("mealStore", s.grain +
            " grain" +
            (incoming ? " · " + incoming + " en route" : "") +
            " · " +
            s.coins +
            " crowns");
        write("mealDue", at
            ? "Serve in " + Math.ceil((at - s.tick) / 20) + "s"
            : "Last meal served");
        el("servings").hidden = !at;
        for (const portion of serving) {
            const button = el("ration" + portion);
            button.setAttribute("aria-pressed", String(k.plan === portion));
            button.querySelector("span").textContent =
                portion * (n || 1) + (n ? " grain" : " per guard");
            button.querySelector("em").textContent = cadence(portion);
            button.title = cadence(portion) + " at wooden posts";
        }
        const short = !!at && s.grain < due;
        el("mealForecast").toggleAttribute("data-low", short);
        write("mealForecast", !at
            ? "Guards keep their current pace until dusk."
            : short
                ? "Short " +
                    (due - s.grain) +
                    " grain. At this rate the watch gets " +
                    (predicted
                        ? mealNames[predicted].toLowerCase() + " rations"
                        : "no meal") +
                    " · " +
                    cadence(predicted) +
                    "."
                : n
                    ? mealNames[k.plan] +
                        " meals leave " +
                        (s.grain - due) +
                        " grain at current stock · " +
                        cadence(k.plan) +
                        "."
                    : "A guard takes one worker. Select the mill or a wall to post one.");
        write("provisionTip", at
            ? "Only delivered grain counts. Meals repeat every 40 seconds. If supplies run low, everyone gets a smaller serving. Markets hold back meal grain for the final 15 seconds. Stone posts fire faster."
            : "The pass closes at 17:45. Keep 6 grain to mend a damaged mill between raids.");
        const problem = marketIssue(s, d);
        el("buyGrain").disabled = !!problem;
        write("buyHelp", problem ? "9 crowns · " + problem : "9 crowns · Restocks at each raid");
        box.showModal();
    }
}
