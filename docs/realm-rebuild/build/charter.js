import { banks, bankAt, openBank, hasBridge, villagePlots, roadWork, } from "./crossings.js";
import { device, colors, overGate } from "./banners.js";
import { annexes } from "./annex.js";
import { charterReport, outpost, banners, charterCost, localPrice, northernBonus, breadExport, capacity, guild, guildLimit, newResident, forecastTown, complete, edge, labels, mill, trackAt, paved, } from "./sim.js";
function map(s, h, r, expansion) {
    const elements = [];
    const tile = (x, z, half, c) => elements.push(`<rect x="${x - half}" y="${z - half}" width="${2 * half}" height="${2 * half}" rx=".5" fill="${c}"/>`);
    const dot = (x, z, radius, c) => elements.push(`<circle cx="${x}" cy="${z}" r="${radius}" fill="${c}"/>`);
    for (let x = -18; x <= 18; x += 6)
        for (let z = -6; z <= 18; z += 6)
            tile(x, z, 2.84, r.lots.some((a) => a.x === x && a.z === z) && r.enclosed
                ? "#48604a"
                : "#233f3c");
    for (const b of banks)
        if (openBank(s, b)) {
            for (const p of villagePlots(s, b))
                tile(p.x, p.z, 2.84, r.lots.some((a) => a.x === p.x && a.z === p.z) && r.enclosed
                    ? "#48604a"
                    : "#233f3c");
            if (hasBridge(s, b))
                elements.push(`<path d="M${b.x} -10v-34" stroke="#cc9d60" stroke-width="1.2"/>`);
        }
    if (s.riverRoad?.work === roadWork)
        elements.push(`<path d="M2 -44h14" stroke="#cc9d60" stroke-width="1.2"/>`);
    for (const a of s.sites) {
        if (!edge(a)) {
            const colors = {
                mill: "#ffdb96",
                home: "#d98a69",
                farm: "#cbcf73",
                market: "#d6a4c1",
                wood: "#a08870",
                quarry: "#b4babb",
                hall: "#91c3df",
            };
            tile(a.x, a.z, 1.37, !complete(a) ? "#59685f" : colors[a.kind]);
            continue;
        }
        const color = !a.hp
            ? "#ff7054"
            : !complete(a)
                ? "#826957"
                : a.kind === "gate"
                    ? a.open
                        ? "#76f2df"
                        : "#ff976b"
                    : r.rim.includes(a)
                        ? "#eedebf"
                        : "#778f89";
        const dx = a.vertical ? 0 : 3, dz = a.vertical ? 3 : 0;
        elements.push(`<path d="M${a.x - dx} ${a.z - dz}l${dx * 2} ${dz * 2}" stroke="${color}" stroke-width=".54"/>`);
        if (a.kind === "gate" || !a.hp)
            dot(a.x, a.z, 0.88, color);
    }
    if (expansion) {
        const mint = "#8ef8dc", amber = "#ffce76";
        for (const lot of expansion.plans) {
            if (!edge(lot)) {
                tile(lot.x, lot.z, 2.74, "#615336");
                tile(lot.x, lot.z, lot.kind === "market" ? 1.7 : 1, lot.kind === "market" ? "#efbada" : "#e6c991");
                continue;
            }
            const dx = lot.vertical ? 0 : 3, dz = lot.vertical ? 3 : 0;
            elements.push(`<path d="M${lot.x - dx} ${lot.z - dz}l${2 * dx} ${2 * dz}" stroke="${amber}" stroke-width=".54"/>`);
            if (lot.kind === "gate")
                dot(lot.x, lot.z, 1, amber);
        }
        dot(expansion.shared.x, expansion.shared.z, 1, mint);
        for (const [route, c, off] of [
            [expansion.outerRoad, amber, 0.21],
            [expansion.linkRoad, mint, -0.21],
        ])
            for (const p of [mill, ...route.path])
                dot(p.x + off, p.z + off, 0.29, c);
    }
    else if (r.street)
        for (const p of [mill, ...r.street.path])
            dot(p.x, p.z, 0.34, trackAt(s, p.x, p.z) === paved ? "#affeee" : "#ffb753");
    elements.push(`<circle cx="${h.x}" cy="${h.z}" r="2" stroke-width=".4" fill="none" stroke="#ffdd87"/>`);
    if (h.charter !== undefined && !expansion)
        dot(h.x, h.z, 1.5, colors[device(h)]);
    return elements.join("");
}
export class CharterBook {
    get;
    pending;
    send;
    focus;
    expand;
    dialog = document.querySelector("#charterBook");
    markets = document.querySelector("#charterMarkets");
    previous = -1;
    signing = 0;
    drawing = "";
    current;
    paving = 0;
    revision = -1;
    constructor(get, pending, send, focus, expand) {
        this.get = get;
        this.pending = pending;
        this.send = send;
        this.focus = focus;
        this.expand = expand;
        this.button("extendWard").onclick = () => this.preview();
        this.button("wardBack").onclick = () => this.reset();
        this.markets.onchange = () => this.update(true);
        for (const type of ["pave", "charter"])
            this.button(type === "pave" ? "paveCharter" : "signCharter").onclick =
                () => {
                    const h = this.current, s = this.get();
                    if (!h || this.pending() || this.revision !== s.revision)
                        return this.update(true);
                    if (type === "charter")
                        this.signing = h.id;
                    this.send(type, h.id);
                    this.update(true);
                };
        this.button("charterVisit").onclick = () => this.visit(this.current);
    }
    setBanners(icons, send, show) {
        this.button("seeBanner").onclick = () => {
            if (!this.current || this.pending())
                return;
            const [flag] = overGate(this.get(), this.current);
            if (!flag)
                return;
            this.dialog.close();
            show(flag);
        };
        banners.forEach((name, i) => {
            const b = document.createElement("button");
            b.id = "banner" + name;
            b.type = "button";
            const img = document.createElement("img");
            img.alt = "";
            img.src = icons[i];
            b.append(img, name);
            b.onclick = () => {
                const h = this.current;
                if (!h ||
                    h.charter === undefined ||
                    this.pending() ||
                    device(h) === name)
                    return;
                send(h.id, name);
                this.update(true);
            };
            this.button("standards").append(b);
        });
    }
    button(id) {
        return document.getElementById(id);
    }
    visit(site) {
        if (site) {
            this.dialog.close();
            this.focus(site, this.current);
        }
    }
    reset() {
        this.button("wardChoice").hidden = true;
        this.button("existingWard").hidden = false;
        this.update(true);
        this.dialog.scrollTop = 0;
    }
    preview() {
        const h = this.current, s = this.get();
        if (!h)
            return;
        // A shared ward has several shops but only one boundary. Scan each
        // district once, with the selected market's own options first.
        const seen = new Set();
        const choices = [h, ...s.sites].flatMap((market) => {
            if (market.kind !== "market" || !complete(market) || seen.has(market.id))
                return [];
            const area = charterReport(s, market);
            for (const a of area.buildings)
                seen.add(a.id);
            return annexes(s, market).map((plan) => ({ market, plan }));
        });
        const forecast = forecastTown(s);
        const before = capacity(forecast);
        const revision = s.revision, next = s.next;
        const side = document.querySelector("#wardSide");
        const text = (id, value) => (this.button(id).textContent = value);
        this.button("existingWard").hidden = true;
        this.button("wardChoice").hidden = false;
        text("charterState", "Expand the settlement");
        side.replaceChildren(...choices.map(({ market, plan: a }, i) => new Option(a.name +
            (market.bakery === "ready" ? " of bakehouse #" : " of market #") +
            market.id +
            " · " +
            a.draft.lots.length +
            " plots", String(i))));
        const draw = () => {
            const option = choices[side.selectedIndex];
            const a = option?.plan;
            for (const el of [
                side,
                ...[
                    "wardMap",
                    "wardSupply",
                    "wardVia",
                    "wardOuter",
                    "wardCost",
                    "wardEdit",
                ].map((id) => this.button(id)),
            ])
                el.hidden = !a;
            if (!a) {
                text("wardSummary", "No connected district fits yet. Enclose a market and leave at least four empty plots in a square outside its wall, or plan buildings individually.");
                return;
            }
            this.button("wardMap").innerHTML = map(s, option.market, charterReport(s, option.market), a);
            const counts = new Map();
            for (const lot of a.draft.lots) {
                const label = labels[lot.kind];
                counts.set(label, (counts.get(label) ?? 0) + 1);
            }
            text("wardSummary", Array.from(counts, ([label, n]) => n === 1 ? label : n + " " + label.toLowerCase() + "s").join(" · "));
            text("wardSupply", `+${a.beds} beds · ` +
                (a.places
                    ? `Crew capacity ${before} → ${before + a.places}. `
                    : `Crew capacity stays at ${before}. `) +
                a.plans.length +
                " new sites" +
                (a.draft.link ? " and one gate conversion." : ".") +
                (a.places >= a.beds
                    ? ""
                    : !guild(forecast)
                        ? " Build a guildhall for a higher crew limit."
                        : guildLimit(forecast) < 20
                            ? " Move a resident to fill a bed. A connected outpost adds 2 crew places."
                            : " Move a resident into an empty cottage."));
            const via = (r) => " · " +
                r.path.length +
                " m · " +
                r.cost +
                (r.cost === 1 ? " crown" : " crowns");
            text("wardVia", (a.draft.link ? "Fit gate in wall" : "Use gate") +
                " #" +
                a.shared.id +
                via(a.linkRoad));
            text("wardOuter", "New outer gate" + via(a.outerRoad));
            this.button("wardEdit").onclick = () => {
                const now = this.get();
                if (this.pending() || now.revision !== revision || now.next !== next)
                    return this.preview();
                this.dialog.close();
                this.expand(a);
            };
        };
        side.onchange = draw;
        draw();
        this.dialog.scrollTop = 0;
    }
    open(site) {
        this.signing = 0;
        const s = this.get();
        this.markets.replaceChildren(...s.sites
            .filter((a) => a.kind === "market" && complete(a))
            .map((a) => new Option((a.bakery === "ready" ? "Bakehouse" : "Market") + " #" + a.id, String(a.id))));
        if (!this.markets.options.length)
            return;
        if (site)
            this.markets.value = String(site.id);
        this.reset();
        this.dialog.showModal();
        this.dialog.scrollTop = 0;
    }
    update(force = false) {
        const s = this.get();
        if (!force && (!this.dialog.open || this.previous === s.tick))
            return;
        if (!this.button("wardChoice").hidden)
            return;
        this.previous = s.tick;
        const h = s.sites.find((a) => a.id === Number(this.markets.value));
        if (!h || !complete(h)) {
            this.dialog.close();
            return;
        }
        if (this.signing && !this.pending()) {
            const completed = s.sites.find((a) => a.id === this.signing && a.charter !== undefined);
            this.signing = 0;
            if (completed)
                return this.visit(completed);
        }
        this.current = h;
        const r = charterReport(s, h), signed = h.charter !== undefined;
        const text = (id, t) => {
            const el = this.button(id);
            if (el.textContent !== t)
                el.textContent = t;
        };
        for (const option of this.markets.options) {
            const a = s.sites.find((a) => a.id === Number(option.value));
            if (!a || !complete(a)) {
                option.disabled = true;
                continue;
            }
            option.disabled = false;
            const district = bankAt(a);
            const name = (district ? district.name + " · " : "") +
                (a.bakery === "ready" ? "Bakehouse" : "Market") +
                " #" +
                a.id +
                " · " +
                (a.charter === undefined
                    ? "Standard price"
                    : a.exporting
                        ? "Bonus paused"
                        : (a === h ? r : charterReport(s, a)).active
                            ? "+1 local"
                            : "Suspended") +
                (a.exporting ? " · Export" : "");
            if (option.text !== name)
                option.text = name;
        }
        const row = (id, pass, label, site) => {
            const el = this.button(id);
            text(id, (pass ? "✓ " : "○ ") + label + (site ? "  ›" : ""));
            el.classList.toggle("met", pass);
            el.disabled = !site;
            el.onclick = () => this.visit(site);
        };
        const gap = r.gap;
        const vacancy = !r.home && r.homes.find((a) => newResident(s, a));
        const move = vacancy && newResident(s, vacancy);
        row("charterWall", r.sealed, !r.enclosed
            ? "Enclose this market"
            : gap
                ? !gap.hp
                    ? "Repair the breach"
                    : "Finish the perimeter"
                : r.rim.length + " intact sections", gap ?? r.rim[0]);
        row("charterGate", !!r.gate, r.gate
            ? "Gate #" + r.gate.id + " open"
            : r.gates.length
                ? "Open a gate"
                : "Add a gate", r.gate ?? r.gates[0] ?? r.rim.find((a) => a.kind === "wall"));
        row("charterHome", !!r.home, r.home
            ? r.people.length +
                (r.enclosed ? " district" : " local") +
                (r.people.length === 1 ? " resident" : " residents")
            : r.homes.length
                ? move
                    ? "Settle a resident"
                    : r.people.length
                        ? "Reconnect residents"
                        : "Settle a resident"
                : "Build a cottage", r.home ?? (vacancy || r.homes[0]));
        row("charterFarm", !!r.croft, r.croft
            ? "Croft #" + r.croft.id + " · " + r.croft.output + " grain"
            : r.farms.length
                ? r.farms.some((a) => a.output)
                    ? "Reconnect a croft"
                    : "Deliver first harvest"
                : "Build a croft", r.croft ?? r.farms[0]);
        row("charterRoad", r.street?.cost === 0, !r.street
            ? "Reconnect the mill"
            : r.street.cost
                ? "Pave the mill route"
                : "Mill road paved");
        const bounds = banks.some((b) => openBank(s, b))
            ? s.clearings?.length
                ? "-27 -71 57 94"
                : "-27 -59 57 82"
            : s.sites.some(outpost)
                ? "-27 -15 50 38"
                : "-22 -10 44 32";
        for (const id of ["charterMap", "wardMap"]) {
            const diagram = this.button(id);
            if (diagram.getAttribute("viewBox") !== bounds)
                diagram.setAttribute("viewBox", bounds);
        }
        const drawing = map(s, h, r);
        if (drawing !== this.drawing) {
            this.drawing = drawing;
            this.button("charterMap").innerHTML = drawing;
        }
        const carrier = s.workers.find((w) => w.job === h.id);
        const staff = s.workers.find((w) => w.post === h.id);
        text("charterCrew", carrier
            ? carrier.name + " · " + carrier.phase
            : staff
                ? staff.name + " · first choice"
                : "Next available worker");
        const base = localPrice(s, h);
        const region = northernBonus(s, h) ? "Eastmere +3 included · " : "";
        const overseas = h.bakery === "ready" ? breadExport : 7;
        const bonus = signed && r.active && !h.exporting;
        const missing = !r.enclosed
            ? "Build walls around the market, a cottage and a croft. Include a gate."
            : !r.sealed
                ? "Finish the wall and mend any breaches."
                : !r.gate
                    ? "Open a gate with a path to the mill."
                    : move
                        ? `Choose Settle a resident, then Move ${move.name} here.`
                        : !r.home
                            ? "Connect an occupied cottage inside these walls."
                            : !r.croft
                                ? "Bring in a harvest from a croft inside these walls."
                                : !r.street
                                    ? "Restore the route to the mill."
                                    : r.street.cost
                                        ? "Pave the marked route to the mill."
                                        : "";
        text("charterState", signed
            ? bonus
                ? "Local bonus active"
                : "Local bonus paused"
            : "Local sales bonus");
        text("charterPay", signed
            ? `${region}Charter earned ${h.charter} of ${h.output} crowns here.`
            : `${region}Local sales · ${base} → ${base + 1} crowns. Fee recovered after ${charterCost} sales.`);
        text("charterNext", h.exporting
            ? `Exports pay ${overseas} on return with no bonus. Choose Visit → Trade locally to earn it.`
            : missing ||
                (!signed && s.coins < charterCost
                    ? `Earn ${charterCost - s.coins} more crowns to sign.`
                    : signed
                        ? `Earning ${base + 1} per sale while all five conditions hold.`
                        : "Optional. The bonus pauses if a requirement lapses."));
        text("charterFunds", `Treasury · ${s.coins}`);
        this.paving = r.street?.cost ?? 0;
        this.revision = s.revision;
        const flags = signed ? overGate(s, h) : [];
        this.button("seeBanner").hidden = !flags.length;
        this.button("seeBanner").disabled = this.pending();
        this.button("standards").hidden = !flags.length;
        if (signed) {
            for (const name of banners) {
                const b = this.button("banner" + name);
                b.setAttribute("aria-pressed", String(device(h) === name));
                b.disabled = this.pending();
            }
        }
        const button = this.button("signCharter");
        const pave = this.button("paveCharter");
        text("charterFee", signed
            ? flags.length
                ? device(h) + (bonus ? " · Flying" : " · Furled")
                : r.gates.length
                    ? "Shared banner"
                    : "Banner needs a gate"
            : `One-time fee · ${charterCost}`);
        this.button("extendWard").hidden = false;
        button.hidden = signed;
        button.disabled =
            this.pending() ||
                signed ||
                !!h.exporting ||
                !r.active ||
                s.coins < charterCost;
        text("signCharter", "Sign · " + charterCost);
        pave.hidden = !this.paving;
        pave.disabled = this.pending() || s.coins < this.paving;
        text("paveCharter", "Pave · " + this.paving);
    }
}
