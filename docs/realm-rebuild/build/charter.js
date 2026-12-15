import { charterReport, charterCost, complete, edge, mill, trackAt, paved, } from "./sim.js";
function map(s, h, r) {
    const elements = [];
    const tile = (x, z, half, c) => elements.push(`<rect x="${x - half}" y="${z - half}" width="${2 * half}" height="${2 * half}" rx=".5" fill="${c}"/>`);
    const dot = (x, z, radius, c) => elements.push(`<circle cx="${x}" cy="${z}" r="${radius}" fill="${c}"/>`);
    for (let x = -18; x <= 18; x += 6)
        for (let z = -6; z <= 18; z += 6)
            tile(x, z, 2.84, r.lots.some((a) => a.x === x && a.z === z) && r.enclosed
                ? "#48604a"
                : "#233f3c");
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
    if (r.street)
        for (const p of [mill, ...r.street.path])
            dot(p.x, p.z, 0.34, trackAt(s, p.x, p.z) === paved ? "#affeee" : "#ffb753");
    elements.push(`<circle cx="${h.x}" cy="${h.z}" r="2" stroke-width=".4" fill="none" stroke="#ffdd87"/>`);
    return elements.join("");
}
export class CharterBook {
    get;
    pending;
    send;
    focus;
    dialog = document.querySelector("#charterBook");
    markets = document.querySelector("#charterMarkets");
    previous = -1;
    signing = 0;
    drawing = "";
    current;
    paving = 0;
    revision = -1;
    constructor(get, pending, send, focus) {
        this.get = get;
        this.pending = pending;
        this.send = send;
        this.focus = focus;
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
    button(id) {
        return document.getElementById(id);
    }
    visit(site) {
        if (site) {
            this.dialog.close();
            this.focus(site, this.current);
        }
    }
    open(site) {
        this.signing = 0;
        const s = this.get();
        this.markets.replaceChildren(...s.sites
            .filter((a) => a.kind === "market" && complete(a))
            .map((a) => new Option((a.bakery === "ready" ? "Bakehouse" : "Market") +
            " #" +
            a.id +
            " · " +
            a.output +
            " earned", String(a.id))));
        if (!this.markets.options.length)
            return;
        if (site)
            this.markets.value = String(site.id);
        this.update(true);
        this.dialog.showModal();
        this.dialog.scrollTop = 0;
    }
    update(force = false) {
        const s = this.get();
        if (!force && (!this.dialog.open || this.previous === s.tick))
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
            const name = (a.bakery === "ready" ? "Bakehouse" : "Market") +
                " #" +
                a.id +
                " · " +
                a.output +
                " earned";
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
            ? r.people.length + " district residents"
            : r.homes.length
                ? r.people.length
                    ? "Reconnect residents"
                    : "Settle a resident"
                : "Build a cottage", r.home ?? r.homes[0]);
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
        text("charterState", signed
            ? (r.active ? "Chartered" : "Suspended") +
                " · +" +
                h.charter +
                " earned"
            : "Market charter");
        text("charterPay", h.exporting
            ? "Switch to local trade for the bonus."
            : "Earn 1 extra crown per local sale while all five conditions hold.");
        text("charterFunds", s.coins + " crowns");
        this.paving = r.street?.cost ?? 0;
        this.revision = s.revision;
        const button = this.button("signCharter");
        const pave = this.button("paveCharter");
        text("charterFee", signed ? "Charter fee paid" : "Fee · " + charterCost + " crowns");
        button.hidden = signed;
        button.disabled =
            this.pending() || signed || !r.active || s.coins < charterCost;
        text("signCharter", "Sign");
        pave.hidden = !this.paving;
        pave.disabled = this.pending() || s.coins < this.paving;
        text("paveCharter", "Pave · " + this.paving);
    }
}
