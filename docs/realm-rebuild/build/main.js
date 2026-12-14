import { cam, canvas, pick, render } from "./engine.js";
import { landscape, land, moving, animate } from "./art.js";
import { initial, hz, LocalTransport, reason, restore, wall } from "./sim.js";
const $ = (id) => document.getElementById(id);
let s = initial(), bus = new LocalTransport(), mode, lot = { x: 0, z: 0 };
const key = "oakmoot.v1", origin = { ...cam };
function reset() {
    target = undefined;
    Object.assign(cam, origin);
    if (innerWidth < innerHeight) {
        cam.pitch = 0.82;
        cam.dist = 28;
    }
}
let target;
reset();
function focus(x, z, pitch = 0.88, dist = 13) {
    target = { x, z, yaw: 0.32, pitch, dist };
}
let message = "", until = 0;
function note(m) {
    message = m;
    until = performance.now() + 2300;
}
$("reset").onclick = reset;
$("vista").onclick = () => {
    mode = undefined;
    target = { x: -16, z: -29, dist: 32, pitch: 0.34, yaw: 0.46 };
    note("The old toll bridge");
};
for (const kind of ["wall", "home"])
    $(kind).onclick = () => {
        mode = kind;
        lot = { x: 0, z: 0 };
        until = 0;
        reset();
        for (let z of [0, 4, -4, 8, -8])
            for (let x of [0, 4, -4, 8, -8, 12, -12]) {
                if (!reason(s, x, z, kind)) {
                    lot = { x, z };
                    return;
                }
            }
    };
$("cancel").onclick = () => (mode = undefined);
$("place").onclick = () => {
    if (!mode || reason(s, lot.x, lot.z, mode))
        return;
    if (innerWidth < innerHeight || Math.abs(lot.x) > 8 || lot.z >= 4)
        focus(lot.x, lot.z, 0.78, 19);
    bus.send({ type: mode, ...lot, tick: s.tick });
    mode = undefined;
};
for (const type of ["weather", "cross", "repair"])
    $(type).onclick = () => {
        if (bus.pending)
            return;
        const w = wall(s);
        if (type === "repair")
            reset();
        else
            focus(w.x, w.z, type === "cross" ? 1.12 : 0.56, type === "cross" ? 12 : 10);
        bus.send({ type, tick: s.tick });
        until = 0;
    };
$("save").onclick = () => {
    try {
        localStorage.setItem(key, JSON.stringify(s));
        note("Vale saved on this device");
    }
    catch {
        note("Storage unavailable");
    }
};
$("load").onclick = () => {
    try {
        const raw = localStorage.getItem(key);
        if (!raw)
            return note("No save yet");
        s = restore(raw);
        bus = new LocalTransport();
        mode = undefined;
        reset();
        const w = wall(s);
        if (w && !s.job)
            focus(w.x, w.z, 0.62, 11);
        note("Vale restored");
    }
    catch {
        note("Cannot open this save");
    }
};
let audio;
$("sound").onclick = async () => {
    if (!audio) {
        audio = new AudioContext();
        const buf = audio.createBuffer(1, audio.sampleRate * 5, audio.sampleRate), a = buf.getChannelData(0);
        for (let i = 1; i < a.length; i++)
            a[i] = a[i - 1] * 0.976 + (Math.random() - 0.5) * 0.022;
        const wind = audio.createBufferSource();
        wind.buffer = buf;
        wind.loop = true;
        wind.connect(audio.destination);
        wind.start();
        for (const [i, hz] of [
            146.83, 220, 293.66, 369.99, 440, 659.25,
        ].entries()) {
            const osc = audio.createOscillator(), gain = audio.createGain(), pulse = audio.createOscillator(), depth = audio.createGain();
            osc.frequency.value = hz;
            gain.gain.value = 0.012;
            depth.gain.value = 0.011;
            pulse.frequency.value = 0.047 + i * 0.021;
            pulse.connect(depth).connect(gain.gain);
            osc.connect(gain).connect(audio.destination);
            pulse.start();
            osc.start();
        }
        await audio.resume();
    }
    else if (audio.state === "running")
        await audio.suspend();
    else
        await audio.resume();
    $("sound").textContent = audio.state === "running" ? "Sound on" : "Sound off";
};
function zoom(k) {
    target = undefined;
    cam.dist = Math.min(59, Math.max(7, cam.dist * k));
}
canvas.onwheel = (e) => {
    e.preventDefault();
    zoom(Math.exp(e.deltaY * 0.001));
};
canvas.oncontextmenu = (e) => e.preventDefault();
const points = new Map();
let drag = false;
canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    points.set(e.pointerId, e);
    drag = points.size > 1;
};
canvas.onpointermove = (e) => {
    const p = points.get(e.pointerId);
    if (!p)
        return;
    const dx = e.clientX - p.clientX, dy = e.clientY - p.clientY;
    if (!drag && Math.hypot(dx, dy) < 4)
        return;
    target = undefined;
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
        cam.pitch += dy * 0.005;
    }
    else {
        const k = cam.dist / (2.1 * innerHeight), c = Math.cos(cam.yaw), a = Math.sin(cam.yaw);
        cam.x -= k * (dx * c + (dy * a) / Math.sin(cam.pitch));
        cam.z -= k * ((dy * c) / Math.sin(cam.pitch) - dx * a);
    }
    cam.pitch = Math.max(0.16, Math.min(1.44, cam.pitch));
    cam.x = Math.max(-34, Math.min(34, cam.x));
    cam.z = Math.max(-34, Math.min(34, cam.z));
    points.set(e.pointerId, e);
};
canvas.onpointerup = (e) => {
    if (!drag && mode)
        lot = pick(e.clientX, e.clientY);
    points.delete(e.pointerId);
};
canvas.onpointercancel = (e) => points.delete(e.pointerId);
window.onkeydown = (e) => {
    if (e.key === "Escape")
        mode = undefined;
};
function ui(now) {
    const w = wall(s), busy = s.phase !== "Idle" || !!bus.pending, why = reason(s, lot.x, lot.z, mode);
    for (const id of [
        "wall",
        "home",
        "weather",
        "cross",
        "repair",
        "place",
        "cancel",
    ]) {
        const b = $(id);
        b.hidden =
            id === "wall"
                ? !!w
                : id === "home"
                    ? false
                    : id === "place" || id === "cancel"
                        ? !mode
                        : !w ||
                            !!mode ||
                            (id === "repair" && w.hp === 2) ||
                            (id === "weather" && !w.hp);
        b.disabled = busy || (id === "place" && !!why);
        b.classList.toggle("active", mode === id);
    }
    $("save").disabled = !!bus.pending;
    $("status").textContent =
        now < until
            ? message
            : mode
                ? why || "Tap a plot, then confirm"
                : busy
                    ? "Brynne  ·  " +
                        s.phase +
                        (s.phase === "Building"
                            ? "  " + Math.floor((s.progress / 90) * 100) + "%"
                            : "")
                    : w
                        ? [
                            "Breached · passage open",
                            "Damaged · still blocking",
                            "Palisade intact",
                        ][w.hp]
                        : "Raise a palisade or a cottage";
    $("hint").textContent = mode
        ? "Four paces per plot · green marks open land"
        : busy
            ? s.phase === "Crossing" || s.phase === "Approaching"
                ? w?.hp
                    ? "Walking around the palisade"
                    : "Walking through the breach"
                : "Timber yard  →  work site"
            : w
                ? w.hp
                    ? "Cross tests the route · Storm damages the wall"
                    : "Cross through the gap · Repair to close it"
                : "Drag to pan · right drag to orbit · scroll or pinch to zoom";
    animate(s, now / 1000, mode ? { ...lot, valid: !why } : undefined);
}
landscape();
let last = performance.now(), acc = 0;
function frame(now) {
    acc += Math.min(250, now - last);
    last = now;
    while (acc >= 1000 / hz) {
        bus.advance(s);
        acc -= 1000 / hz;
    }
    if (target)
        for (const k of Object.keys(cam))
            cam[k] += (target[k] - cam[k]) * 0.105;
    ui(now);
    render(now / 1000, [land, moving]);
    requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
