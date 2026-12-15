import { complete, gateCrew, previewGate, } from "./sim.js";
import { siteMap } from "./saves.js";
function stateOf(h) {
    if (!complete(h))
        return h.repair ? "Repairing" : "Building";
    if (!h.hp)
        return "Breached";
    if (h.closing)
        return "Waiting";
    return h.open ? "Open" : "Closed";
}
function address(h) {
    const row = String.fromCharCode(65 + Math.floor((h.z + 9) / 6));
    const col = Math.floor((h.x + 21) / 6) + 1;
    return (row +
        col +
        " · " +
        (h.kind === "wall" && !h.fittingGate
            ? "Wall"
            : h.belfry
                ? "Bell gate"
                : "Gate") +
        " #" +
        h.id);
}
function passages(s) {
    return s.sites
        .filter((h) => h.kind === "gate" || h.fittingGate || (h.kind === "wall" && !h.hp))
        .sort((a, b) => a.z - b.z || a.x - b.x);
}
function write(el, label) {
    if (el.textContent !== label)
        el.textContent = label;
}
export function gateMap(root, s, focus, inspect, order) {
    const box = document.createElement("section");
    box.id = "passages";
    box.innerHTML = `<div class="atlas" aria-label="Town entrances"></div>
 <div class="gateDetail">
 <select aria-label="Choose a gate or breach"></select>
 <strong></strong><div class="effect"></div>
 <div class="gateActions"><button>Inspect</button><button></button></div></div>`;
    root.replaceChildren(box);
    const atlas = box.querySelector(".atlas"), list = box.querySelector("select"), status = box.querySelector("strong"), effect = box.querySelector(".effect");
    const [view, action] = box.querySelectorAll("button");
    let current = focus, key = "", armed = "", pending = false;
    let preview;
    let dots = [];
    let map;
    function select(id) {
        current = id;
        armed = "";
        update(pending);
    }
    list.onchange = () => select(Number(list.value));
    const find = () => passages(s).find((h) => h.id === current);
    view.onclick = () => {
        const h = find();
        if (h)
            inspect(h);
    };
    const confirmation = (h) => {
        if (!preview || !h.open || h.closing)
            return "";
        const workers = preview.workers();
        return workers.length || preview.bridge || preview.sites.length
            ? [key, ...workers.map((w) => w.id)].join("/")
            : "";
    };
    action.onclick = () => {
        const h = find();
        if (!h || pending || !preview || !complete(h) || !h.hp)
            return;
        const risk = confirmation(h);
        if (risk && armed !== risk) {
            armed = risk;
            update(false);
            return;
        }
        armed = "";
        order(h.id, h.closing ? "keepOpen" : h.open ? "closeWhenClear" : "toggle");
    };
    function update(busy) {
        pending = busy;
        const all = passages(s);
        const selected = all.find((h) => h.id === current) ?? all[0];
        current = selected?.id ?? 0;
        const signature = [
            s.revision,
            s.next,
            current,
            ...all.map((h) => h.id + stateOf(h)),
        ].join("/");
        if (key !== signature) {
            key = signature;
            armed = "";
            // A second closure must account for doors already waiting on traffic.
            const town = all.some((h) => h !== selected && h.closing)
                ? {
                    ...s,
                    sites: s.sites.map((h) => h !== selected && h.closing ? { ...h, open: false } : h),
                }
                : s;
            preview = selected ? previewGate(town, selected) : undefined;
            const plan = siteMap(s, new Set(all.map((h) => h.id)), preview?.detour ?? undefined);
            plan.setAttribute("viewBox", "-25 -13 50 38");
            map = plan;
            const focused = document.activeElement?.dataset?.site;
            atlas.replaceChildren(plan);
            dots = [];
            list.replaceChildren(...all.map((h) => new Option(address(h) + " · " + stateOf(h), String(h.id))));
            list.value = String(current);
            all.forEach((h) => {
                const pin = document.createElement("button");
                pin.className = "gateMark";
                pin.dataset.site = String(h.id);
                pin.dataset.state = stateOf(h);
                pin.setAttribute("aria-label", address(h) + " · " + stateOf(h));
                pin.setAttribute("aria-pressed", String(h === selected));
                pin.textContent = !complete(h)
                    ? "…"
                    : !h.hp
                        ? "×"
                        : h.closing
                            ? "◷"
                            : h.open
                                ? "◇"
                                : "▰";
                pin.style.left = (h.x + 25) * 2 + "%";
                pin.style.top = ((h.z + 13) * 100) / 38 + "%";
                pin.onclick = () => select(h.id);
                atlas.append(pin);
                if (focused === pin.dataset.site)
                    pin.focus({ preventScroll: true });
            });
        }
        // Tick the crew dots independently of the cached route forecast.
        for (const [i, w] of s.workers.entries()) {
            let dot = dots[i];
            if (!dot) {
                dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
                dot.setAttribute("r", ".42");
                dot.setAttribute("stroke", "#102023");
                dot.setAttribute("stroke-width", ".18");
                dot.setAttribute("fill", "#fffbe1");
                map.append(dot);
                dots.push(dot);
            }
            dot.setAttribute("cx", String(w.x / 5));
            dot.setAttribute("cy", String(w.z / 5));
        }
        list.hidden = view.hidden = !selected;
        action.hidden = !preview;
        if (!preview)
            effect.classList.remove("warning");
        if (!selected) {
            write(status, "No gates or breaches");
            write(effect, "Place a Gate on a plot edge or fit one into a finished wall.");
            return;
        }
        const h = selected;
        const through = gateCrew(s, h);
        const queued = all.some((g) => g !== h && g.closing);
        const crew = through.length === 1 ? through[0].name : through.length + " workers";
        write(status, stateOf(h) +
            (through.length
                ? " · " + crew + (h.closing ? " clearing" : " here")
                : ""));
        if (!preview) {
            write(effect, !complete(h)
                ? "Inspect this project to check progress."
                : "Open passage · inspect to order repairs.");
            return;
        }
        const people = preview.workers(), n = preview.sites.length;
        const lost = [
            people.length === 1
                ? people[0].name
                : people.length
                    ? people.length + " workers"
                    : "",
            n ? n + (n === 1 ? " site" : " sites") : "",
            preview.bridge ? "Bridge" : "",
        ].filter(Boolean);
        const risk = confirmation(h);
        if (armed !== risk)
            armed = "";
        write(effect, (queued ? "After queued closures · " : "") +
            (lost.length
                ? (h.open ? "Cuts off " : "Reconnects ") + lost.join(" · ")
                : preview.detour
                    ? preview.detour.length - 1 + " m around when closed"
                    : "No bypass when closed"));
        effect.classList.toggle("warning", !!risk || (!!h.closing && !!lost.length));
        action.disabled = busy;
        action.classList.toggle("risk", !!risk);
        write(action, h.closing
            ? "Keep open"
            : !h.open
                ? "Open"
                : armed
                    ? "Confirm close"
                    : through.length
                        ? "Close when clear"
                        : "Close");
    }
    return update;
}
