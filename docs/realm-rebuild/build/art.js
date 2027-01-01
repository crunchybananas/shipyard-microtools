import { traveller } from "./wayfarers.js";
import { atTable } from "./refuge.js";
import { passScenery } from "./pass-art.js";
import { drawPasture, shepherdHand, handProp } from "./hill-flock.js";
import { pasture } from "./flock.js";
import { drawPony, ponyMotion } from "./pony-art.js";
import { drawWaystone } from "./waystone.js";
import { drawWildwood } from "./wildwood.js";
import { uplands } from "./upland-art.js";
import { snowfall } from "./snow.js";
import { larder } from "./pantry.js";
import { villageCapacity, villageDoor } from "./frost.js";
import { drawCover } from "./bridge-roof.js";
import { drawCrossing, constructionStage } from "./crossing-art.js";
import { banks, openBank, villagePlots, linkedBanks, clearingWork, clearing, newPlots, roadFront, roadWork, roadStep, spanLength, roofAt, } from "./crossings.js";
import { stormAt } from "./tide.js";
import { age as winterAge, cold, canReap, district, fairMarket, honored, icySpan, stoneArch, lastSupper, lampAt, fairBells } from "./frost.js";
import { drawFerry, drawGrainTrader } from "./ferry.js";
import { VillagerMotion, drawBow, grip, reachHand } from "./motion.js";
import { colors, heraldry, crossbar, device, signalPost } from "./banners.js";
import { finishes } from "./surfaces.js";
import { fieldBank, fieldCorner } from "./fields.js";
import { decodeMesh, indexMesh } from "./mesh.js";
import { freightPose, receiving } from "./freight.js";
import { passAt, depot } from "./passroad.js";
import { crags } from "./crags.js";
import { pigeon, roostAt } from "./birds.js";
import { Wheels, pullAngle, sling } from "./cart.js";
import { exchange } from "./exchange.js";
import { staging, deckRise, gateFit } from "./staging.js";
import { crane, cranePose } from "./quarry.js";
import { houses, occupied, washLine } from "./houses.js";
import { gateAxle, bellTilt, fallenArch, fallenLeaves, panels, opening, } from "./gate.js";
import { coppice, stools, yardPoint, sawyer } from "./coppice.js";
import { waves, range } from "./siege.js";
import { bellMesh, shaft, marketMesh, wallMesh } from "./picking.js";
import { pennant, lookouts, surveyPosts, closed, } from "./trace.js";
import { planting } from "./flora.js";
import { reaping, features, dyes, walkPose, strideLength } from "./crowd.js";
import { axle, clockwork } from "./clocktower.js";
import { lamps, lanternFade } from "./lighting.js";
import { groundAt, terrainMesh, height, deck, footHeight, channel, } from "./terrain.js";
import { Mesh, cam, cameraPitch, millEmber, dustPuff, PlantMesh, setWoodland, portrait, instances, sub, unit, cross, } from "./engine.js";
import { toll, banners, bakeTicks, unloading, edge, reachable, lookoutLit, cropWait, residence, complete, duration, } from "./sim.js";
let data = [], seed = 222;
const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
const choose = (cs) => cs[Math.floor(rand() * cs.length)];
const wood = 0x703d28, dark = 0x402a27, oak = 0xb8733b, linen = 0xffe5ae, red = 0xc24529;
function tri(a, b, c, color) {
    const n = unit(cross(sub(b, a), sub(c, a)));
    const rgb = color === -1
        ? [-1, 0, 0]
        : color > 0xffffff
            ? [1.2, ((color >> 8) & 255) / 255, (color & 255) / 255]
            : [(color >> 16) & 255, (color >> 8) & 255, color & 255].map((v) => v / 255);
    for (const p of [a, b, c])
        data.push(...p, ...n, ...rgb);
}
function quad(a, b, c, d, col) {
    tri(a, b, c, col);
    tri(c, d, a, col);
}
function beam(a, b, width, col, depth = width) {
    const f = unit(sub(b, a)), r = unit(cross(f, Math.abs(f[2]) > 0.99 ? [0, 1, 0] : [0, 0, 1])), u = cross(f, r);
    function pt(p, i, j) {
        return p.map((v, k) => v + (i * r[k] * width + j * u[k] * depth) / 2);
    }
    const A = pt(a, -1, -1), B = pt(a, 1, -1), C = pt(a, 1, 1), D = pt(a, -1, 1), E = pt(b, -1, -1), F = pt(b, 1, -1), G = pt(b, 1, 1), H = pt(b, -1, 1);
    quad(D, C, B, A, col);
    quad(E, F, G, H, col);
    quad(A, B, F, E, col);
    quad(B, C, G, F, col);
    quad(C, D, H, G, col);
    quad(D, A, E, H, col);
}
function box(x, y, z, w, h, d, c) {
    beam([x, y, z], [x, y + h, z], w, c, d);
}
function cone(x, y, z, r, h, c, n = 7, top = 0) {
    const p = (i, k, v) => [
        x + k * Math.sin((i * 6.283185) / n),
        y + v,
        z + k * Math.cos((i * 6.283185) / n),
    ];
    for (let i = 0; i < n; i++) {
        const a = p(i, r, 0), b = p(i + 1, r, 0), d = p(i, top, h);
        tri(a, b, d, c);
        if (top) {
            const e = p(i + 1, top, h);
            tri(b, e, d, c);
            tri(d, e, [x, y + h, z], c);
        }
    }
}
function flush(m) {
    m.upload(data);
    data = [];
}
// The two toll towers face the bend in the road. Each bears the ferry's
// eight-pointed star, stitched over a folded, gold-edged hanging.
function riverStandard(x, z, height) {
    const tall = x < -16;
    const bearing = tall ? 0.29 : -0.24;
    const c = Math.cos(bearing), s = Math.sin(bearing);
    const point = (u, y, r) => [
        x + u * c + r * s,
        y,
        z + r * c - u * s,
    ];
    const brass = 0xd79a45, gold = 0xffdc88;
    const rod = height - 0.48;
    beam(point(-1.05, rod, 2.34), point(1.05, rod, 2.34), 0.085, brass);
    for (const side of [-1, 1]) {
        beam(point(side * 0.81, rod - 0.28, 1.64), point(side * 0.81, rod, 2.34), 0.086, dark);
        beam(point(side * 1.01, rod, 2.34), point(side * 1.09, rod, 2.34), 0.154, gold);
    }
    const span = tall ? 3.96 : 2.87;
    const cloth = (u, v, bias = 0) => point(u * 0.81 + 0.078 * v * v, rod - v * span - 0.48 * (1 - Math.abs(u)) * v ** 4, 2.34 + 0.067 * Math.cos(6.4 * u - 1.53 * v) + 0.17 * v ** 3 + bias);
    for (let i = 0; i < 16; i++) {
        const u = i / 8 - 1;
        for (let j = 0; j < 12; j++) {
            const v = j / 12;
            const trim = i === 0 || i === 15 || j === 0 || j === 11;
            quad(cloth(u, v), cloth(u, v + 1 / 12), cloth(u + 0.125, v + 1 / 12), cloth(u + 0.125, v), trim ? brass : tall ? 0xab2522 : 0x175565);
        }
    }
    const star = (a, r) => cloth(r * Math.sin(a), 0.415 + (r * 0.85 * Math.cos(a)) / span, 0.105);
    for (let i = 0; i < 16; i++) {
        const a = (Math.PI * i) / 8;
        const radius = (k) => (k % 2 ? 0.23 : k % 4 ? 0.49 : 0.76);
        tri(star(0, 0), star(a, radius(i)), star(a + Math.PI / 8, radius(i + 1)), i % 2 ? gold : 0xffb83c);
    }
    for (let i = -2; i <= 2; i++) {
        const u = i * 0.39;
        const tip = cloth(u, 1, 0.015);
        beam(tip, sub(tip, [0, 0.15, 0]), 0.061, gold);
    }
}
// The forked pennant rides the same breeze as the field flags and
// pulls taut as the High Water squall arrives. Keep the hoist fixed.
function towerPennant(time, front) {
    const phase = time * 3.8 + Math.sin(time * 2.12) * 0.33;
    const pennant = (u, hem) => [
        -21 + u * (2.29 + 0.14 * front),
        17.27 - u * (0.29 - 0.21 * front) - hem * 0.91 +
            Math.sin(u * 5.7 - phase) * u * 0.15,
        -34 + Math.sin(u * 7.3 - phase + hem * 0.38) * u * (0.3 + 0.09 * front),
    ];
    for (let j = 0; j < 9; j++) {
        const a = j / 9, b = (j + 1) / 9;
        for (const v of [0, 1]) {
            const notch = (t) => v + (0.5 - v) * Math.min(1, (1 - t) * 3);
            const color = j === 1 ? 0xffce72 : red;
            const edge = pennant(a, v), tip = pennant(b, v);
            if (j === 8)
                tri(edge, tip, pennant(a, notch(a)), color);
            else
                quad(edge, tip, pennant(b, notch(b)), pennant(a, notch(a)), color);
        }
    }
}
// Each village keeps a painted arch after its first successful fair.
// A hanging lamp for each supper lights up as the guests are fed.
function lanternFair(s, h, t) {
    const f = s.frost;
    const i = district(h);
    const open = f.fair?.to === i;
    const won = honored(f, i);
    const vault = stoneArch(f, i);
    const masons = open && f.fair?.masons;
    if ((!open && !won) || fairMarket(s, i, false) !== h)
        return;
    const color = [0xbe3b31, 0x177067, 0x64418e][i];
    const gold = 0xf3ba54;
    const lamp = 0x1ffb844;
    const at = (u, y, v = 2.14) => {
        const p = yardPoint(h, u, v);
        return [p.x, y, p.z];
    };
    for (const k of [-1, 1]) {
        const x = k * 2.14;
        const p = yardPoint(h, x, 2.14);
        if (vault) {
            // Piers with alternating courses, projecting imposts and copper caps.
            const courses = [0xb0b5ad, 0x8e9d9d, 0xa7b2ac, 0xbebcac];
            cone(p.x, 0, p.z, .452, .44, 0x647981, 8, .372);
            for (let j = 0; j < 7; j++) {
                const rad = j === 6 ? .394 : j < 2 ? .337 : .297;
                cone(p.x, .435 + j * .426, p.z, rad, .412, courses[(j + i) % 4], 8, rad - .021);
            }
            cone(p.x, 3.389, p.z, .418, .112, gold, 8, .432);
            cone(p.x, 3.493, p.z, .406, .84, 0x8da3ac, 8, .275);
            cone(p.x, 4.31, p.z, .365, .495, 0x226660, 8, .082);
            cone(p.x, 4.794, p.z, .122, .29, gold, 8);
        }
        else {
            cone(p.x, .01, p.z, .243, .62, dark, 8, .197);
            cone(p.x, .56, p.z, .148, 3.94, color, 8, .085);
            for (const y of [.19, .54, 1.19, 2.92, 3.47, 4.35])
                cone(p.x, y, p.z, y < .61 ? .24 : .153, .104, gold, 8, y < .61 ? .23 : .143);
            beam(at(x, 2.48), at(x * .57, 3.52), .136, dark);
            beam(at(x, 2.66), at(x * .57, 3.63), .074, gold);
            cone(p.x, 4.44, p.z, .165, .45, gold, 8);
        }
        if (open) {
            for (let j = 0; j < 9; j++) {
                const cloth = (d, v) => at(x - k * d * 1.29, 4.34 - .24 * d - .63 * v * (1 - .94 * d), 2.12 + .18 * d * Math.sin(6 * d + t * 3.27 + .115 * v));
                quad(cloth(j / 9, 0), cloth((j + 1) / 9, 0), cloth((j + 1) / 9, 1), cloth(j / 9, 1), j === 3 || j === 7 ? gold : masons ? 0x2968a3 : color);
            }
        }
    }
    const rise = (u) => 3.51 + .78 * (1 - u * u / 5.65);
    if (vault) {
        // Radial voussoirs follow the span regardless of market rotation.
        const vaultPoint = (step, r, front) => {
            const a = step * 1.09 / 6.5;
            return at((2.36 + r) * Math.sin(a), 2.14 + (2.026 + r) * Math.cos(a), 2.14 + front);
        };
        for (let j = -6; j <= 6; j++) {
            const shade = [0x929faa, 0xbcc2bc, 0xe6d7bc, 0xaab5b9][(j + 7 + i) % 4];
            const high = j === 0 ? .807 : .582, d = j === 0 ? .314 : .247;
            const point = (side, outer, face) => vaultPoint(j + side * .488, outer ? high : 0, d * face);
            for (const k of [-1, 1]) {
                quad(point(-k, false, k), point(k, false, k), point(k, true, k), point(-k, true, k), j === 0 ? gold : shade);
                quad(point(k, false, k), point(k, false, -k), point(k, true, -k), point(k, true, k), 0x6e767d);
            }
            quad(point(-1, true, 1), point(1, true, 1), point(1, true, -1), point(-1, true, -1), 0x56736d);
            quad(point(1, false, 1), point(-1, false, 1), point(-1, false, -1), point(1, false, -1), 0x6a797b);
            beam(vaultPoint(j - .5, high, d), vaultPoint(j + .5, high, d), .062, gold, .085);
        }
    }
    else
        for (let q = -9; q < 9; q++) {
            const a = q * .267, b = (q + 1) * .267;
            beam(at(a, rise(a)), at(b, rise(b)), .22, color, .265);
            beam(at(a, rise(a) + .13), at(b, rise(b) + .13), .045, gold, .31);
            beam(at(a, rise(a) - .145), at(b, rise(b) - .145), .043, dark, .31);
        }
    for (let j = 0; j < 10; j++) {
        const x = (j - 4.5) * .38;
        const y = rise(x) - .51 - .134 * Math.cos(.7 * j + 1.5);
        const point = at(x + .036 * Math.sin(2 * t + 3 * j), y, 2.21);
        beam(at(x, rise(x) - .09), point, .018, wood);
        const [u, , v] = point;
        const state = open ? lampAt(f.fair, fairBells(s), j) : won ? "paid" : "due";
        cone(u, y - .13, v, .071, .154, state === "paid" ? lamp : state === "lost" ? 0x352d3a : 0xbc4823, 7, .146);
        cone(u, y + .024, v, .146, .13, state === "paid" ? 0x1ffdc64 : state === "lost" ? 0x746272 : color, 7, .077);
        cone(u, y + .151, v, .109, .057, gold, 7, .051);
        cone(u, y - .17, v, .083, .042, dark, 7, .082);
    }
    if (won) {
        for (let j = 0; j < 8; j++) {
            const ray = (k, r) => at(r * Math.cos(Math.PI * k / 4), (vault ? 4.5 : 4.31) + r * Math.sin(Math.PI * k / 4), vault ? 2.475 : 2.39);
            tri(ray(j - .62, .22), ray(j, j % 2 ? .38 : .56), ray(j + .62, .22), gold);
            tri(ray(j - .62, .22), ray(j + .62, .22), at(0, vault ? 4.5 : 4.31, vault ? 2.58 : 2.47), lamp);
        }
    }
}
// Each paper light starts just above the market roof. The wind carries
// the lighter paper with a slight lag behind the basket's pendulum.
function skyLanterns(h, t, bank) {
    for (let j = 0; j < 8; j++) {
        const seed = (h.id * .841 + j * 1.618) * 4.6;
        const pace = t * (.044 + .009 * Math.cos(seed * 7));
        const u = pace + seed - Math.floor(pace + seed);
        const k = Math.max(.001, Math.min(1, u * 11, (1 - u) * 8));
        const x = h.x + Math.cos(seed) * 3.65 + u * 3 + .21 * Math.sin(seed + t * .9);
        const z = h.z + Math.sin(seed) * 2.94 + .48 * Math.cos(.76 * t + seed) - 1.7 * u;
        const y = 3.93 + u * 8.85 + .145 * Math.cos(1.44 * t + seed);
        const r = (.17 + .044 * Math.cos(seed * 3.1)) * k;
        const tint = [0xf23d25, 0x18aa87, 0xb74fa4][bank];
        cone(x, y, z, .48 * r, .73 * r, tint, 8, .89 * r);
        const paper = [0x1ff963e, 0x1ffbf60, 0x1ffb288][bank];
        cone(x, y + .71 * r, z, .89 * r, .82 * r, paper, 8, 1.07 * r);
        cone(x, y + 1.51 * r, z, 1.07 * r, .79 * r, 0x1ffcf72, 8, .91 * r);
        cone(x, y + 2.29 * r, z, .9 * r, .52 * r, tint, 8, .49 * r);
        cone(x, y - .35 * r, z, .47 * r, .48 * r, 0x1ffdc6b, 8, r * .42);
        cone(x, y + 1.44 * r, z, 1.09 * r, .09 * r, 0xbc6131, 8, 1.09 * r);
        cone(x, y + 2.78 * r, z, .51 * r, .1 * r, 0x1ffce52, 8, .41 * r);
        const sway = .48 * r * Math.sin(t * 1.35 + seed);
        beam([x, y, z], [x + sway, y - 1.18 * r, z], r * .12, 0xe8aa41);
        cone(x + sway, y - 1.64 * r, z, r * .23, .67 * r, tint, 5, r * .08);
    }
}
// Travellers at the fair face each other over bowls of broth. Their
// hands share a moving target, so wrists stay on the rim as they sip.
function winterGuests(s, h, t, angle) {
    const festival = s.frost?.outcome === "spring" && s.frost.lanterns === 7;
    const to = festival ? district(h) : s.frost?.fair?.to;
    if (to === undefined || (!festival && !cold(s)) || fairMarket(s, to, false) !== h)
        return;
    const loss = lastSupper(s);
    const missed = !festival && loss?.why === "grain" && loss.to === to;
    const lodgers = [
        [12, 18],
        [7, 15],
        [21, 22],
    ][to];
    broth(lodgers, side => yardPoint(h, side * 1.18, 2.214), 0, t, angle, missed);
}
function broth(lodgers, stand, floor, t, angle, missed, hikers) {
    for (const side of [-1, 1]) {
        const guest = hikers?.(side);
        if (hikers && (!guest || guest.fade >= 1))
            continue;
        const face = guest?.face ?? lodgers[side < 0 ? 0 : 1];
        const root = guest ?? stand(side);
        const sit = guest?.sit ?? 1;
        const lift = guest ? guest.y + guest.pose.lift : floor;
        const gait = guest?.pose;
        const pulse = t * (1.16 + side * 0.085) + side * 2.1;
        const liftCup = 0.5 + 0.5 * Math.cos(0.746 * t + side * 1.94);
        const sip = missed || guest && !guest.arrived ? 0 : sit * liftCup * liftCup * liftCup;
        const yaw = (guest?.angle ?? angle + side * 1.19) + sit * .093 * Math.sin(pulse);
        const c = Math.cos(yaw), d = Math.sin(yaw);
        const lean = (missed ? .144 : .045) + (guest?.pace ?? 0) * .062 + 0.085 * sip + 0.011 * Math.sin(2.27 * pulse);
        const turn = 0.026 * Math.sin(1.37 * pulse);
        const body = {
            lift, dissolve: guest?.fade,
            x: root.x + turn * c,
            z: root.z + turn * d,
            angle: yaw,
            limit: 500,
            actor: true,
        };
        const forward = (u, v) => ({
            x: body.x + u * c - v * d,
            z: body.z + u * d + v * c,
        });
        instances.push({
            ...body,
            mesh: kit.get("person" + face),
            pivot: 0.648,
            swing: lean,
            coat: [
                gait ? -Math.sin(gait.left.hip) : 0,
                gait ? -Math.sin(gait.right.hip) : 0,
                firstHead[face],
                side * 0.26 + 0.128 * Math.sin(pulse + 0.5),
                0.067 * Math.cos(1.74 * pulse) - 0.22 * sip + (missed ? .26 : 0),
                -0.036 * Math.cos(pulse),
            ],
        });
        const y = lift + (missed ? .753 : .844) + 0.285 * sip + 0.014 * Math.sin(pulse * 2.1);
        const reach = 0.321 - 0.068 * sip + 0.011 * Math.cos(pulse);
        const p = forward(0, reach);
        if (sit > .59 && (!guest || guest.arrived)) {
            cone(p.x, y - 0.077, p.z, 0.064, 0.114, side > 0 ? 0x276173 : 0x8b4334, 9, 0.146);
            cone(p.x, y + 0.031, p.z, 0.152, 0.021, 0xffcf85, 9, 0.152);
            cone(p.x, y + 0.052, p.z, 0.127, 0.009, missed ? 0x532e28 : 0xbd6621, 9, 0.127);
            for (let j = 0; !missed && j < 3; j++) {
                const drift = (t * 0.83 + j / 3 + side * 0.12 + 1) % 1;
                const width = 0.019 * Math.sin(Math.PI * drift);
                if (width > 0.006)
                    cone(p.x + drift * 0.082 + 0.032 * Math.cos(pulse + j * 2), y + 0.084 + 0.26 * drift, p.z + 0.04 * Math.sin(j * 3 + t), width, 0.055, 0xe4dfcc, 4, 0.005);
            }
        }
        for (const k of [-1, 1]) {
            const stride = 0.115 * k;
            const leg = k < 0 ? gait?.left : gait?.right;
            instances.push({
                ...body,
                ...forward(k * 0.113 - turn, 0),
                mesh: kit.get("leg"),
                pivot: 0.59,
                swing: leg ? leg.hip * (1 - sit) + stride * sit : stride,
                hinge: 0.324,
                bend: leg ? leg.knee * (1 - sit) + .078 * sit : .078,
            });
            const shoulder = 0.35 * Math.sin(lean);
            const arm = grip(k, -k * 0.116, 0.648 + 0.35 * Math.cos(lean) - y + lift, reach - shoulder);
            instances.push({
                ...body,
                ...forward(k * 0.251, shoulder),
                mesh: kit.get(k > 0 ? "mirror" : "arm"),
                angle: yaw + arm.yaw * sit,
                pivot: 0.998,
                hinge: 0.786,
                swing: arm.swing * sit + (1 - sit) * (.22 + .42 * k * (guest?.pace ?? 0) * Math.cos(guest?.cycle ?? 0)),
                bend: arm.elbow * sit - .37 * (1 - sit),
            });
        }
    }
}
// The upper hem falls with the weight of the cloth. The trailing edge
// twists in the wind, taking both sides of the embroidered badge with it.
// Use the same streamed mesh as the sails, with no draw per pennant.
function bankPennon(x, y, z, grain, t) {
    const top = y + 3.93, brass = 0xffc45a, ivory = 0xffeeb2;
    const jewel = grain ? 0x048979 : 0xce3647, shadow = grain ? 0x07423d : 0x721c31;
    beam([x, y - 1.17, z], [x, top + .16, z], .143, 0x63311c);
    for (const h of [y + .16, top - 2.03, top - .04])
        box(x, h, z, .22, .127, .22, brass);
    cone(x, top + .07, z, .096, .205, 0xc47a2e, 6, .226);
    cone(x, top + .275, z, .226, .43, brass, 6);
    const phase = t * 3.26 + .07 * x;
    const weave = (u, v, side = 0) => {
        const bend = u * u * .012;
        const ripple = Math.sin(u * 3.5 + v * .45 - phase);
        return [x + u, top - v - bend * (3.1 + 1.25 * ripple) - .05,
            z + side * .06 + Math.min(1, u * 2) * (v * (.186 + .047 * Math.sin(phase)) + .095 * ripple) + bend * 1.33 * Math.sin(6 * u - phase - v * .38)];
    };
    const edge = (v) => grain ? 2.71 + .93 * Math.abs(v - 1) : 3.79 - .84 * Math.abs(v - 1);
    const rows = [0, .097, 1, 1.903, 2];
    for (let i = 0; i < 12; i++)
        for (let j = 0; j < 4; j++) {
            const at = (a, b) => weave(a <= 9 ? .07 + a * .28 : 2.59 + (a - 9) * (edge(rows[b]) - 2.59) / 3, rows[b]);
            const c = i === 0 ? shadow : j === 0 || j === 3 || i === 11 ? brass : i === 1 ? ivory : jewel;
            quad(at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), c);
        }
    // A sprig of barley on a forked tail or a pierced coin on a point.
    for (const side of [-1, 1]) {
        const stitch = (u, v) => weave(1.67 + u, 1 + v, side);
        if (grain) {
            quad(stitch(-.05, -.42), stitch(-.05, .75), stitch(.05, .75), stitch(.05, -.42), brass);
            quad(stitch(0, -.79), stitch(-.16, -.51), stitch(0, -.23), stitch(.16, -.51), ivory);
            for (const k of [-1, 1])
                for (let j = 0; j < 3; j++) {
                    const v = -.08 + j * .34;
                    quad(stitch(k * .045, v), stitch(k * .33, v - .042), stitch(k * .56, v - .39), stitch(k * .226, v - .315), j === 2 ? brass : ivory);
                }
        }
        else {
            const coin = (i, r) => stitch(Math.cos(i * Math.PI / 8) * r, Math.sin(i * Math.PI / 8) * r);
            for (let i = 0; i < 16; i++) {
                quad(coin(i, .69), coin(i, .423), coin(i + 1, .423), coin(i + 1, .69), i < 8 ? brass : ivory);
            }
            quad(stitch(0, -.306), stitch(-.24, 0), stitch(0, .306), stitch(.24, 0), ivory);
        }
    }
}
// Twin festival ribbons on the lodge's central ridgepole.
function lodgePennants(x, y, z, t) {
    const top = y + 2.65;
    beam([x, y - 0.62, z], [x, top, z], 0.105, dark);
    box(x, top, z, 0.2, 0.25, 0.2, 0xfcb64b);
    for (const side of [-1, 1]) {
        const cloth = (u, v) => [
            x + u * side * 1.94,
            top - 0.22 - u * 0.48 - v * (1 - u) + Math.sin(6 * u - t * 3) * u * 0.13,
            z + Math.sin(u * 5 - t * 4 + v * 0.5) * u * 0.31,
        ];
        for (let i = 0; i < 8; i++) {
            const a = i / 8, b = (i + 1) / 8;
            const dye = i === 1 || i >= 6 ? 0xffd76f : side < 0 ? 0x007b80 : 0xc63729;
            quad(cloth(a, 0), cloth(b, 0), cloth(b, 1), cloth(a, 1), dye);
        }
    }
}
export const hills = new Mesh(), land = new Mesh(), moving = new Mesh();
export const flora = [];
export function landscape() {
    const terrain = terrainMesh();
    hills.indexed(terrain.vertices, terrain.indices);
    // Seed the valley details independently of the size of the terrain grid.
    seed = 3468507358;
    const stands = planting();
    setWoodland(stands);
    for (const patch of stands)
        flora.push(new PlantMesh(patch.vertices, patch.roots, patch.ground, patch.spray));
    const rock = [0x897d71, 0x9d8d7c, 0xa69984, 0x877966, 0xafa18c];
    crags(groundAt, tri);
    // Dry stone on the exposed turns. Each course steps into the bank.
    for (const [start, end] of [
        [4.2, 12],
        [19, 35],
        [38, 45],
        [53, 62],
    ]) {
        for (let row = 0; row < 5; row++) {
            for (let x = start + 0.24 * row; x < end - 0.28 * row;) {
                const width = 0.45 + rand() * 0.65;
                const top = 0.035 - row * 0.26 + rand() * 0.038, lip = 2.36 + 0.127 * row + rand() * 0.074;
                const point = (u, y, d) => [
                    u,
                    passAt(u, 1) + top + y,
                    passAt(u) + lip + d,
                ];
                // Damp, mossy lower courses where the road cuts into the bank.
                const p = x + 0.014, q = x + width - 0.014, shade = choose(rock) - (row === 0 ? 0 : row === 1 ? 0x232019 : 0x343129);
                const a = point(p, 0, 0), b = point(q, 0, 0), c = point(q, -0.268, 0.093), d = point(p, -0.268, 0.093);
                const e = point(p + 0.035, -0.022, -0.55), f = point(q - 0.021, -0.022, -0.55);
                quad(d, c, b, a, shade);
                quad(a, b, f, e, shade);
                quad(a, e, point(p, -0.28, -0.45), d, shade);
                quad(b, c, point(q, -0.28, -0.45), f, shade);
                x += width;
            }
        }
        for (let x = start + 1; x < end - 0.3; x += 2.33) {
            const point = (u, y) => [
                u,
                passAt(u, 1) + y,
                passAt(u) + 1.843,
            ];
            beam(point(x, -0.37), point(x, 0.76), 0.152, wood);
            beam(point(x, 0.69), point(x, 0.761), 0.181, 0x443831);
            if (x + 2.33 < end - 0.3 && rand() > 0.16) {
                beam(point(x, 0.56), point(x + 2.33, 0.53), 0.12, 0x835734);
                beam(point(x, 0.25), point(x + 2.33, 0.22), 0.079, wood);
            }
        }
    }
    seed = 3468507358;
    // Keep these downstream cliff and gravel seeds independent of baked bridge parts.
    for (let i = 0; i < 55 * 3 + 12 * 6; i++)
        rand();
    // Curved blocks laid in staggered courses, with tapered base and corbels.
    for (const x of [-21, -11]) {
        const z = -34, h = x === -21 ? 9 : 6;
        function course(y, r, r2, depth, count, shift, merlons = false) {
            for (let j = 0; j < count; j++) {
                if (merlons && j % 2)
                    continue;
                const a = ((j + shift) * Math.PI * 2) / count + 0.006, b = ((j + 1 + shift) * Math.PI * 2) / count - 0.006;
                const pt = (ang, r, y) => [
                    x + Math.sin(ang) * r,
                    y,
                    z + Math.cos(ang) * r,
                ];
                const u = pt(a, r, y), v = pt(b, r, y), w = pt(b, r2, y + depth), k = pt(a, r2, y + depth);
                const shade = choose(rock) - (y < 0.5 ? 0x37271c : y < 1.5 ? 0x21140b : 0);
                quad(u, v, w, k, shade);
                const r3 = r2 - 0.48;
                quad(k, w, pt(b, r3, y + depth), pt(a, r3, y + depth), shade);
                quad(u, k, pt(a, r3, y + depth), pt(a, r3, y), shade);
                quad(w, v, pt(b, r3, y), pt(b, r3, y + depth), shade);
                if (merlons)
                    quad(pt(a, r3, y), pt(a, r3, y + depth), pt(b, r3, y + depth), pt(b, r3, y), shade);
            }
        }
        cone(x, -0.3, z, 2.08, h + 0.42, 0x493e39, 24, 1.795);
        for (let j = 0; j < 3 * h; j++) {
            const r = 2.18 - j * 0.013;
            const ledge = j % 8 === 0 ? 0.088 : 0;
            course(j / 3, r + ledge, r - 0.012 + ledge, 0.319, 20, (j % 2) * 0.5);
        }
        for (let j = 0; j < 12; j++) {
            const a = (j * Math.PI) / 6;
            const radial = (r, y) => [
                x + r * Math.sin(a),
                y,
                z + r * Math.cos(a),
            ];
            beam(radial(1.72, h - 0.88), radial(2.27, h + 0.08), 0.256, choose(rock));
            if (j % 3 === 0) {
                // Chamfered limestone spurs spread the base into the bank.
                const pier = (u, y, r) => [
                    x + r * Math.sin(a) + u * Math.cos(a),
                    y,
                    z + r * Math.cos(a) - u * Math.sin(a),
                ];
                const foot = (y, width, r) => [
                    pier(-width, y, 1.94),
                    pier(-width, y, r - 0.17),
                    pier(-width + 0.17, y, r),
                    pier(width - 0.17, y, r),
                    pier(width, y, r - 0.17),
                    pier(width, y, 1.94),
                ];
                let prev = foot(-0.26, 0.56, 2.89);
                for (let k = 0; k <= 7; k++) {
                    const next = foot(k * 0.316, 0.56 - k * 0.025, k === 7 ? 2.17 : 2.89 - 0.066 * k);
                    const shade = [
                        0x665443, 0x605440, 0x786b59, 0x806851, 0xb49c77, 0x907962,
                        0x8a755c, 0xccae85,
                    ][k];
                    for (let i = 0; i < 5; i++)
                        quad(prev[i], prev[i + 1], next[i + 1], next[i], shade);
                    prev = next;
                }
            }
            // Leave the window bay behind the standard blind.
            if (j % 2 === 1 && j !== (x === -21 ? 1 : 11)) {
                const slit = (offset, y, out = 0) => {
                    const r = 2.216 - 0.039 * y + out;
                    return [
                        x + r * Math.sin(a) + offset * Math.cos(a),
                        y,
                        z + r * Math.cos(a) - offset * Math.sin(a),
                    ];
                };
                quad(slit(-0.144, h - 2.61), slit(0.144, h - 2.61), slit(0.144, h - 1.4), slit(-0.144, h - 1.4), 0xffb054);
                for (const side of [-1, 1]) {
                    beam(slit(side * 0.177, h - 2.61), slit(side * 0.177, h - 1.4), 0.085, dark);
                    for (let i = 0; i < 3; i++) {
                        const y = h - 2.6 + i * 0.395;
                        beam(slit(side * 0.261, y), slit(side * 0.261, y + 0.384), 0.164, i === 1 ? 0xb89e80 : 0xe0c097);
                    }
                }
                beam(slit(-0.14, h - 1.83, 0.015), slit(0.14, h - 1.83, 0.015), 0.044, dark);
                for (const level of [h - 2.61, h - 1.4])
                    beam(slit(-0.398, level), slit(0.398, level), 0.142, 0xc5b59a, 0.223);
            }
        }
        course(h, 2.19, 2.38, 0.35, 24, 0);
        course(h + 0.36, 2.39, 2.36, 0.28, 24, 0.5);
        course(h + 0.65, 2.34, 2.3, 0.68, 24, 0, true);
        cone(x, h + 0.56, z, 2.1, 0.11, 0x675249, 24, 2.1);
        riverStandard(x, z, h);
        if (x === -21) {
            cone(x, h + 0.62, z, 1.49, 2.01, 0xffba54, 16, 1.43);
            cone(x, h + 1.86, z, 1.51, 0.073, dark, 16, 1.51);
            cone(x, h + 2.42, z, 1.55, 0.16, dark, 16, 1.71);
            cone(x, h + 2.55, z, 2.11, 0.072, 0xd99a45, 16, 2.11);
            for (let j = 0; j < 16; j++) {
                const a = (Math.PI * j) / 8;
                box(x + Math.sin(a) * 1.45, h + 0.67, z + Math.cos(a) * 1.45, 0.135, 2.03, 0.135, wood);
                const r = 2.08 * (1 - j / 17) ** 1.26;
                cone(x, h + 2.55 + 0.24 * j, z, r, 0.31, choose([0x224852, 0x295962, 0x305d62]), 16, Math.max(0.026, r - 0.206));
            }
            // Tapered copper ribs follow the slate roof's curved profile.
            for (let i = 0; i < 8; i++) {
                const a = (Math.PI * i) / 4;
                const rib = (j) => {
                    const r = 0.045 + 2.08 * (1 - j / 17) ** 1.26;
                    return [x + r * Math.sin(a), h + 2.6 + j * 0.24, z + r * Math.cos(a)];
                };
                for (let j = 0; j < 16; j += 4)
                    beam(rib(j), rib(j + 4), 0.06, 0xe1b268);
            }
            cone(x, h + 6.25, z, 0.26, 0.58, 0xe1a647, 10, 0.077);
            box(x, h + 6.39, z, 0.096, 1.98, 0.096, wood);
            cone(x, h + 8.36, z, 0.112, 0.29, 0xf9c165, 8);
        }
    }
    // Gravel bars with broken rims and ochre rushes on the sheltered banks.
    for (let i = 0; i < 210; i++) {
        const x = rand() * 108 - 54;
        if (Math.abs(x + 16) < 2.25)
            continue;
        const z = -24 - 5 * Math.sin(x * 0.12) + (i % 2 ? -1 : 1) * (6.35 + rand() * 1.91);
        const y = height(x, z);
        if (y < -1 || y > -0.08)
            continue;
        for (let j = 0; j < 6; j++) {
            const u = x + rand() * 1.45 - 0.72, v = z + rand() * 0.84 - 0.42;
            const r = (0.3 + rand() * 0.52) / (1 + j * 0.63), tone = choose([0x897562, 0x726964, 0x797d81, 0x9b907f]);
            const h = groundAt(u, v) - 0.045;
            const rim = [], lip = [];
            for (let k = 0; k < 7; k++) {
                const a = k * 0.8976 + 0.32 * j, dx = r * Math.sin(a) * (0.91 + rand() * 0.55), dz = r * Math.cos(a) * (0.64 + rand() * 0.27);
                rim.push([u + dx, h - r * 0.35, v + dz]);
                lip.push([
                    u + dx * 0.69 + r * 0.16,
                    h + r * (0.38 + rand() * 0.22),
                    v + dz * 0.74,
                ]);
            }
            for (let k = 0; k < 7; k++) {
                const n = (k + 1) % 7;
                quad(rim[k], rim[n], lip[n], lip[k], tone);
                tri(lip[k], lip[n], [u, h + r * 0.64, v], tone + 0x181a12);
            }
        }
        if (i % 3 === 0)
            continue;
        for (let j = 0; j < 42; j++) {
            const a = j * 2.4, u = x + rand() * 1.6 - 0.8, v = z + rand() * 0.8 - 0.4, h = groundAt(u, v) - 0.07;
            const dx = Math.cos(a), dz = Math.sin(a), size = 0.46 + rand() * 0.67;
            const tip = [u + dx * 0.24, h + size, v + dz * 0.24];
            const mid = [u + dx * 0.07, h + size * 0.62, v + dz * 0.07];
            const c = choose([0x85732c, 0xaaa043, 0xcaba61, 0x98a343]);
            const left = [mid[0] - dz * 0.037, mid[1], mid[2] + dx * 0.037];
            const right = [mid[0] + dz * 0.037, mid[1], mid[2] - dx * 0.037];
            quad([u - dz * 0.03, h, v + dx * 0.03], [u + dz * 0.03, h, v - dx * 0.03], right, left, c);
            tri(left, right, tip, c + 0x23221b);
            if (j % 9 === 0)
                beam(tip, [tip[0] + dx * 0.04, tip[1] + 0.22, tip[2] + dz * 0.04], 0.058, 0x75411e);
        }
    }
    for (const patch of channel)
        quad(...patch, -1);
    flush(land);
}
const fields = ["wheat", "millet", "oats", "barley"];
const booths = ["market", "market1", "market2", "market3"];
const cottages = houses.map((h) => h.mesh);
const kit = new Map();
const clothes = [];
const firstHead = [];
const heads = [];
const models = [
    "ironCloak",
    "ironAxe",
    "ironShield",
    "ironStandard",
    "arm",
    "leg",
    "person0",
    "person1",
    "person2",
    ...Array.from({ length: 16 }, (_, i) => "face" + i),
    "mill",
    "millsails",
    "millgrain",
    "millhoist",
    "milltie",
    ...cottages,
    "linenrail",
    "linenshirt",
    "gate",
    "gatebadge",
    "belfry",
    "gatebell",
    "leaf0",
    "leaf1",
    "leaf2",
    "return1",
    "return2",
    "wall0",
    "wall1",
    "watch8",
    "watch12",
    "watch17",
    "watchwood",
    "watchstone",
    "wall2",
    "farm",
    "wood",
    "quarry",
    "quarryarm",
    "quarryhook",
    "wheel",
    "cutstone",
    "stockstone",
    "stonegate",
    "voussoir",
    "rubble",
    "ashlar0",
    "ashlar1",
    "ashlar2",
    "ashlar3",
    "crest1",
    "crest2",
    "crest3",
    "crestOak",
    "grove",
    "grove1",
    "framesaw",
    "grove2",
    "bundle",
    "cartbed",
    "cartwheels",
    "cartgrain",
    "depot",
    "barnslider",
    "carrier",
    "cartbread",
    "basket",
    "span",
    "pier",
    "lampstand",
    "streetlamp",
    "tollhouse",
    "tollkeeper",
    "weighpan",
    "purse",
    ...fields,
    "corncrib",
    "cribstraw",
    "strawstand",
    "stooks",
    "bankherbs",
    "dove",
    "doveRest",
    "doveL",
    "doveR",
    ...booths,
    "marketstaff",
    ...banners.map((name) => "banner" + name),
    "bannerBound",
    "charterstaff",
    "charterseal",
    "factor",
    "bakehouse",
    "breadtray",
    "bakerpeel",
    "batch",
    "hall",
    "guildbell",
    "worksFrame",
    "worksStock",
    ...houses.map((_, i) => "worksTruss" + i),
    "worksDeck",
    "worksRail",
    ...["Line", "Gate", "Home", "Stall", "Hall", "Croft"].map((name) => "survey" + name),
    "worksRibs",
    "worksRafters",
    "worksNarrow",
    "worksNarrowRail",
];
// Avoid flooding a small static server with simultaneous mesh requests.
await Promise.all(Array.from({
    length: ["127.0.0.1", "localhost", "[::1]"].includes(location.hostname)
        ? 2
        : 4,
}, async () => {
    for (let name = models.shift(); name; name = models.shift())
        await loadModel(name);
}));
// Join the shared clothing to each named head before upload. One body draw
// per worker keeps a moving villager and their roster portrait identical.
// Later settlers use existing face meshes with different
// clothes, hair, skin and dyes. No additional model downloads.
heads.push(heads[2], heads[6], heads[13], heads[11], heads[3], heads[7], heads[0], heads[14]);
for (const [j, head] of heads.entries()) {
    firstHead[j] = clothes[j % 3].length / 9;
    const body = clothes[j % 3].concat(head);
    const palette = [dyes[j], ...features[j]].map((color) => [
        color >> 16,
        (color >> 8) & 255,
        color & 255,
    ]);
    for (let i = 6; i < body.length; i += 9) {
        const r = body[i], g = body[i + 1], b = body[i + 2];
        if (Number(r > 0) + Number(g > 0) + Number(b > 0) !== 1)
            continue;
        const color = palette[r ? 0 : g ? 1 : 2];
        for (let k = 0; k < 3; k++)
            body[i + k] = Math.min(1, (color[k] * (r + g + b)) / 170);
    }
    const mesh = new Mesh();
    mesh.upload(body);
    kit.set("person" + j, mesh);
}
clothes.length = heads.length = 0;
async function loadModel(name) {
    const res = await fetch(new URL("../models/" + name + ".bin", import.meta.url));
    if (!res.ok)
        throw Error("Missing model " + name);
    const bytes = await decodeMesh(await res.arrayBuffer()), vertices = [];
    if (name === "belfry" || name === "gatebell")
        bellMesh(name, bytes);
    if (booths.includes(name))
        marketMesh(bytes, booths.indexOf(name));
    if (name.startsWith("ashlar"))
        wallMesh(Number(name.slice(-1)), bytes);
    const finishesByCorner = finishes(name, bytes);
    const indexed = finishesByCorner
        ? indexMesh(bytes, finishesByCorner)
        : undefined;
    const size = indexed ? indexed.first.length : bytes.byteLength / 12;
    for (let k = 0; k < size; k++) {
        const i = (indexed ? indexed.first[k] : k) * 12;
        for (let j = 0; j < 6; j += 2)
            vertices.push(bytes.getInt16(i + j, true) / 2048);
        for (let j = 6; j < 9; j++)
            vertices.push(bytes.getInt8(i + j) / 127);
        for (let j = 9; j < 12; j++)
            vertices.push(bytes.getUint8(i + j) / 255);
    }
    if (fields.includes(name)) {
        const bed = new Mesh();
        const short = vertices.slice();
        // Compress the final rows away from the drying shelf. Rotate the
        // finished bed normally so the existing four reaping passes still line up.
        for (let i = 0; i < short.length; i += 9)
            short[i + 2] = 0.18 + 0.39 * short[i + 2];
        bed.upload(short);
        kit.set(name + "Short", bed);
    }
    if (name === "arm") {
        const mirror = vertices.slice();
        for (let i = 0; i < mirror.length; i += 9) {
            mirror[i] *= -1;
            mirror[i + 3] *= -1;
        }
        const arm = new Mesh();
        arm.upload(mirror);
        kit.set("mirror", arm);
    }
    if (name === "charterseal") {
        for (const banner of banners) {
            const face = vertices.slice();
            const dye = parseInt(colors[banner].slice(1), 16);
            for (let i = 6; i < face.length; i += 9) {
                if (face[i] !== 0x17 / 255 ||
                    face[i + 1] !== 0x55 / 255 ||
                    face[i + 2] !== 0x5a / 255)
                    continue;
                for (let j = 0; j < 3; j++)
                    face[i + j] = ((dye >> (16 - j * 8)) & 255) / 255;
            }
            const badge = new Mesh();
            badge.indexed(new Float32Array(face), indexed.indices, indexed.tags);
            kit.set(name + banner, badge);
        }
        return;
    }
    if (name === "linenshirt") {
        for (const [j, dye] of dyes.entries()) {
            const cloth = vertices.slice();
            for (let k = 6; k < cloth.length; k += 9) {
                if (cloth[k + 1] || cloth[k + 2])
                    continue;
                const shade = cloth[k] / 170;
                for (let i = 0; i < 3; i++)
                    cloth[k + i] = Math.min(1, ((dye >> (16 - i * 8)) & 255) * shade);
            }
            const mesh = new Mesh();
            mesh.upload(cloth);
            kit.set("linen" + (j + 1), mesh);
        }
        return;
    }
    if (name.startsWith("person")) {
        clothes[Number(name.slice(6))] = vertices;
        return;
    }
    if (name.startsWith("face")) {
        heads[Number(name.slice(4))] = vertices;
        return;
    }
    const mesh = new Mesh();
    mesh.limestone = /^(ashlar|crest|stonegate|rubble|voussoir)/.test(name);
    if (indexed)
        mesh.indexed(new Float32Array(vertices), indexed.indices, indexed.tags);
    else
        mesh.upload(vertices);
    kit.set(name, mesh);
}
function model(name, x, z, angle = 0, limit = 500, cold = false) {
    instances.push({ mesh: kit.get(name), x, z, angle, limit, cold });
    // Both shields hang from the dormer after the slate has gone on.
    if (name === "gate" && limit >= 5.87)
        instances.push({ mesh: kit.get("gatebadge"), x, z, angle, limit: 500 });
}
export function crewIcons() {
    return dyes.map((_, i) => {
        model("person" + i, 0, 0);
        for (const side of [-1, 1])
            model("arm", side * 0.251, 0);
        return portrait(1.095, 1.332, -0.26, 0.11);
    });
}
function hoist(p, preview = false, ropes = true, limit = 500) {
    const { base, axle, mast, arm, wheel, hook, lift, facing, hasLoad } = p;
    function place(name, pos, angle, lift = 0, swing = 0) {
        instances.push({
            mesh: kit.get(name),
            ...pos,
            angle,
            lift,
            swing,
            preview,
            limit,
        });
    }
    place("wheel", axle, base, 1.62, wheel);
    place("quarryarm", mast, arm);
    place("quarryhook", hook, facing, lift + 0.855);
    if (hasLoad)
        place("cutstone", {
            x: hook.x + 0.426 * Math.sin(facing),
            z: hook.z - 0.426 * Math.cos(facing),
        }, facing, lift);
    if (ropes)
        for (const k of [-1, 1]) {
            const x = hook.x + 0.063 * k * Math.cos(arm), z = hook.z + 0.063 * k * Math.sin(arm);
            beam([x, 3.922, z], [
                hook.x + 0.062 * k * Math.cos(facing),
                lift + 1.418,
                hook.z + 0.062 * k * Math.sin(facing),
            ], 0.023, linen);
        }
}
export function buildingIcons() {
    function icon(name, d, height) {
        model(name, 0, 0);
        return portrait(d, height);
    }
    const bannerIcons = banners.map((banner) => {
        model("banner" + banner, 0, 0);
        return portrait(1.58, -0.599, 0.052, 0.018);
    });
    const styles = cottages.map((name) => icon(name, 8.25, 2.45));
    const home = styles[0];
    const crops = fields.map((name) => {
        for (let i = 0; i < 4; i++)
            model(name, 0, 0, (i * Math.PI) / 2);
        return icon("farm", 6.6, 0.52);
    });
    const farm = crops[0];
    for (const tree of stools)
        model(tree.name, tree.x, tree.z);
    model("bundle", 0, 0);
    const wood = icon("wood", 8.1, 2.25);
    hoist(cranePose({ x: 0, z: 0, kind: "quarry", vertical: false }), false, false);
    const quarry = icon("quarry", 8.3, 2.2);
    const stalls = booths.map((name, i) => icon(name, i === 1 || i === 3 ? 8.23 : 7.15, i === 1 || i === 3 ? 2.5 : 1.99));
    const market = stalls[0];
    const hall = icon("hall", 12.85, 4.82);
    const wall = icon("wall2", 6.77, 1.29);
    for (const p of panels({ x: 0, z: 0 }, 0, 0.17))
        model(p.name + "2", p.x, p.z, p.angle);
    const gate = icon("gate", 8.94, 3.02);
    model("gatebell", 0, 0);
    const belfry = icon("belfry", 12.7, 4.38);
    return {
        styles,
        bannerIcons,
        crops,
        stalls,
        belfry,
        home,
        wood,
        quarry,
        farm,
        market,
        hall,
        wall,
        gate,
    };
}
// Tapered and forked river pennant. The stripes bend with the weave.
function riverBanner(x, z, t, angle) {
    const colors = [
        0xf7b64a,
        0x1b5473,
        linen,
        0x177477,
        linen,
        0x1b5473,
        0xf7b64a,
    ];
    function row(u) {
        const ripple = 0.071 * Math.sin(u * 4 * Math.PI);
        return [
            0,
            0.059,
            0.34 + ripple,
            0.427 + ripple,
            0.585 + ripple,
            0.672 + ripple,
            0.94,
            1,
        ].map((v) => {
            const reach = u * (1.82 - 0.52 * (1 - Math.abs(v * 2 - 1)) * u ** 4);
            const wind = reach * 5.4 - t * 4 + x * 0.3 + v * 0.38;
            const wave = u * (0.195 * Math.sin(wind) + 0.089 * Math.cos(0.5 * wind));
            return [
                x + reach * Math.cos(angle) - wave * Math.sin(angle),
                5.565 - 0.91 * v - 0.178 * u + 0.06 * u * Math.sin(wind * 0.64),
                z + reach * Math.sin(angle) + wave * Math.cos(angle),
            ];
        });
    }
    let a = row(0);
    for (let i = 1; i <= 16; i++) {
        const b = row(i / 16);
        for (let k = 0; k < colors.length; k++)
            quad(a[k], a[k + 1], b[k + 1], b[k], colors[k]);
        a = b;
    }
}
function outline(p, c) {
    const a = edge(p) && p.vertical ? 0.38 : 2.94, b = edge(p) && !p.vertical ? 0.38 : 2.94;
    for (const i of [-1, 1]) {
        box(p.x, 0.09, p.z + i * b, a * 2, 0.07, 0.084, c);
        box(p.x + i * a, 0.09, p.z, 0.084, 0.07, b * 2, c);
        box(p.x + i * a, 0, p.z - b, 0.1, 0.65, 0.1, c);
    }
}
// Sawyers bring a bundled load to each marked plot. Build the temporary
// joinery only once. Its pose and the diminishing stock come from the save.
function makeYards() {
    const rope = 0xe7bd7c, sap = 0xdfa66b;
    function save(name) {
        const mesh = new Mesh();
        flush(mesh);
        kit.set(name, mesh);
    }
    for (const c of [linen, 0xe19e2d, 0xb53a26, 0x387f77, 0x7653a4, 0x33c8dc]) {
        box(0, 0, 0, 0.094, 1.68, 0.094, wood);
        cone(0, 1.68, 0, 0.088, 0.133, sap, 7);
        beam([-0.12, 1.53, 0], [0.64, 1.53, 0], 0.06, wood);
        for (let j = 0; j < 6; j++) {
            const p = (i, lower) => [
                0.06 + i * 0.09,
                lower ? 0.94 + Math.abs(i - 3) * 0.064 : 1.535,
                0.061 * Math.sin(1.12 * i),
            ];
            quad(p(j, false), p(j, true), p(j + 1, true), p(j + 1, false), j === 0 || j === 5 ? rope : c);
        }
        save("marker" + c);
    }
}
makeYards();
function yard(s, h, angle) {
    const narrow = edge(h);
    const job = s.workers.find((w) => w.job === h.id && w.phase !== "Clearing");
    const c = Math.cos(angle), d = Math.sin(angle);
    function fit(name, u, v, turn = 0, lift = 0) {
        instances.push({
            mesh: kit.get(name),
            x: h.x + u * c - v * d,
            z: h.z + u * d + v * c,
            angle: angle + turn,
            lift,
            limit: 500,
        });
    }
    if (!h.repair &&
        !h.work &&
        job?.phase !== "Building" &&
        job?.phase !== "Delivering")
        fit("survey" +
            (h.kind === "gate"
                ? "Gate"
                : narrow
                    ? "Line"
                    : h.kind === "farm"
                        ? "Croft"
                        : h.kind === "market"
                            ? "Stall"
                            : h.kind === "hall"
                                ? "Hall"
                                : "Home"), 0, 0);
    if (!h.work) {
        const flag = h.schedule === "Hold"
            ? 0x7653a4
            : !reachable(s, h)
                ? 0xb53a26
                : h.schedule === "Next"
                    ? 0x33c8dc
                    : !job
                        ? linen
                        : job.phase === "Delivering"
                            ? 0x387f77
                            : 0xe19e2d;
        if (!narrow || flag !== linen)
            fit("marker" + flag, narrow ? -2.51 : -1.84, narrow ? 0.54 : 1.75);
    }
    if (!h.work && job?.phase !== "Building" && job?.phase !== "Delivering")
        return;
    const { stock: drop, bays, tiers, gate } = staging(h, job);
    const pct = h.work / duration;
    const stock = job?.phase === "Delivering"
        ? Math.min(3, Math.floor(job.time / 4) + 1)
        : Math.ceil((0.86 - pct) * 3);
    if (stock > 0 && h.upgrade)
        fit("stockstone", drop.x, drop.z);
    else
        for (let i = 0; i < stock; i++)
            fit("worksStock", drop.x, drop.z, (i % 2) * Math.PI, 0.16 * i);
    if (h.kind === "farm" || pct < 0.08 || pct > 0.94)
        return;
    if (h.kind === "home") {
        if (pct > 0.12 && pct < 0.56)
            fit("worksFrame", 0, 0);
        if (pct > 0.31)
            fit("worksTruss" + (h.paint & 3), 0, 0);
    }
    if (gate && (!h.repair || h.fittingGate)) {
        const height = gateFit(h)?.height ?? pct * (h.belfry ? 9.42 : 6.34);
        if (height >= 1.58 && height < 3.43)
            fit("worksRibs", 0, 0);
        if (!h.belfry && !h.masonry && height >= 3.43 && height < 5.87)
            fit("worksRafters", 0, 0);
    }
    for (const bay of bays) {
        for (let j = 0; j <= tiers; j++) {
            const name = j === tiers
                ? gate
                    ? "worksNarrowRail"
                    : "worksRail"
                : gate
                    ? "worksNarrow"
                    : "worksDeck";
            fit(name, bay.x, bay.z, bay.turn, j * deckRise);
        }
    }
}
// Broken timber has an exposed pale core and a torn rim. The damage kit
// is built once in local space so a restored wall keeps the same fracture.
function stormTimber() {
    let key = 3753;
    const roll = () => (key = (Math.imul(key, 1664525) + 1013904223) >>> 0) / 4294967296;
    function save(name) {
        const m = new Mesh();
        flush(m);
        kit.set(name, m);
    }
    function split(a, b, r, col) {
        const f = unit(sub(b, a)), u = unit(cross(f, Math.abs(f[2]) > 0.96 ? [0, 1, 0] : [0, 0, 1])), v = cross(f, u);
        const pt = (at, i, width, len) => at.map((q, j) => q +
            f[j] * len +
            r *
                width *
                (Math.cos((Math.PI * i) / 6) * u[j] +
                    Math.sin((Math.PI * i) / 6) * v[j]));
        const len = Array.from({ length: 12 }, (_, i) => r * (i % 2 ? roll() * 0.29 : roll() * 1.72));
        for (let i = 0; i < 12; i++) {
            const j = (i + 1) % 12;
            const p = pt(b, i, 0.93, len[i]), q = pt(b, j, 0.93, len[j]);
            const l = pt(b, i, 0.54, len[i] * 0.44 - r * 0.33), m = pt(b, j, 0.54, len[j] * 0.44 - r * 0.33);
            quad(pt(a, i, 1, 0), pt(a, j, 1, 0), q, p, col + (i % 3) * 0x080503);
            quad(p, q, m, l, i % 2 ? 0xc58342 : 0xe1ac69);
            tri(l, m, pt(b, 0, 0, -0.42 * r), 0x975328);
            tri(a, pt(a, j, 1, 0), pt(a, i, 1, 0), wood);
        }
    }
    for (let j = -5; j <= 5; j++) {
        const x = j * 0.287, y = 0.52 + 0.54 * roll() + 0.021 * j * j;
        split([x, 0, 0], [x + 0.076 * roll() - 0.038, y, 0.43 * (roll() - 0.5)], 0.158, j % 2 ? 0x7b4124 : 0x924f2d);
    }
    for (const side of [-1, 1]) {
        split([1.76 * side, 1.81, 0.22 * side], [0.69 * side, 1.27, 0.31 * side], 0.103, wood);
        split([-1.76 * side, 0.56, 0.21 * side], [-0.21 * side, 0.28, 0.39 * side], 0.085, dark);
    }
    save("fracture");
    // The upper truss gives way when an oak gate is breached. Leave a split
    // ridge and shards of blue slate visible from above and both approaches.
    for (const side of [-1, 1]) {
        const end = side * 2.64;
        split([end, 5.48, 0], [side * (1.41 + 0.35 * side), 5.02, 0], 0.122, wood);
        for (const face of [-1, 1]) {
            beam([end, 4.31, face * 1.14], [end, 5.48, 0], 0.159, dark);
            split([side * 1.45, 4.4, face * 1.13], [side * 1.45, 4.87, face * 0.57], 0.077, oak);
            split([side * 0.89, 4.37, face * 1.11], [side * 0.72, 4.55, face * 0.86], 0.099, wood);
            for (let i = 0; i < 5; i++) {
                const x = side * (1.747 + i * 0.258);
                beam([x, 4.4, face * 1.204], [x, 4.481 + 0.239 * i + 0.29 * roll(), face * (0.86 - 0.187 * i)], 0.092, 0x234158, 0.279);
                box(side * (1.36 + roll() * 0.78), 0.072 + roll() * 0.062, face * (0.78 + 0.51 * roll()), 0.339, 0.069, 0.271, 0x295169);
            }
        }
    }
    box(0, 4.36, 0, 5.49, 0.081, 1.828, 0x3d2c2b);
    save("fallenRidge");
    // The bell remains in its yoke when the copper spire is torn off.
    // Fold the loose seams in opposite directions and expose the oak ribs.
    for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const foot = (angle) => [
            1.377 * Math.sin(angle),
            7.175,
            1.377 * Math.cos(angle),
        ];
        const tip = (angle, j) => [
            (0.43 + 0.09 * (j % 3)) * Math.sin(angle) + 0.25,
            7.285 + 0.152 * (j % 4) + 0.35 * Math.sin(angle),
            0.67 * Math.cos(angle),
        ];
        split(foot(a), tip(a, i), 0.086, wood);
        const b = a + Math.PI / 4;
        if (i !== 2 && i !== 5) {
            quad(foot(a), foot(b), tip(b, (i + 1) % 8), tip(a, i), i % 2 ? 0x27776a : 0x215452);
            beam(foot(a), tip(a, i), 0.054, 0xc27e34);
        }
    }
    split([0, 7.126, 0], [0.457, 7.86, 0.127], 0.129, dark);
    beam([0.401, 7.672, 0.124], [1.526, 7.13, 0.392], 0.147, 0xaf712e);
    cone(1.514, 7.066, 0.396, 0.152, 0.213, 0xd69345, 8, 0.093);
    save("tornSpire");
    for (const gate of [false, true]) {
        for (const side of [-1, 1]) {
            const root = gate ? 1.89 : 1.63;
            // Stay outside the three navigable cells. The split ends and fallen
            // cross-braces catch the light from a high campaign camera.
            for (const face of [-1, 1]) {
                const base = root * side;
                split([base, 0.605, face * 0.179], [side * (root + 0.33), 0.15, face * 1.45], 0.152, oak);
                split([side * (root + 0.21), 0.115, face * 1.01], [side * (root - 0.201), 0.69, face * 0.737], 0.131, 0x975a30);
                beam([side * (root + 0.35), 0.142, face * 0.26], [side * (root - 0.221), 0.227, face * 1.431], 0.127, 0xdd9a51, 0.113);
                for (let j = 0; j < 4; j++) {
                    const x = side * (root - 0.242 + 0.19 * j);
                    const z = face * (0.802 + 0.63 * roll());
                    beam([x, 0.103, z], [x + 0.265 * side, 0.163 + j * 0.071, z + 0.375 * face], 0.086, j % 2 ? 0xf0c387 : 0x8b4f2c, 0.129);
                }
            }
            if (gate) {
                for (const y of [0.36, 1, 2.61]) {
                    beam([side * 2, y, 0], [side * 1.64, y - 0.123, 0.16], 0.106, 0x353036);
                    box(side * 1.66, y - 0.21, 0.16, 0.092, 0.21, 0.094, 0xa07949);
                }
            }
            else {
                split([side * 1.76, 1.82, 0.221], [side * 1.46, 1.41, 0.47], 0.082, wood);
                split([side * 1.74, 0.58, -0.23], [side * 1.37, 0.47, -0.36], 0.082, wood);
            }
            for (let j = 0; j < 5; j++) {
                const z = gate ? side : j % 2 ? -1 : 1;
                const x = side * (root + roll() * 0.32);
                split([x, 0.084, 0.23 * z], [
                    side * (1.25 + roll() * 0.65),
                    0.085 + roll() * 0.17,
                    (gate ? 0.34 + roll() * 0.34 : 0.47 + roll() * 0.86) * z,
                ], 0.077 + roll() * 0.049, j % 2 ? wood : oak);
            }
            split([root * side, 0, 0], [
                side * (root - 0.17),
                0.47 + roll() * 0.22,
                gate ? 0.31 * side : -0.31,
            ], 0.122, wood);
        }
        // Small chips leave an unobstructed, visibly worn passage in the middle.
        for (let j = 0; j < 65; j++) {
            const x = (j % 2 ? 1 : -1) * (0.28 + Math.sqrt(roll()) * 1.65), z = roll() * 2.14 - 1.07;
            const len = 0.04 + roll() * 0.31, r = 0.014 + roll() * 0.04;
            const p = [x, 0.024, z], q = [x + r, 0.022, z - r], tip = [x + (roll() - 0.5) * 0.37, 0.027, z + len], ridge = [x, 0.025 + r, z - 0.023];
            tri(p, ridge, tip, 0xd6a268);
            tri(q, tip, ridge, 0x8d4e2b);
            tri(p, q, ridge, 0x6a442b);
        }
        save(gate ? "sunderedGate" : "sunderedWall");
    }
    // Expose the broken faces of the limestone blocks. The rubble stays
    // behind the door swing and outside the three path cells on both sides.
    function chip(x, y, z, r, h) {
        const yaw = roll() * Math.PI;
        const low = [], high = [];
        for (let i = 0; i < 6; i++) {
            const a = yaw + ((i + roll() * 0.37) * Math.PI) / 3;
            const u = Math.cos(a) * r, v = Math.sin(a) * r * 0.85;
            low.push([x + u, y, z + v]);
            high.push([x + u * 0.76, y + h * (0.54 + roll() * 0.46), z + v * 0.8]);
        }
        for (let i = 0; i < 6; i++) {
            const j = (i + 1) % 6;
            quad(low[j], low[i], high[i], high[j], i % 2 ? 0x9a7e64 : 0xb79b7f);
            tri(high[j], high[i], [x, y + h, z], 0xf1d8ad);
        }
    }
    for (const face of [-1, 1]) {
        for (const side of [-1, 1]) {
            chip(side * 2.38, 0, face * 1.33, 0.34, 0.36);
            for (let i = 0; i < 5; i++)
                chip(side * (2.01 + 0.19 * i), 0, face * (1.52 + 0.21 * roll()), 0.08 + roll() * 0.1, 0.12);
        }
    }
    save("fallenCaps");
    // At two hits left, the merlons lost from crest3 leave rough stumps.
    // Trace a broad fault across the walk and down each projecting cornice.
    for (const face of [-1, 1]) {
        for (const j of [-2, 1, 3]) {
            chip(j * 0.874 * face, 4.812, face * 0.789, 0.259, 0.14 + 0.18 * roll());
        }
        const line = [
            [0, 4.835, 0],
            [0.24 * face, 4.835, 0.27 * face],
            [-0.06 * face, 4.835, 0.6 * face],
            [0.28 * face, 4.835, 1.124 * face],
            [0.163 * face, 4.647, 1.124 * face],
            [0.331 * face, 4.49, 1.124 * face],
        ];
        // Vary the width of the open joint and taper the broken lip
        // as it reaches the underside of the course.
        const widths = [0.04, 0.09, 0.052, 0.119, 0.045, 0.004];
        const rim = (i, offset) => [
            line[i][0] + widths[i] * offset,
            line[i][1],
            line[i][2] + (i > 2 ? 0.008 * face : 0),
        ];
        for (let i = 1; i < line.length; i++) {
            for (const [a, b, color] of [
                [-0.6, 0.4, 0x392b23],
                [0.4, 0.85, 0xefcb98],
            ])
                quad(rim(i - 1, a), rim(i - 1, b), rim(i, b), rim(i, a), color);
        }
        chip(-0.29 * face, 4.81, 0.67 * face, 0.17, 0.13);
    }
    save("crackedWalk");
    // With one hit left the wall above the arch is gone. Match the 19
    // voussoirs in models/arch.py to the standing piers, dropping the key
    // and exposing fractured tops, while keeping the opening spanned.
    for (let i = 0; i < 19; i++) {
        const a = (i * Math.PI) / 19 + 0.006, b = ((i + 1) * Math.PI) / 19 - 0.006;
        const key = i === 9;
        const drop = key ? 0.217 : i === 8 || i === 10 ? 0.065 : 0;
        const inner = key ? 1.75 : 1.85;
        const outer = key ? 2.396 : 2.17 + 0.25 * roll();
        const at = (angle, radius, z) => [
            radius * Math.cos(angle),
            2.59 + 0.714 * radius * Math.sin(angle) - drop,
            z,
        ];
        const depth = 0.84 + roll() * 0.076;
        const top = outer - roll() * 0.127;
        const points = (z) => [
            at(a, inner, z),
            at(a, outer, z),
            at(b, top, z),
            at(b, inner, z),
        ];
        const f = points(depth), g = points(-depth);
        const tone = key ? 0xb67a3c : i % 2 ? 0xd3b88f : 0xe5cda4;
        quad(f[0], f[1], f[2], f[3], tone);
        quad(g[3], g[2], g[1], g[0], tone);
        for (let j = 0; j < 4; j++) {
            const k = (j + 1) % 4;
            quad(g[j], g[k], f[k], f[j], j === 1 ? 0xdbc29f : 0x705542);
        }
    }
    for (const side of [-1, 1]) {
        const x = 2.48 * side, base = side < 0 ? 3.16 : 3.476;
        box(x, base - 0.02, 0, 1.018, 3.95 - base, 1.54, 0x99826e);
        box(x, 3.921, 0, 1.003, 0.396, 1.56, 0xb29b84);
        for (const face of [-1, 1]) {
            // The ward colours stay on their hooks after the parapet falls.
            const hook = [side * 2.31, 4.37, face * 1.21];
            beam([x, 3.91, face * 0.72], hook, 0.083, 0x62402c);
            beam([x, 4.25, face * 0.72], hook, 0.074, 0x825b39);
            chip(x, 4.308, face * 0.39, 0.467, 0.339);
            chip(side * 2.072, 0, face * 1.274, 0.273, 0.428);
            chip(side * 2.658, 0, face * 1.445, 0.296, 0.315);
            chip(side * 2.374, 0.203, face * 1.361, 0.243, 0.343);
        }
    }
    save("splitArch");
    kit.get("splitArch").limestone = true;
}
stormTimber();
// Track short-lived fragments by site object. Loading a snapshot creates
// new objects and must never replay an old storm.
const strikes = new WeakMap();
function storm(h, angle, t) {
    let strike = strikes.get(h);
    if (!strike) {
        strike = { hp: h.hp, at: -10, from: Number(h.open === true) };
        strikes.set(h, strike);
    }
    if (h.hp !== strike.hp) {
        strike.at = h.hp < strike.hp ? t : -10;
        strike.hp = h.hp;
    }
    if (h.kind === "gate" && h.hp)
        strike.from = opening(h);
    if (h.hp === (h.masonry ? 3 : 2))
        return;
    if (h.kind === "gate" && h.masonry) {
        model("fallenCaps", h.x, h.z, angle);
        if (h.hp === 2)
            model("crackedWalk", h.x, h.z, angle);
    }
    if (h.hp === 0 && (!h.masonry || h.kind === "gate"))
        model(h.kind === "gate" ? "sunderedGate" : "sunderedWall", h.x, h.z, angle);
    else if (h.kind === "wall" && !h.masonry) {
        model("fracture", h.x, h.z, angle);
    }
    if (h.kind === "gate" && !h.hp && !h.masonry)
        model(h.belfry ? "tornSpire" : "fallenRidge", h.x, h.z, angle);
    const time = t - strike.at;
    const c = Math.cos(angle), s = Math.sin(angle);
    if (h.kind === "gate" && !h.hp && !h.masonry) {
        for (const pose of fallenLeaves(h, angle, strike.from, time))
            instances.push({ mesh: kit.get("leaf0"), ...pose, limit: 500 });
    }
    if (h.kind === "gate" && h.masonry && !h.hp) {
        for (const p of fallenArch(time)) {
            instances.push({
                mesh: kit.get("voussoir"),
                x: h.x + p.u * c - p.v * s,
                z: h.z + p.u * s + p.v * c,
                lift: p.lift,
                angle: angle + p.angle,
                swing: p.swing,
                limit: 500,
            });
        }
    }
    if (time > 1.65)
        return;
    // A concentrated puff at axe height, then two lower banks from the
    // debris landing on either shoulder. Fade in real time even at 6×.
    for (let i = 0; i < (h.hp ? 6 : 15); i++) {
        const age = (time - (i % 3) * 0.047 - (i > 5 ? 0.201 : 0)) / (h.hp ? 0.85 : 1.34);
        if (age <= 0 || age >= 1)
            continue;
        const n = h.id * 17 + i * 2.41;
        const u = (i > 5 ? 1.39 : 0.686) * Math.cos(n) * (1 + age * 0.64);
        const v = Math.sin(n) * (0.537 + age * 2.3);
        const y = (i > 5 ? 0.244 : 1.019) + age * (1.72 + 0.61 * Math.cos(n * 3));
        dustPuff(h.x + u * c - v * s, y, h.z + u * s + v * c, 0.47 + age * 1.431, age, 0.729, n);
    }
    for (let i = 0; i < 29; i++) {
        const id = i + 31 * h.id + 19 * h.hp;
        const dt = time - (i % 5) * 0.018;
        if (dt <= 0)
            continue;
        const a = Math.sin(id * 5.3);
        const height = (h.masonry && h.kind === "gate"
            ? h.hp
                ? 4.92
                : 3.43
            : h.hp
                ? 1.94
                : 0.94) +
            dt * (3.35 + a * 2.31) -
            4.905 * dt * dt;
        if (height < 0.11)
            continue;
        const u = 1.34 * Math.cos(id * 1.37) + dt * a, v = dt * Math.sin(id * 2.17) * 2.589;
        const p = [h.x + u * c - v * s, height, h.z + u * s + v * c];
        const spin = 10 * dt + id, r = h.masonry ? 0.163 + 0.072 * a : 0.299 + 0.155 * a;
        const q = [
            p[0] + r * Math.cos(spin),
            height + r * Math.sin(spin),
            p[2] + r * Math.sin(id),
        ];
        beam(p, q, (h.masonry ? 0.115 : 0.059) + 0.022 * (i % 3), h.masonry ? 0xb8a88e : i % 2 ? 0xf6c77a : oak, h.masonry ? 0.135 : 0.071);
    }
}
// Brass-and-copper bracket lantern, origin at the burning wick.
// Both hands follow the willow sieve. The grain leaves it on the upstroke
// then falls back into the bowl as the miller draws it in to catch.
function sift(now, id) {
    const t = (now / 20 + id * .67) % 1.61;
    const lift = .089 * Math.exp(-((t - .31) ** 2) / .012) -
        .088 * Math.exp(-((t - .115) ** 2) / .008) -
        .044 * Math.exp(-((t - .728) ** 2) / .018);
    const drift = Math.sin(t * 11.708) * .019;
    return { x: drift, y: .936 + lift, z: .302 + .028 * Math.sin(t * 7.805), t };
}
function winnow(at, tray, close) {
    const { x, y, z, t } = tray;
    const rim = (i, r, h) => at(x + Math.sin(i * Math.PI / 7) * r, y + h, z + Math.cos(i * Math.PI / 7) * r * .78);
    const centre = at(x, y + .018, z);
    for (let i = 0; i < 14; i++) {
        const a = rim(i, .212, -.068), b = rim(i + 1, .212, -.068);
        const c = rim(i, .275, .033), d = rim(i + 1, .275, .033);
        quad(a, b, d, c, i % 2 ? 0xaf6026 : 0xe29241);
        tri(at(x, y - .067, z), b, a, 0x77452d);
        tri(centre, c, d, i % 2 ? 0xf7ba37 : 0xffd95a);
        if (close)
            quad(c, d, rim(i + 1, .278, .055), rim(i, .278, .055), 0x63341e);
    }
    if (!close)
        return;
    for (let i = 0; i < 24; i++) {
        const f = t - .26 - .003 * (i % 6), air = .41 + .023 * (i % 5);
        if (f < 0 || f >= air)
            continue;
        const a = i * 2.399, r = .037 * Math.sqrt(i + 1), u = x + Math.sin(a) * r;
        const v = z + Math.cos(a) * r * .78 + .34 * f * (air - f);
        const h = 1.038 - f * .247 + 4.905 * f * (air - f);
        const c = i % 3 ? 0xffdd84 : 0xfca329;
        const l = at(u - .016, h - .005, v), q = at(u + .016, h, v);
        tri(l, q, at(u, h + .022, v - .01), c);
        tri(q, l, at(u, h + .008, v + .022), c);
    }
}
function lantern() {
    const bronze = 0x735029;
    beam([0, 0.277, -0.38], [0, 0.277, 0.04], 0.049, bronze);
    beam([0, 0.134, -0.32], [0, 0.28, -0.13], 0.031, bronze);
    cone(0, 0.185, 0, 0.035, 0.12, bronze, 7, 0.033);
    cone(0, 0.112, 0, 0.184, 0.113, 0x305255, 6, 0.038);
    cone(0, -0.124, 0, 0.099, 0.244, 0x1ffbb60, 6, 0.131);
    cone(0, -0.161, 0, 0.084, 0.054, bronze, 6, 0.145);
    cone(0, -0.21, 0, 0.026, 0.07, bronze, 6, 0.067);
    for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        beam([Math.sin(a) * 0.105, -0.12, Math.cos(a) * 0.105], [Math.sin(a) * 0.141, 0.122, Math.cos(a) * 0.141], 0.019, bronze);
    }
    const m = new Mesh();
    flush(m);
    kit.set("lantern", m);
}
lantern();
// Hewn lengths bundled with two turns of rope. Cut ends keep the sapwood
// visible even when viewed along the load from a side street.
for (let count = 1; count <= 3; count++) {
    for (let j = 0; j < count; j++) {
        const y = 0.898 + 0.133 * j, z = 0.434 + j * 0.009;
        const crossSection = [
            [-0.067, -0.043],
            [-0.042, -0.061],
            [0.049, -0.061],
            [0.066, -0.037],
            [0.066, 0.041],
            [0.047, 0.062],
            [-0.046, 0.062],
            [-0.067, 0.043],
        ];
        for (const side of [-1, 1]) {
            const end = side * [0.751, 0.815, 0.697][j];
            const p = (i, r = 1, off = 0) => {
                const [h, d] = crossSection[i % 8];
                return [end + off * side + h * 0.12 * j, y + h * r, z + d * r];
            };
            for (let i = 0; i < 8; i++) {
                quad(p(i), p(i + 1), p(i + 1, 0.64, 0.003), p(i, 0.64, 0.003), 0xdfab6c);
                tri(p(i, 0.64, 0.003), p(i + 1, 0.64, 0.003), [end + side * 0.005, y, z], 0xc2834c);
                if (side === 1) {
                    const start = (k) => {
                        const [x, u, v] = p(k);
                        return [x - end * 2, u, v];
                    };
                    quad(start(i), p(i), p(i + 1), start(i + 1), [0x975028, 0xae6439, 0x723927][j] + (i % 3) * 0x090602);
                }
            }
        }
    }
    for (const side of [-1, 1])
        for (const band of [-1, 1]) {
            const x = 0.475 * side + 0.015 * band, top = 0.843 + 0.133 * count;
            const rope = band === 1 ? 0xe4bb77 : 0xa78050;
            for (const k of [-1, 1])
                beam([x, 0.828, 0.434 + 0.074 * k], [x, top, 0.434 + 0.074 * k + 0.009 * (count - 1)], 0.028, rope);
            for (const y of [0.828, top])
                beam([x, y, 0.356], [x, y, 0.518 + 0.009 * (count - 1)], 0.028, rope);
        }
    const load = new Mesh();
    flush(load);
    kit.set("load" + count, load);
}
{
    const mallet = new Mesh();
    beam([0, 0, -0.096], [0, 0, 0.255], 0.037, oak);
    beam([0, -0.094, 0.23], [0, 0.094, 0.23], 0.112, wood);
    for (const side of [-1, 1])
        beam([0, 0.066 * side, 0.23], [0, 0.084 * side, 0.23], 0.116, 0x99704b);
    flush(mallet);
    kit.set("mallet", mallet);
}
const wheels = new Wheels();
const faces = new Map();
let leadRope;
export const facingYaw = (id) => -(faces.get(id) ?? 0);
const walks = new Map();
let lastWorld;
export const guide = new Mesh();
let lastGuide = null;
function disk(p, r, color) {
    const at = (i) => [
        p.x + r * Math.sin((i * Math.PI) / 8),
        0,
        p.z + r * Math.cos((i * Math.PI) / 8),
    ];
    for (let i = 0; i < 16; i++)
        tri([p.x, 0, p.z], at(i), at(i + 1), color);
}
let lastStreet;
function drawStreet({ cells, stops, shared, plazas, spine, returns, narrow, }) {
    const dark = 0x103335;
    const filled = spine;
    for (const outline of [true, false]) {
        for (const points of [cells, shared]) {
            const color = outline ? dark : points === cells ? 0xffc445 : 0x55ffcf;
            for (const p of points) {
                const { x, z } = p;
                const k = x + z * 64;
                if (!spine.has(k)) {
                    disk(p, outline ? 0.165 : 0.108, color);
                    continue;
                }
                const r = outline ? 0.24 : 0.15;
                const at = (dx, dz) => [x + dx, 0, z + dz];
                const end = outline ? 0.59 : 0.5;
                const a = filled.has(k - 1) ? -end : -r, b = filled.has(k + 1) ? end : r;
                const c = filled.has(k - 64) ? -end : -r, d = filled.has(k + 64) ? end : r;
                quad(at(a, -r), at(b, -r), at(b, r), at(a, r), color);
                quad(at(-r, c), at(r, c), at(r, d), at(-r, d), color);
            }
        }
    }
    for (const path of returns)
        for (let i = 2; i < path.length - 1; i += 4) {
            const { x, z } = path[i], dx = x - path[i - 1].x, dz = z - path[i - 1].z;
            const point = (u, v) => [
                x + dx * u - dz * v,
                0,
                z + dz * u + dx * v,
            ];
            for (const border of [true, false]) {
                const r = border ? 0.51 : 0.37;
                quad(point(r, 0), point(-r, -r), point(-r * 0.35, 0), point(-r, r), border ? dark : 0xfffadb);
            }
        }
    for (const p of narrow) {
        disk(p, 0.39, dark);
        disk(p, 0.289, 0xff734a);
    }
    for (const p of plazas)
        for (const thick of [true, false]) {
            const w = thick ? 0.17 : 0.092;
            const at = (i, d) => [
                p.x + Math.cos((i * Math.PI) / 20) * (2.32 + d),
                0,
                p.z + Math.sin((i * Math.PI) / 20) * (2.32 + d),
            ];
            for (let i = 0; i < 40; i++)
                quad(at(i, -w), at(i, w), at(i + 1, w), at(i + 1, -w), thick ? dark : 0xffe985);
        }
    for (const p of stops) {
        disk(p, 0.52, dark);
        disk(p, 0.38, 0xffffd3);
        disk(p, 0.2, dark);
    }
    const head = stops.at(-1);
    disk(head, 0.77, dark);
    disk(head, 0.62, 0xffc445);
    disk(head, 0.42, dark);
    disk(head, 0.26, 0xffffd3);
}
function drawPassage(path, alt = false) {
    for (const darkEdge of [true, false]) {
        const color = darkEdge ? 0x113035 : alt ? 0xffbd49 : 0x50ffda;
        const r = darkEdge ? 0.092 : 0.053;
        for (let j = 1; j < path.length; j++) {
            const p = path[j], a = path[j - 1];
            const along = (f, k) => [
                a.x + (p.x - a.x) * f + (p.z - a.z) * k,
                0.13,
                a.z + (p.z - a.z) * f - (p.x - a.x) * k,
            ];
            const t = (darkEdge ? 0.085 : 0.123) + (alt ? 0.12 : 0);
            quad(along(t, r), along(t, -r), along(1 - t, -r), along(1 - t, r), color);
        }
        for (const p of [path[0], path.at(-1)]) {
            const radius = darkEdge ? 0.269 : 0.196;
            const rim = (i) => [
                p.x + radius * Math.cos((i * Math.PI) / 8),
                0.13,
                p.z + radius * Math.sin((i * Math.PI) / 8),
            ];
            for (let i = 0; i < 16; i++)
                tri([p.x, 0.13, p.z], rim(i), rim(i + 1), color);
        }
    }
}
let lastGate;
function drawGateChange(change) {
    if (change.closing && change.detour)
        drawPassage(change.detour, true);
    // Four corners recall a plot boundary, leaving the building visible.
    for (const site of change.sites) {
        const r = edge(site) ? 0.73 : 2.32;
        for (const i of [-1, 1])
            for (const j of [-1, 1]) {
                for (const dark of [true, false]) {
                    const c = dark ? 0x162328 : change.closing ? 0xff7960 : 0x51ffd2;
                    const width = dark ? 0.146 : 0.083;
                    const len = r * (dark ? 0.45 : 0.42);
                    const at = (u, v) => [
                        site.x + i * (r - u),
                        0.15,
                        site.z + j * (r - v),
                    ];
                    quad(at(-width, -width), at(len, -width), at(len, width), at(-width, width), c);
                    quad(at(-width, width), at(width, width), at(width, len), at(-width, len), c);
                }
            }
    }
}
// Draw the planning guides last. The same ground positions feed pick(), so
// a post stays tappable under a tower even when the camera is tilted.
function drawTrace(trace, s) {
    const { nodes, sections } = trace.draft;
    const dark = 0x143734, teal = 0x55ffcf, gold = 0xffc944;
    for (const outline of [true, false]) {
        for (const h of sections) {
            const w = outline ? 0.174 : 0.104;
            const corner = (a, b) => [
                h.x + (h.vertical ? b : a),
                0,
                h.z + (h.vertical ? a : b),
            ];
            const c = outline
                ? dark
                : h.reused
                    ? 0xc5c9bc
                    : h.kind === "gate"
                        ? gold
                        : teal;
            quad(corner(-3, w), corner(-3, -w), corner(3, -w), corner(3, w), c);
        }
    }
    if (!trace.gates) {
        for (const post of surveyPosts(s)) {
            const i = nodes.findIndex((a) => a.x === post.x && a.z === post.z);
            const end = i >= 0 && (i === 0 || i === nodes.length - 1);
            disk(post, end ? 0.59 : 0.395, dark);
            disk(post, end ? 0.45 : 0.253, i === 0 ? gold : i !== -1 ? teal : 0xfff4d8);
            if (i === 0 && !closed(trace.draft))
                disk(post, 0.225, dark);
        }
    }
    for (const h of sections) {
        if (!trace.gates && h.kind !== "gate")
            continue;
        const color = h.reused ? 0xc5c9bc : h.kind === "gate" ? gold : teal;
        disk(h, h.kind === "gate" ? 0.94 : 0.58, dark);
        disk(h, h.kind === "gate" ? 0.775 : 0.43, color);
        if (h.kind === "gate") {
            const at = (x, z) => [
                h.x + x * 1.72,
                0,
                h.z + z * 1.72,
            ];
            quad(at(-0.18, 0.31), at(-0.18, -0.14), at(0.18, -0.14), at(0.18, 0.31), dark);
            tri(at(-0.18, -0.14), at(0, -0.28), at(0.18, -0.14), dark);
        }
        else
            disk(h, 0.24, dark);
    }
}
let lastLayout;
function drawLayout(s, plans, cut) {
    // Retain the same visual targets when the camera is high or the sun sets.
    const bar = (x, z, w, h, c) => {
        quad([x - w, 0, z - h], [x + w, 0, z - h], [x + w, 0, z + h], [x - w, 0, z + h], c);
    };
    const sites = banks.flatMap((b) => openBank(s, b) ? villagePlots(s, b) : []);
    for (let x = -18; x <= 18; x += 6)
        for (let z = -6; z <= 18; z += 6)
            sites.push({ x, z });
    for (const { x, z } of sites) {
        const here = (h) => x === h.x && z === h.z;
        if (s.sites.some(here))
            continue;
        const filled = plans.some(here);
        const color = cut.some(here) ? 0xff6753 : filled ? 0x59ffdc : 0xffedbf;
        for (const outline of [true, false]) {
            const r = outline ? 0.168 : 0.085;
            const tone = outline ? 0x173534 : color;
            if (!filled) {
                bar(x, z, 0.66, r, tone);
                bar(x, z, r, 0.66, tone);
            }
            else
                for (const i of [-1, 1])
                    for (const j of [-1, 1]) {
                        bar(x + 2.06 * i, z + 2.46 * j, 0.4 + r, r, tone);
                        bar(x + 2.46 * i, z + 2.06 * j, r, 0.4 + r, tone);
                    }
        }
    }
    for (const p of plans)
        if (edge(p)) {
            const color = cut.some((h) => h.x === p.x && h.z === p.z)
                ? 0xff6753
                : p.kind === "gate"
                    ? 0xffc256
                    : 0x63ffde;
            const size = p.kind === "gate" ? 1.06 : 0.54;
            for (const outline of [true, false]) {
                const t = (outline ? 0.21 : 0.105) * (p.kind === "gate" ? 2 : 1);
                bar(p.x, p.z, p.vertical ? t : size, p.vertical ? size : t, outline ? 0x153734 : color);
            }
        }
}
let lastTrace;
let editingGates = false;
let corners = [];
let cornerRevision = -1;
export function animate(s, t, plans, valid, selected, paving, passage = null, lit = false, people = [], follow = 0, subtick = 0, trace, cut, street, gateChange, hidden, opacity, routeView = false, cargoTick, crossing, page) {
    if (lastWorld !== s) {
        raiderPoses.clear();
        faces.clear();
        walks.clear();
        wheels.clear();
        ponyMotion.reset();
        cornerRevision = -1;
        lastWorld = s;
    }
    if (lastGate !== gateChange ||
        lastStreet !== street ||
        lastLayout !== cut ||
        lastGuide !== passage ||
        lastTrace !== trace?.draft ||
        editingGates !== !!trace?.gates) {
        lastLayout = cut;
        lastStreet = street;
        if (street)
            drawStreet(street);
        else if (cut)
            drawLayout(s, plans, cut);
        else if (trace)
            drawTrace(trace, s);
        else {
            if (gateChange)
                drawGateChange(gateChange);
            if (passage)
                drawPassage(passage);
        }
        lastGate = gateChange;
        lastTrace = trace?.draft;
        editingGates = !!trace?.gates;
        flush(guide);
        lastGuide = passage;
    }
    instances.length = 0;
    for (const c of s.crossings ?? []) {
        drawCrossing(c.x, constructionStage(c.x, c.work), t);
        if (s.frost && c.work === spanLength)
            drawCover(c.x, roofAt(s, c.x)?.work ?? 0, icySpan(s) === c.x);
    }
    for (const b of banks) {
        const grove = clearing(s, b);
        drawWildwood(b.center, grove
            ? Math.min(1, (grove.work + (grove.work ? subtick : 0)) / clearingWork)
            : 0, t);
    }
    uplands(s, subtick);
    if (linkedBanks(s))
        drawWaystone(t);
    if (s.frost?.lanterns === 7)
        for (const side of [1, 2]) {
            const camp = passScenery(s, side);
            if (!camp)
                continue;
            const { x, z, bx, y, active, alight } = camp;
            if (alight) {
                // The basket holds coals all year. Taller flames lean with the wind.
                cone(bx, y + 2.78, z, .55, .56, 0x1ff8431, 10, .46);
                for (let k = 0; k < 6; k++) {
                    const phase = k * 7.371 + t * 5.48;
                    const a = bx + .28 * Math.cos(5 * k) + .09 * Math.sin(phase), b = z + .268 * Math.sin(5 * k);
                    cone(a, y + 3.03, b, .233, 1.12 + .406 * Math.cos(phase * .94), k % 2 ? 0x1ffe877 : 0x1ff9530, 5);
                    const age = (phase * .156) % 1;
                    cone(a + age * .49, y + 3.94 + age * 1.51, b, .042 * (1 - age), .11, 0x1ffcc46, 4);
                }
            }
            if (active) {
                for (const k of [-1, 1]) {
                    cone(x + 1.25 * k, y + 4.18, z, .139, .405, 0xfac554, 6);
                    cone(x + 1.89 * k, y + 1.52, z + 1.34, .117, .28, 0x1ffc25e, 6, .117);
                }
                const r = s.frost.refuge;
                const kettle = z + .536;
                cone(x, y + .685, kettle, .161, .182, 0x403636, 10, .227);
                cone(x, y + .859, kettle, .228, .072, 0x603d2b, 10, .199);
                const meal = atTable(s);
                const hot = meal ?? r.cache > 0;
                cone(x, y + .931, kettle, .21, .027, hot ? 0xe49234 : 0x2c1e19, 10, .21);
                for (const k of [-1, 1]) {
                    cone(x + .424 * k, y + .682, kettle, .126, .12, 0x854a26, 8, .168);
                    cone(x + .424 * k, y + .804, kettle, .168, .021, linen, 8, .17);
                    cone(x + .424 * k, y + .823, kettle, .135, .009, meal ? 0xf6aa42 : 0x88614b, 8, .138);
                }
                // Pale canvas sacks leave the deck at the same bell as the food.
                for (let j = 0; j < r.cache; j++) {
                    const a = x + (j ? 1 : -1) * 1.79, b = z - .67;
                    cone(a, y, b, .213, .32, 0xad7240, 9, .296);
                    cone(a, y + .32, b, .296, .21, linen, 9, .093);
                    cone(a, y + .53, b, .086, .116, 0x9a5126, 8, .139);
                }
                if (Math.hypot(x - cam.x, z - cam.z) < cam.dist + 15) {
                    const elapsed = winterAge(s) + (s.frost.outcome ? 0 : subtick);
                    broth([8, 16], () => ({ x, z }), y, t, 0, meal === false, k => traveller(side, k, elapsed));
                }
            }
            else {
                // Unfurl the tent on the cleared shelf once the player sponsors it.
                for (const k of [-1, 1]) {
                    const a = x + 1.79 * k;
                    beam([a, y - 1.4, z], [a, y + 1.26, z], .15, wood);
                    cone(a, y + 1.25, z, .16, .19, 0xffaf46, 7);
                    box(a - .49, y + .66, z, .98, .37, .12, 0xaf5b2c);
                    box(a - .45, y + .81, z + .063, .89, .065, .02, linen);
                }
            }
        }
    const north = s.riverRoad;
    if (north && north.work < roadWork) {
        const end = roadFront(north);
        const direction = roadStep(north);
        for (let x = north.from; x !== end; x += direction) {
            for (let i = -1; i <= 1; i++)
                box(x + direction * 0.5, 0.03, -44 + i * 0.38, 0.98, 0.075, 0.35, i ? 0x987958 : 0xc5a982);
        }
    }
    if (crossing && page === "road") {
        for (let x = 2; x <= 16; x++) {
            if (north && (x - roadFront(north)) * roadStep(north) < 0)
                continue;
            box(x, 0.11, -44, 0.65, 0.053, 0.23, 0x1ffcd60);
        }
    }
    if (crossing && page === "bridge") {
        const project = s.crossings?.find((c) => c.x === crossing.x);
        if (!project)
            drawCrossing(crossing.x, 0, t);
        // Gold dotted line is the proposal. Completed boards take its place.
        const x = crossing.x;
        for (let z = -43; z < -10 - (project?.work ?? 0) / 5; z += 2) {
            const y = footHeight(x, z) + 0.42;
            box(x, y, z, 0.46, 0.07, 1.24, 0x1ffcd60);
        }
    }
    if (crossing && page !== "lodge") {
        for (const p of page === "land"
            ? newPlots(crossing)
            : villagePlots(s, crossing)) {
            if (s.sites.some((h) => h.x === p.x && h.z === p.z))
                continue;
            for (const sign of [-1, 1]) {
                box(p.x + sign * 2.65, 0.093, p.z, 0.11, 0.07, 5.3, 0x1fbd381);
                box(p.x, 0.093, p.z + sign * 2.65, 5.3, 0.07, 0.11, 0x1fbd381);
            }
        }
    }
    const voyage = s.siege?.tide;
    if (voyage?.launched)
        drawFerry((s.tick - voyage.launched + subtick) / 20, t, voyage.passengers.length, s.workers.length, kit, firstHead);
    if (s.frost)
        drawGrainTrader(winterAge(s) + subtick, s, t, kit);
    if (cornerRevision !== s.revision) {
        corners = lookouts(s).map((p) => ({
            ...p,
            lit: lookoutLit(s, p),
            supports: s.sites
                .filter((h) => edge(h) && (h.vertical
                ? p.x === h.x && Math.abs(p.z - h.z) === 3
                : p.z === h.z && Math.abs(p.x - h.x) === 3))
                .map((h) => h.id),
        }));
        cornerRevision = s.revision;
    }
    for (const post of corners) {
        const { x, z, stone, courses, lit: powered } = post;
        // A lookout spans several plots. When its entire supporting
        // junction fades out, do not leave a tower across the lens.
        let dissolve = 0;
        // A receipt holds the camera after the worker marker has cleared.
        if (opacity?.size && post.supports.length) {
            dissolve = 1;
            for (const id of post.supports)
                dissolve = Math.min(dissolve, 1 - (opacity.get(id) ?? 1));
            if (dissolve >= 1)
                continue;
        }
        if (stone && dissolve < 0.5) {
            // Two tapered tails share a wind direction, with a slower wave at the hoist.
            const fabric = (q, v) => pennant(post, powered, t, q, v);
            for (let i = 0; i < 14; i++)
                for (let j = 0; j < 6; j++) {
                    const a = i / 14, b = (i + 1) / 14, c = j / 6, d = (j + 1) / 6;
                    quad(fabric(a, c), fabric(a, d), fabric(b, d), fabric(b, c), i === 0 ||
                        j === 0 ||
                        j === 5 ||
                        i === 3 + Math.min(j, 5 - j) ||
                        i === 7 - Math.min(j, 5 - j)
                        ? powered
                            ? 0xf4c455
                            : 0xffd699
                        : powered
                            ? 0x087973
                            : 0xb6241d);
                }
        }
        model("watch" + courses, x, z, 0, 500, !powered);
        if (dissolve)
            instances.at(-1).dissolve = dissolve;
        instances.push({
            mesh: kit.get(stone ? "watchstone" : "watchwood"),
            x,
            z,
            angle: 0,
            lift: courses * 0.335,
            dissolve,
            cold: !powered,
            galleryY: powered ? courses * 0.335 + (stone ? 0.802 : 1.349) : 0,
            limit: 500,
        });
    }
    const sales = new Map();
    const visitor = s.workers.find((w) => w.phase === "At the tollhouse");
    const order = visitor ? (visitor.time + subtick) / 36 : 0;
    const weigh = Math.sin(Math.PI * order);
    const tilt = 0.119 * weigh * Math.sin(order * Math.PI * 3);
    const officeZ = toll.z - 1;
    model("span", toll.x, -21);
    for (const side of [-1, 1])
        for (let z = -10; z >= -30; z -= 4)
            for (const name of ["pier", "lampstand"])
                instances.push({
                    mesh: kit.get(name),
                    x: toll.x + side * 1.41,
                    z,
                    angle: 0,
                    lift: deck(z),
                    limit: 500,
                });
    model("tollhouse", toll.x, officeZ);
    const hall = { angle: Math.PI / 2, lift: depot.y, limit: 500 };
    instances.push({ ...hall, mesh: kit.get("depot"), x: depot.x, z: depot.z });
    const sliders = receiving(s.tick + subtick, s.freight);
    for (const side of [-1, 1])
        instances.push({
            ...hall,
            mesh: kit.get("barnslider"),
            x: depot.door,
            z: depot.z + side * (0.699 + 1.39 * sliders),
        });
    for (const load of s.freight) {
        const { bed, driver, distance, angle, pitch, dissolve } = freightPose(s.tick + subtick - load.tick);
        const cycle = (distance * Math.PI) / (2 * strideLength);
        const pose = walkPose(cycle, 1);
        const cart = {
            x: bed.x,
            focus: load.tick === cargoTick,
            z: bed.z,
            lift: bed.y,
            angle,
            pivot: 0.322,
            swing: pitch - pose.lift,
            limit: 500,
            dissolve,
        };
        instances.push({ ...cart, mesh: kit.get("cartbed") }, { ...cart, mesh: kit.get(load.bread ? "cartbread" : "cartgrain") }, { ...cart, mesh: kit.get("cartwheels"), swing: distance / 0.322 });
        const body = {
            x: driver.x,
            focus: load.tick === cargoTick,
            z: driver.z,
            lift: driver.y + pose.lift,
            angle,
            limit: 500,
            dissolve,
        };
        instances.push({
            ...body,
            mesh: kit.get("carrier"),
            pivot: 0.648,
            swing: 0.18 + 0.021 * Math.sin(cycle * 2),
            coat: [-Math.sin(pose.left.hip), -Math.sin(pose.right.hip), 1, 0, 0, 0],
        });
        for (const side of [-1, 1]) {
            const leg = side === 1 ? pose.right : pose.left;
            const offset = (width) => ({
                ...body,
                x: driver.x + side * width * Math.cos(angle),
                z: driver.z + side * width * Math.sin(angle),
            });
            instances.push({
                ...offset(0.109),
                mesh: kit.get("leg"),
                pivot: 0.59,
                swing: leg.hip,
                hinge: 0.324,
                bend: leg.knee,
            }, {
                ...offset(0.251),
                mesh: kit.get(side === 1 ? "mirror" : "arm"),
                pivot: 0.998,
                swing: 0.41,
                hinge: 0.786,
                bend: -0.26,
            });
        }
    }
    const scaleX = toll.x - 0.942, scaleZ = officeZ + 0.093;
    beam([scaleX - 0.386, 1.94 - tilt, scaleZ], [scaleX + 0.386, 1.94 + tilt, scaleZ], 0.031, 0xc98530);
    for (const k of [-1, 1]) {
        instances.push({
            mesh: kit.get("weighpan"),
            x: scaleX + 0.37 * k,
            z: scaleZ,
            angle: 0,
            lift: 1.525 + tilt * k,
            limit: 500,
        });
    }
    const clerkX = toll.x + 0.078;
    for (const [name, x, swing, pivot, hinge, bend] of [
        ["tollkeeper", 0, 0, 0, 0, 0],
        ["arm", -0.251, -1.11 - 0.31 * weigh, 0.998, 0.786, -0.542 - 0.38 * weigh],
        ["mirror", 0.251, -1.27 + 0.066 * Math.sin(t * 2), 0.998, 0.786, -0.681],
        ["leg", -0.12, 0, 0, 0, 0],
        ["leg", 0.12, 0, 0, 0, 0],
    ])
        instances.push({
            mesh: kit.get(name),
            x: clerkX + x,
            z: officeZ - 0.669,
            angle: 0,
            lift: 0.294,
            swing,
            pivot,
            hinge,
            bend,
            limit: 500,
        });
    const pitch = cameraPitch();
    for (const light of lamps(s))
        if (light.post) {
            const fade = lanternFade(light, cam, pitch, innerWidth / innerHeight);
            if (fade >= 1)
                continue;
            model("streetlamp", light.post.x, light.post.z, light.angle);
            if (fade > 0)
                instances.at(-1).dissolve = fade;
        }
        else if (light.hanging && !(light.site && hidden?.has(light.site)))
            instances.push({
                mesh: kit.get("lantern"),
                x: light.x,
                z: light.z,
                angle: light.angle,
                lift: light.y,
                limit: 500,
            });
    if (s.crossings?.length)
        for (const bank of banks) {
            const h = signalPost(s, bank);
            if (!h || hidden?.has(h.id) || (opacity?.get(h.id) ?? 1) < .55)
                continue;
            const { x, z } = h.lodge ? yardPoint(h, -1.28, 0) : h;
            const ridge = h.kind === "gate" ? (h.masonry ? 4.95 : 5.71) : houses[h.paint & 3].ridge;
            bankPennon(x, ridge + (h.lodge ? 1.82 : 0), z, bank.trade === "farm", t);
        }
    for (const flag of heraldry.read(s)) {
        const h = flag.gate;
        if (hidden?.has(h.id) || (!complete(h) && !h.repair))
            continue;
        for (const side of [-1, 1]) {
            const pose = crossbar(flag, side);
            instances.push({
                ...pose,
                mesh: kit.get("banner" + (flag.active ? flag.banner : "Bound")),
                limit: 500,
                dissolve: 1 - (opacity?.get(h.id) ?? 1),
                swing: flag.active
                    ? -0.048 -
                        0.055 * Math.sin(2.3 * t + h.id + 0.31 * side) -
                        0.017 * Math.sin(5.6 * t + h.z)
                    : 0,
            });
        }
    }
    let fieldIndex = 0;
    for (const h of s.sites) {
        const roost = h.kind === "farm" && roostAt(fieldIndex++);
        const visible = opacity?.get(h.id) ?? 1;
        if (visible === 0 || (!opacity && hidden?.has(h.id)))
            continue;
        const begin = instances.length, geometry = data.length;
        const finishPlot = () => {
            if (visible < 1) {
                for (let i = begin; i < instances.length; i++)
                    instances[i].dissolve = 1 - visible;
                if (visible <= 0.5)
                    data.length = geometry;
            }
        };
        const { x, z } = h;
        const conversion = gateFit(h);
        const kind = conversion?.door ? "gate" : h.kind;
        const hp = conversion?.door ? (h.masonry ? 3 : 2) : h.hp;
        if (h.id === selected)
            outline(h, 0x1ffda77);
        if (kind === "mill") {
            model("mill", x, z);
            if (s.siege && s.siege.millHP < 4)
                millFires(x, z, 4 - s.siege.millHP, t);
            if (s.sites.some((p) => p.cart))
                model("millhoist", x, z);
            instances.push({
                mesh: kit.get("millsails"),
                x,
                z: z + shaft.reach,
                angle: Math.PI / 2,
                lift: shaft.height,
                swing: s.siege?.millHP === 0 ? 0.46 : t * shaft.speed,
                limit: 500,
            });
            for (let i = 0; i < Math.min(4, Math.ceil(s.grain / 2)); i++) {
                const a = 0.511 + i * 0.242;
                const sack = {
                    x: x + Math.sin(a) * 1.927,
                    z: z + Math.cos(a) * 1.927,
                    angle: -a,
                    lift: 0.146,
                    limit: 500,
                };
                instances.push({ ...sack, mesh: kit.get("millgrain") });
                if (s.reserveGrain && i < 2)
                    instances.push({ ...sack, mesh: kit.get("milltie") });
            }
            for (let i = 0; i < Math.min(s.stone, 8); i++)
                instances.push({
                    mesh: kit.get("stockstone"),
                    x: x - 2.08,
                    z: z - 1.18 + (i % 4) * 0.46,
                    angle: 0,
                    limit: 500,
                    lift: i >= 4 ? 0.506 : 0.01,
                });
            finishPlot();
            continue;
        }
        const angle = ((h.facing ?? Number(h.vertical)) * Math.PI) / 2;
        if (!complete(h)) {
            yard(s, h, angle);
            if (!h.repair && !h.work)
                continue;
        }
        if (edge(h) && !conversion?.door)
            storm(h, angle, t);
        const limit = conversion?.height ??
            (complete(h) || h.repair
                ? 500
                : Math.max(0.08, (h.work / duration) *
                    {
                        hall: 10.9,
                        wall: 2.8,
                        home: houses[h.paint & 3].height,
                        market: [4.28, 5.64, 4.28, 5.25][h.paint],
                        gate: h.belfry ? 9.42 : 6.34,
                        wood: 3.85,
                        quarry: 4.72,
                        farm: 0.68,
                    }[kind]));
        if (h.masonry || h.upgrade === "fitting") {
            const height = h.masonry
                ? limit
                : Math.max(0.11, (h.work / duration) * (kind === "gate" ? 5.6 : 3.6));
            const courses = h.masonry ? hp : 3;
            if (kind === "gate") {
                model("stonegate", x, z, angle, height);
                if (courses === 3)
                    for (const side of [angle, angle + Math.PI]) {
                        if (!heraldry
                            .read(s)
                            .some((f) => f.gate === h && Math.cos(f.angle - side) > 0.99))
                            model("crestOak", x, z, side, height);
                    }
            }
            else if (h.masonry && hp === 0)
                model("rubble", x, z, angle);
            if (kind === "gate" && courses === 1)
                model("splitArch", x, z, angle, height);
            else
                for (let i = kind === "gate" ? 1 : 0; i <= courses; i++)
                    model((kind === "gate" ? "crest" : "ashlar") + i, x, z, angle, height);
        }
        const grazed = kind === "farm" && pasture(s, h);
        if (grazed)
            drawPasture(s, h, subtick);
        else if (!h.masonry)
            model(h.bakery === "ready" || (h.bakery === "building" && h.work > 0)
                ? "bakehouse"
                : kind === "wall"
                    ? "wall" + hp
                    : kind === "home"
                        ? cottages[h.paint & 3]
                        : kind === "market"
                            ? booths[h.paint]
                            : h.belfry
                                ? "belfry"
                                : kind, x, z, angle, h.bakery === "building" && h.work > 0
                ? (h.work / duration) * 5.66
                : kind === "gate" && !hp
                    ? h.belfry
                        ? 7.18
                        : 4.425
                    : limit, kind === "home" && (!occupied(s, h.id) || (s.frost?.homes[district(h)].fire ?? 3) <= 1));
        if (kind === "home" && complete(h)) {
            if (s.frost) {
                const i = district(h);
                if (i !== 0 && villageDoor(s, i) === h) {
                    const hearth = s.frost.homes[i];
                    const { y, v } = larder(h, hearth.store, villageCapacity(s, i), i === 1, kit.get("millgrain"));
                    for (let k = 0; k < 3; k++) {
                        const offset = .044 * Math.sin(3.47 * t + .53 * k + h.id);
                        const top = yardPoint(h, (k - 1) * .56, v + .384);
                        const p = yardPoint(h, (k - 1) * .56 + offset, v + .39);
                        const light = hearth.fire > k;
                        const base = y - .525;
                        beam([top.x, y - .093, top.z], [p.x, base + .233, p.z], .022, 0x6b3c2a);
                        cone(p.x, base - .061, p.z, .109, .082, dark, 8, .169);
                        cone(p.x, base, p.z, .128, .168, light ? 0x1ffab36 : 0x493835, 8, .16);
                        cone(p.x, base + .168, p.z, .16, .113, light ? 0x1ffda82 : 0x694430, 8, .115);
                        cone(p.x, base + .276, p.z, .192, .104, 0xb07431, 8, .046);
                    }
                }
            }
            if (h.lodge)
                lodgePennants(x, houses[h.paint].ridge, z, t);
            const hanging = washLine(s, h, t);
            if (hanging.length)
                model("linenrail", x, z, angle);
            for (const { id, ...pose } of hanging)
                instances.push({ ...pose, mesh: kit.get("linen" + id), limit: 500 });
        }
        if (h.bakery === "ready") {
            const baking = s.workers.some((w) => (w.job === h.id && w.phase === "Baking") ||
                (w.oven === h.id && w.phase === "Hauling grain" && w.time > 0));
            const at = (u, y, v) => [
                x + u * Math.cos(angle) - v * Math.sin(angle),
                y,
                z + u * Math.sin(angle) + v * Math.cos(angle),
            ];
            for (let i = -5; i <= 5; i++) {
                const u = i * 0.076, phase = t * 7 + i * 3.21 + h.id;
                const heat = baking ? 1 : 0.24;
                const rise = (0.172 +
                    0.133 * Math.cos(u * 4) +
                    0.044 * Math.sin(phase) +
                    0.056 * Math.cos(phase * 0.47)) *
                    heat;
                for (const core of [false, true]) {
                    const flame = (j, sign) => {
                        const f = j / 5;
                        const bend = 0.037 * f * Math.sin(phase - f * 3.7);
                        return at(u +
                            bend +
                            sign *
                                (0.049 + 0.019 * Math.sin(4 * f)) *
                                (1 - f) *
                                (core ? 0.6 : 1), 0.895 + rise * f * (core ? 0.69 : 1), 1.491 + 0.013 * Math.sin(5 * f + i) + (core ? 0.016 : 0));
                    };
                    for (let j = 0; j < 5; j++)
                        quad(flame(j, -1), flame(j, 1), flame(j + 1, 1), flame(j + 1, -1), core ? 0x1ffcc47 : j > 2 ? 0x1ff4812 : 0x1ff8021);
                }
            }
        }
        if (kind === "market" && complete(h)) {
            if (s.frost) {
                if (s.frost.outcome === "spring" && s.frost.lanterns === 7 && fairMarket(s, district(h), false) === h)
                    skyLanterns(h, t, district(h));
                lanternFair(s, h, t);
                winterGuests(s, h, t, angle);
            }
            if (h.charter !== undefined) {
                const mast = yardPoint(h, 1.83, 0.01);
                model("charterstaff", mast.x, mast.z, angle);
                const breeze = 0.041 * Math.sin(2.45 * t + h.id) + 0.028 * Math.sin(4.61 * t + x);
                instances.push({
                    mesh: kit.get("charterseal" + device(h)),
                    x: mast.x,
                    z: mast.z,
                    angle,
                    limit: 500,
                    pivot: 6.31,
                    swing: breeze,
                });
            }
            const sale = exchange(s, h, subtick);
            if (sale) {
                const { merchant: m, basket: b, carrier } = sale;
                if (carrier)
                    sales.set(carrier, sale);
                const c = Math.cos(m.angle), d = Math.sin(m.angle);
                const limb = (name, side, pivot, swing, hinge = 0, bend = 0) => {
                    instances.push({
                        mesh: kit.get(name),
                        x: m.x + side * c,
                        z: m.z + side * d,
                        angle: m.angle,
                        lift: 0.123,
                        limit: 500,
                        pivot,
                        swing,
                        hinge,
                        bend,
                    });
                };
                limb("factor", 0, 0.648, m.nod);
                for (const i of [-1, 1]) {
                    limb("leg", i * 0.109, 0.59, i * 0.43 * m.stride, 0.324, 0.3 * Math.abs(m.stride));
                    limb(i === 1 ? "mirror" : "arm", i * 0.251, 0.998, -0.26 - 1.03 * m.receive - i * 0.25 * m.stride, 0.786, -0.51 - 0.22 * m.receive);
                }
                if (b && !carrier)
                    instances.push({
                        mesh: kit.get("basket"),
                        x: b.x,
                        z: b.z - 0.41,
                        angle: 0,
                        lift: b.bottom - 0.71,
                        limit: 500,
                    });
            }
        }
        if (kind === "market" && complete(h) && h.exporting) {
            model("marketstaff", x, z, angle);
            const post = yardPoint(h, -1.83, -0.26);
            riverBanner(post.x, post.z, t, angle);
        }
        if (kind === "hall" && complete(h)) {
            const { swing, minuteAngle, hourAngle } = clockwork(s.tick + subtick);
            instances.push({
                mesh: kit.get("guildbell"),
                x,
                z,
                angle: 0,
                limit: 500,
                swing,
                pivot: axle,
            });
            for (let j = 0; j < 4; j++) {
                const c = Math.cos((j * Math.PI) / 2), sn = Math.sin((j * Math.PI) / 2);
                for (const [a, radius, d] of [
                    [minuteAngle, 0.491, 1.016],
                    [hourAngle, 0.323, 0.982],
                ]) {
                    function hand(r, width = 0) {
                        const u = r * Math.sin(a) + width * Math.cos(a);
                        return [
                            x + c * u - sn * d,
                            6.136 + r * Math.cos(a) - width * Math.sin(a),
                            z + sn * u + c * d,
                        ];
                    }
                    beam(hand(-0.112), hand(radius * 0.78), 0.038, lit ? 0x1ffca68 : 0xffdc86);
                    quad(hand(radius * 0.49), hand(radius * 0.73, 0.053), hand(radius), hand(radius * 0.73, -0.053), lit ? 0x1ffda82 : 0xffe6a2);
                }
            }
            // The two tails flutter independently above the crown.
            for (let i = 0; i < 16; i++)
                for (let j = 0; j < 6; j++) {
                    function silk(u, v) {
                        const r = u * (1.54 - 0.49 * (1 - Math.abs(v * 2 - 1)));
                        const wave = Math.sin(t * 4.1 - 5.7 * r + v * 0.75);
                        return [
                            x + r,
                            10.479 - v * 0.574 - 0.098 * u + 0.071 * r * wave,
                            z +
                                r * (0.24 + 0.104 * wave + 0.056 * Math.sin(v * 6.1 - t * 3.2)),
                        ];
                    }
                    const a = i / 16, b = a + 1 / 16, k = j / 6, l = k + 1 / 6;
                    quad(silk(a, k), silk(a, l), silk(b, l), silk(b, k), i === 14 || i === 3 || (i === 6 && (j === 2 || j === 3))
                        ? 0xf5b849
                        : 0xb42f25);
                }
        }
        if (kind === "quarry") {
            hoist(crane(s, h, subtick), false, complete(h), limit);
            if (complete(h) &&
                !s.workers.some((w) => w.job === h.id && w.phase === "Cutting stone" && w.time < 37)) {
                const b = yardPoint(h, 1.12, 1.312), end = yardPoint(h, 1.28, 1.312);
                beam([b.x, 1.488, b.z], [end.x, 0.677, end.z], 0.029, linen);
                cone(end.x, 0.611, end.z, 0.047, 0.069, wood, 7, 0.05);
            }
        }
        if (kind === "wood" && complete(h)) {
            const yard = coppice(s, h, subtick);
            for (const tree of yard.trees)
                if (tree.growth > 0.001)
                    instances.push({
                        mesh: kit.get(tree.name),
                        x: tree.x,
                        z: tree.z,
                        angle,
                        limit,
                        growth: tree.growth,
                    });
            const cutting = s.workers.find((w) => w.job === h.id && w.phase === "Cutting poles");
            if (cutting)
                for (let j = 0; j < 3; j++) {
                    const tree = yard.trees[j];
                    // Falling leaves follow the simulation clock, including after a reload.
                    for (let i = 0; i < 18; i++) {
                        const f = (cutting.time + subtick - 9 - 14 * j - (i % 5)) / 15;
                        if (f <= 0 || f >= 1)
                            continue;
                        const a = i * 2.4 + j + f * 2;
                        const x = tree.x + Math.sin(a) * (0.11 + 0.51 * f), z = tree.z + Math.cos(a) * (0.18 + 0.69 * f);
                        const y = (1 - f * f) * (1.075 + 0.33 * (i % 5));
                        const r = 0.069 * (1 - f ** 4);
                        tri([x + r, y, z], [x - r, y + r * Math.sin(a * 4), z], [x, y - r, z + r * 1.83], [0x86962a, 0xbbbe41, 0x668138][i % 3]);
                    }
                }
            for (let j = 0; j < yard.stock; j++)
                model("bundle", x + Math.cos(angle) * j * 0.32, z + Math.sin(angle) * j * 0.32, angle);
        }
        if (kind === "farm" && complete(h) && !grazed) {
            for (let i = 0; i < 4; i++) {
                const growth = fieldBank(s, h, i);
                if (growth > 0)
                    instances.push({
                        mesh: kit.get("bankherbs"),
                        x,
                        z,
                        angle: (i * Math.PI) / 2,
                        lift: -0.4 * (1 - growth),
                        limit: 500,
                    });
            }
            const corner = fieldCorner(h);
            if (corner) {
                const yaw = (corner.quarter * Math.PI) / 2;
                model(corner.frame, x, z, yaw);
                if (h.output)
                    model(corner.load, x, z, yaw);
            }
            // Warm spring water keeps one croft growing at the summer rate. Keep bases above
            // soil and turn the exposed plots to short frozen stubble.
            const ripening = cropWait(s, h);
            const age = canReap(s, h)
                ? Math.max(0, Math.min(1, 1 - (h.ready - s.tick - subtick) / ripening))
                : -1;
            const worker = s.workers.find((w) => w.job === h.id && w.phase === "Harvesting");
            const cutting = worker && reaping(s, worker, subtick);
            if (roost)
                for (let i = 0; i < 2; i++) {
                    const bird = pigeon(h, s.tick, worker, subtick, i);
                    const { x, z, angle, lift, swing, wing, bank } = bird;
                    instances.push({
                        mesh: kit.get(wing === undefined ? "doveRest" : "dove"),
                        x,
                        z,
                        angle,
                        swing,
                        lift,
                        limit: 500,
                    });
                    if (wing !== undefined)
                        for (const side of [-1, 1]) {
                            instances.push({
                                mesh: kit.get(side === 1 ? "doveR" : "doveL"),
                                x: x + 0.064 * side * Math.cos(angle),
                                z: z + 0.064 * side * Math.sin(angle),
                                angle: angle - (side * Math.PI) / 2,
                                lift,
                                swing: wing + side * bank,
                                limit: 500,
                            });
                        }
                }
            for (let i = 0; i < 4; i++) {
                instances.push({
                    mesh: kit.get(fields[h.crop ?? 0] + (i === corner?.quarter ? "Short" : "")),
                    x,
                    z,
                    angle: (i * Math.PI) / 2,
                    limit,
                    growth: age,
                    reaped: cutting?.cut[i] ?? 0,
                });
            }
        }
        if (h.belfry && !h.masonry) {
            instances.push({
                mesh: kit.get("gatebell"),
                x,
                z,
                angle,
                limit,
                swing: bellTilt(opening(h, subtick)),
                pivot: gateAxle,
            });
        }
        if (kind === "gate" && hp) {
            for (const p of panels(h, angle, conversion?.door && !h.hp ? 1 : opening(h, subtick)))
                model(p.name + Math.min(2, hp), p.x, p.z, p.angle, limit);
        }
        finishPlot();
    }
    for (const p of paving)
        cone(p.x, 0.084, p.z, 0.129, 0.06, 0x1ffcb60, 8);
    for (const p of plans) {
        const gold = 0x1ffca52;
        const c = valid && !cut?.some((a) => a.x === p.x && a.z === p.z)
            ? p.kind === "gate"
                ? gold
                : 0x36fbc4
            : 0x1ff3030;
        outline(p, c);
        if (valid) {
            const angle = ((p.facing ?? Number(p.vertical)) * Math.PI) / 2;
            instances.push({
                mesh: kit.get(p.kind === "wall"
                    ? "wall2"
                    : p.kind === "home"
                        ? cottages[p.paint ?? 0]
                        : p.kind === "market"
                            ? booths[p.paint ?? 0]
                            : p.belfry
                                ? "belfry"
                                : p.kind),
                x: p.x,
                z: p.z,
                angle,
                limit: 500,
                preview: p.kind === "gate" ? "gate" : true,
            });
            if (p.kind === "gate" && !p.belfry)
                instances.push({
                    mesh: kit.get("gatebadge"),
                    x: p.x,
                    z: p.z,
                    angle,
                    limit: 500,
                    preview: "gate",
                });
            if (p.belfry)
                instances.push({
                    mesh: kit.get("gatebell"),
                    x: p.x,
                    z: p.z,
                    angle,
                    limit: 500,
                    preview: "gate",
                });
            if (p.kind === "gate")
                for (const door of panels(p, angle, 1))
                    instances.push({
                        mesh: kit.get(door.name + "2"),
                        x: door.x,
                        z: door.z,
                        angle: door.angle,
                        limit: 500,
                        preview: "gate",
                    });
            if (p.kind === "wood")
                for (const tree of stools)
                    instances.push({
                        mesh: kit.get(tree.name),
                        ...yardPoint(p, tree.x, tree.z),
                        angle,
                        limit: 500,
                        preview: true,
                    });
            if (p.kind === "farm") {
                const corner = fieldCorner(p);
                if (corner)
                    instances.push({
                        mesh: kit.get(corner.frame),
                        x: p.x,
                        z: p.z,
                        angle: (corner.quarter * Math.PI) / 2,
                        limit: 500,
                        preview: true,
                    });
                for (let i = 0; i < 4; i++)
                    instances.push({
                        mesh: kit.get(fields[p.crop ?? 0] + (i === corner?.quarter ? "Short" : "")),
                        x: p.x,
                        z: p.z,
                        angle: (i * Math.PI) / 2,
                        limit: 500,
                        preview: true,
                    });
            }
            if (p.kind === "quarry")
                hoist(cranePose(p), true);
            if (p.kind === "quarry" || p.kind === "wood") {
                const entry = yardPoint(p, 2, p.kind === "quarry" ? 1 : -1);
                for (const k of [-1, 1]) {
                    const end = yardPoint(p, 2.53, (p.kind === "quarry" ? 1 : -1) + k * 0.293);
                    beam([entry.x, 0.142, entry.z], [end.x, 0.142, end.z], 0.128, gold);
                }
            }
            if (p.kind === "home" || p.kind === "market") {
                const dir = (d, k) => [
                    p.x - Math.sin(angle) * d + Math.cos(angle) * k,
                    0.13,
                    p.z + Math.cos(angle) * d + Math.sin(angle) * k,
                ];
                for (const sign of [-1, 1])
                    beam(dir(2.61, sign * 0.45), dir(2.91, 0), 0.105, gold);
            }
        }
        if (valid || !edge(p))
            continue;
        const post = (n, y) => [
            p.x + (p.vertical ? 0 : n),
            y,
            p.z + (p.vertical ? n : 0),
        ];
        if (p.kind === "gate") {
            for (const i of [-1, 1])
                beam(post(i * 1.97, 0), post(i * 1.97, 2.77), 0.15, c);
            beam(post(-2.48, 2.65), post(2.48, 2.65), 0.195, c);
            beam(post(-0.46, 1.78), post(0, 1.36), 0.134, c);
            beam(post(0.46, 1.78), post(0, 1.36), 0.134, c);
        }
        else {
            beam(post(-3, 0.54), post(3, 0.54), 0.063, c);
        }
    }
    if (s.siege)
        drawSiege(s, s.siege, t, subtick);
    const flurry = s.frost ? snowfall(s)[1] : 0;
    const pack = s.frost?.runs.find(r => r.pony);
    const bridle = drawPony(s, pack, people, follow, subtick);
    for (const [index, w] of s.workers.entries()) {
        const actorStart = instances.length;
        const { x, z } = people[index];
        if (w.id === follow && !routeView) {
            const p = (i, r) => [
                x + r * Math.sin((i * Math.PI) / 16),
                footHeight(x, z) + 0.08,
                z + r * Math.cos((i * Math.PI) / 16),
            ];
            for (let j = 0; j < 32; j++)
                quad(p(j, 0.41), p(j, 0.478), p(j + 1, 0.478), p(j + 1, 0.41), 0x1ffce59);
            const y = footHeight(x, z) + 2.06 + Math.sin(3 * t) * 0.046;
            for (const i of [-1, 1])
                beam([x, y, z], [
                    x + i * 0.13 * Math.cos(cam.yaw),
                    y + 0.17,
                    z - i * 0.13 * Math.sin(cam.yaw),
                ], 0.067, 0x1ffce59);
        }
        const baking = w.phase === "Baking" ||
            (w.oven && w.phase === "Hauling grain" && w.time > 0);
        const bakeTime = w.time + subtick;
        const tray = w.phase === "Drying grain" ? sift(s.tick + subtick, w.id) : undefined;
        const carry = !!w.timber;
        const reap = reaping(s, w, subtick);
        const work = w.phase === "Cutting stone" ||
            w.phase === "Loading stone" ||
            w.phase === "Cutting poles" ||
            w.phase === "Loading timber" ||
            w.phase === "Laying road" ||
            w.phase === "Clearing land" ||
            w.phase === "Roofing bridge" ||
            w.phase === "Building bridge" ||
            w.phase === "Building" ||
            w.phase === "Gathering timber";
        const watch = w.phase === "On watch";
        const guard = watch
            ? s.siege?.guards.find((g) => g.worker === w.id)
            : undefined;
        const post = guard && s.sites.find((h) => h.id === guard.site);
        const distanceTo = (p) => Math.hypot(w.x - p.x, w.z - p.z) / 5;
        const enemy = watch
            ? s.siege?.foes.reduce((a, f) => (distanceTo(a) <= distanceTo(f) ? a : f), s.siege.foes[0])
            : undefined;
        const age = s.tick + subtick;
        const shot = guard &&
            s.siege.shots.find((a) => age - a.tick < 6 && a.from.x === w.x / 5 && a.from.z === w.z / 5);
        const release = shot ? Math.max(0, 1 - (age - shot.tick) / 6) : 0;
        const raise = post && post.hp && enemy
            ? Math.min(1, Math.max(0, (range(post) + 2.8 - distanceTo(enemy)) * 0.55))
            : 0;
        const pull = guard
            ? raise * Math.min(1, Math.max(0, 1 - (guard.ready - age) / 12))
            : 0;
        const bow = watch ? drawBow(Math.max(raise, release), pull) : undefined;
        const goal = (release && shot
            ? shot.to
            : enemy
                ? { x: enemy.x / 5, z: enemy.z / 5 }
                : undefined) ??
            w.path[0] ??
            (w.phase === "Tending sheep" ? s.sites.find(h => h.id === s.frost?.flock?.site) : undefined) ??
            (w.phase === "Laying road" && s.riverRoad
                ? { x: x + roadStep(s.riverRoad), z }
                : undefined) ??
            (w.phase === "Clearing land" ||
                w.phase === "Roofing bridge" ||
                w.phase === "Building bridge" ||
                (w.phase === "Delivering" && w.job === 1)
                ? { x, z: z - 2 }
                : undefined) ??
            (w.phase === "At the tollhouse" || w.phase === "Waiting for scales"
                ? { x: toll.x, z: officeZ }
                : w.phase === "Gathering timber"
                    ? { x: -6, z: -6 }
                    : s.sites.find((h) => h.id === (w.source || w.job)));
        // At the doorstep, housemates face one another and alternate gestures.
        // A lone resident looks out towards the road. No change to simulation time.
        const home = w.phase === "At home" ? residence(s, w) : undefined;
        const mate = home && w.home
            ? s.workers.find((a) => a !== w && a.home === w.home && a.phase === "At home")
            : undefined;
        const first = mate && w.id < mate.id;
        const beat = t * 0.69 + (home?.id ?? 0) * 1.41 + (first ? Math.PI : 0);
        const plaza = w.phase === "At the plaza" ? w.visit : undefined;
        const chatting = plaza &&
            s.workers.some((a) => a !== w &&
                a.phase === "At the plaza" &&
                a.visit &&
                Math.abs(a.visit.x - plaza.x) <= 2 &&
                Math.abs(a.visit.z - plaza.z) <= 2);
        const speaking = chatting
            ? Math.max(0, Math.sin(t * 1.49 + w.id * 2.4)) ** 4
            : mate
                ? Math.max(0, Math.sin(beat)) ** 2
                : 0;
        const restAngle = plaza
            ? Math.atan2(plaza.x - Math.round(plaza.x / 6) * 6, Math.round(plaza.z / 6) * 6 - plaza.z) +
                0.1 * Math.sin(t * 1.61 + w.id)
            : home
                ? ((home.facing ?? Number(home.vertical)) * Math.PI) / 2 +
                    (mate ? (first ? -1.12 : 1.12) : 0.22) +
                    0.081 * Math.sin(beat * 1.27)
                : undefined;
        const sale = sales.get(w.id);
        const last = faces.get(w.id) ?? (sale ? sale.angle + Math.PI : 0);
        const cutter = w.phase === "Cutting stone" && s.sites.find((h) => h.id === w.job);
        const oven = baking ? s.sites.find((h) => h.id === (w.oven ?? w.job)) : undefined;
        const towing = !!w.cart && !reap;
        const leading = bridle && pack?.worker === w.id;
        const target = pullAngle(w) ??
            (tray ? ((w.x < -30 ? -.33 : .33) + .08 * Math.sin(tray.t * 3.902)) : undefined) ??
            (oven
                ? Math.PI + ((oven.facing ?? Number(oven.vertical)) * Math.PI) / 2
                : undefined) ??
            (sale && w.phase === "Trading" ? sale.angle + Math.PI : undefined) ??
            restAngle ??
            (cutter ? (cutter.vertical ? Math.PI : Math.PI / 2) : undefined) ??
            sawyer(s, w, subtick)?.angle ??
            reap?.angle ??
            (goal
                ? Math.atan2((w.path.length ? w.x / 5 : x) - goal.x, goal.z - (w.path.length ? w.z / 5 : z))
                : last);
        const gait = walks.get(w.id) ?? new VillagerMotion(x, z, w.id);
        walks.set(w.id, gait);
        // On a fresh load start facing down the path, including when paused.
        const pose = gait.pose(s, w, x, z, t, subtick, target, faces.has(w.id) ? last : target, people[index].bearing, work, !!reap, speaking, !!(carry || (!leading && w.cargo) || w.stone), towing, flurry);
        const angle = pose.angle, lean = gait.lean, upper = angle + gait.twist;
        faces.set(w.id, angle);
        const c = Math.cos(angle), d = Math.sin(angle);
        const lift = footHeight(x, z) + pose.lift;
        const at = (u, y, v) => [
            x + c * u - d * v,
            y + lift,
            z + d * u + c * v,
        ];
        // The same shoulder transform is used for arms, bow and tools.
        const ca = Math.cos(upper), da = Math.sin(upper), cr = Math.cos(gait.roll), sr = Math.sin(gait.roll);
        const cp = Math.cos(lean), sp = Math.sin(lean);
        function upperAt(u, y, v) {
            const side = u * cr - (y - 0.648) * sr;
            const height = u * sr + (y - 0.648) * cr;
            const depth = v * cp + height * sp;
            return [
                x + ca * side - da * depth,
                lift + 0.648 + height * cp - v * sp,
                z + da * side + ca * depth,
            ];
        }
        if (flurry && cam.dist < 31 && Math.hypot(x - cam.x, z - cam.z) < 27) {
            const [u, y, v] = upperAt(-.189 * Math.sin(gait.gaze), 1.228, .194 * Math.cos(gait.gaze));
            const puff = gait.exhale(age, w.id, u, y, v, upper + gait.gaze, flurry);
            if (puff)
                dustPuff(puff.x, puff.y, puff.z, puff.radius, puff.age, .59, w.id * 2.173, true);
        }
        function part(name, side, pivot, swing, hinge = 0, bend = 0, yaw = 0) {
            const leg = name === "leg", body = name.startsWith("person"), arm = name === "arm" || name === "mirror";
            const shoulder = arm ? upperAt(side, pivot, 0) : undefined;
            const goods = !arm && !leg && !body;
            instances.push({
                mesh: kit.get(name),
                x: shoulder?.[0] ?? x + c * side,
                z: shoulder?.[2] ?? z + d * side,
                angle: leg ? angle : upper + yaw,
                swing: arm ? swing + lean : goods ? lean : swing,
                pivot: goods ? 0.648 : pivot,
                hinge,
                bend,
                focus: w.id === follow,
                coat: body
                    ? [
                        -Math.sin(pose.left.hip),
                        -Math.sin(pose.right.hip),
                        firstHead[w.id - 1],
                        gait.gaze,
                        gait.nod,
                        gait.roll,
                    ]
                    : undefined,
                lift: shoulder ? shoulder[1] - pivot : lift,
                limit: 500,
            });
        }
        const wagon = wheels.pose(w, { x, z }, angle, t, reap ? s.sites.find((h) => h.id === w.job) : undefined);
        if (wagon) {
            const base = {
                x: wagon.x,
                z: wagon.z,
                angle: wagon.angle,
                lift: footHeight(wagon.x, wagon.z),
                // Rock the shafts about the axle with the wrists at each step.
                pivot: 0.322,
                swing: reap ? 0 : -pose.lift,
                focus: w.id === follow,
                limit: 500,
            };
            instances.push({ ...base, mesh: kit.get("cartbed") }, {
                ...base,
                mesh: kit.get("cartwheels"),
                swing: wagon.spin,
            });
            if (wagon.full) {
                const load = { ...base, mesh: kit.get("cartgrain") };
                if (unloading(w)) {
                    const rig = sling(w, wagon, subtick);
                    load.x = rig.x;
                    load.z = rig.z;
                    load.lift += rig.lift;
                    load.swing *= rig.still;
                    const hook = [rig.tip.x, 2.004, rig.tip.z];
                    for (const side of [-1, 1]) {
                        beam(hook, [
                            load.x + 0.29 * side * Math.cos(load.angle),
                            load.lift + 0.749,
                            load.z + 0.29 * side * Math.sin(load.angle),
                        ], 0.024, 0xdda454);
                    }
                }
                instances.push(load);
            }
        }
        part("person" + (w.id - 1), 0, 0.648, lean);
        const stroke = Math.sin((s.tick + subtick) * 0.47);
        const handoff = w.phase === "At the tollhouse" ? Math.min(1, (w.time + subtick) / 11) : 0;
        const reach = sale?.reach ??
            (baking
                ? 0.23 + 0.16 * Math.sin(bakeTime * 0.164)
                : handoff * Math.min(1, (36 - w.time - subtick) / 9));
        const gathered = reap?.cut.every((value) => value === 1);
        const push = carry ||
            (w.cargo && !leading) ||
            w.stone ||
            gathered ||
            gait.loading ||
            (cutter && w.time >= 37);
        const extending = push && !gait.loading && w.phase !== "Delivering";
        // The grips are authored in local mesh space. Keep the load plumb,
        // letting each elbow absorb the roll and pitch of its own shoulder.
        const timber = carry || w.phase === "Loading timber" || w.phase === "Gathering timber";
        const stone = w.stone || w.phase === "Loading stone";
        const [width, palmY, palmZ] = timber
            ? [0.292, 0.836, 0.403]
            : stone
                ? [0.277, 0.835, 0.342]
                : w.bread
                    ? [0.268, 0.795, 0.31]
                    : [0.215, 0.893, 0.313];
        const shoulderY = 0.35 * cr;
        const lateral = gait.drift - 0.35 * sr;
        const height = 0.648 + shoulderY * cp - 0.13 + gait.heave - 0.099 * gait.stoop;
        const depth = shoulderY * sp + 0.303 - 0.047 * gait.stoop;
        const heldX = x + ca * lateral - da * (depth - palmZ);
        const heldZ = z + da * lateral + ca * (depth - palmZ);
        const heldLift = lift + height - palmY;
        function hold(name) {
            instances.push({
                mesh: kit.get(name),
                x: heldX,
                z: heldZ,
                angle: upper,
                lift: heldLift,
                focus: w.id === follow,
                limit: 500,
            });
        }
        const shepherd = s.frost?.flock?.worker === w.id
            ? shepherdHand(w.phase, (s.tick + subtick) / 20, 2 * pose.right.hip) : undefined;
        const sawing = w.phase === "Cutting poles";
        const draw = Math.sin(((w.time + subtick) * Math.PI * 2) / 7);
        const sa = sawing ? -0.46 + 0.49 * draw : -0.81 + 0.44 * stroke, ea = sawing ? -1.19 - 0.68 * draw : -0.62 + 0.17 * stroke;
        for (const i of [-1, 1]) {
            const leg = i === 1 ? pose.right : pose.left;
            part("leg", i * 0.109 + leg.shift, 0.59, leg.hip, 0.324, leg.knee);
            if (shepherd && i === 1) {
                const arm = reachHand(i, shepherd.wrist);
                part("mirror", i * .251, .998, arm.swing, .786, arm.elbow, arm.yaw);
                handProp(shepherd, upperAt(...shepherd.wrist), upper, follow === w.id);
                continue;
            }
            if (leading && i === 1) {
                const arm = reachHand(i, [.362, .703, -.146]);
                part("mirror", i * .251, .998, arm.swing, .786, arm.elbow, arm.yaw);
                const wrist = upperAt(.362, .703, -.146);
                const slack = [(wrist[0] + bridle[0]) * .5, (wrist[1] + bridle[1]) * .5 - .13, (wrist[2] + bridle[2]) * .5];
                const begin = data.length;
                beam(wrist, slack, .025, 0xd39241);
                beam(slack, bridle, .025, 0xd39241);
                if (follow === w.id) {
                    // The strap belongs to the actor, not the scenery cut away
                    // between the camera and the handler on a covered bridge.
                    const line = (leadRope ??= new Mesh());
                    line.upload(data.splice(begin));
                    instances.push({ mesh: line, x: 0, z: 0, angle: 0, focus: true, actor: true, limit: 500 });
                }
                continue;
            }
            if (tray) {
                const arm = reachHand(i, [tray.x + i * .256, tray.y, tray.z]);
                part(i > 0 ? "mirror" : "arm", i * .251, .998, arm.swing, .786, arm.elbow, arm.yaw);
                continue;
            }
            if (bow) {
                const arm = reachHand(i, i < 0 ? bow.grip : bow.hand);
                part(i > 0 ? "mirror" : "arm", i * 0.251, 0.998, arm.swing, 0.786, arm.elbow, arm.yaw);
                continue;
            }
            const active = (work || reap) && i === 1 && !gait.loading;
            const cradle = !baking && !towing && gait.reach;
            if (cradle) {
                const y = shoulderY + i * 0.251 * sr;
                const arm = grip(i, gait.drift + i * (width - 0.251 * cr), 0.648 + y * cp - height - 0.233 * reach, depth - y * sp + 0.041 * reach);
                part(i > 0 ? "mirror" : "arm", i * 0.251, 0.998, (arm.swing - lean) * cradle, 0.786, -0.32 + (arm.elbow + 0.32) * cradle, arm.yaw * cradle);
                continue;
            }
            if (flurry && !push && !work && !reap && !towing && !speaking && i === -1 && gait.scarf > .015) {
                const arm = reachHand(i, [-.089, 1.084, .193]);
                const u = gait.scarf;
                const stride = leg.z * (1.32 + .5 * gait.pace) + .08;
                const elbow = -.32 - .34 * gait.pace;
                part("arm", i * .251, .998, stride + (arm.swing - stride) * u, .786, elbow + (arm.elbow - elbow) * u, arm.yaw * u);
                continue;
            }
            const wave = !work && !reap && !push && !towing && i === (w.id % 2 ? 1 : -1)
                ? gait.greeting
                : 0;
            const gesture = (i === (w.id % 2 ? 1 : -1) ? 0.64 * gait.gesture * (1 - wave) : 0) +
                speaking * (i === 1 ? 1 : 0.23) * (0.89 + 0.11 * Math.cos(beat * 9));
            part(i > 0 ? "mirror" : "arm", i * 0.251, 0.998, towing
                ? 0.41
                : extending
                    ? -0.79 - 0.64 * reach
                    : active
                        ? sa
                        : leg.z * (1.32 + 0.5 * gait.pace) +
                            0.08 -
                            gesture * 0.79 -
                            wave * 1.16 +
                            0.045 * Math.sin(w.id + gait.nod * 26), 0.786, towing
                ? -0.26
                : extending
                    ? -0.76 - 0.19 * reach
                    : active
                        ? ea
                        : -0.32 - 0.34 * gait.pace - gesture * 0.85 - wave * 1.58, -i * (0.32 * speaking + wave * (0.58 + 0.19 * Math.sin(age * 0.58))));
        }
        if (tray)
            winnow(upperAt, tray, cam.dist < 26 && Math.hypot(x - cam.x, z - cam.z) < 22);
        else if (bow) {
            const at = upperAt;
            const [u, y, v] = bow.grip;
            const string = at(...bow.string);
            if (pull > 0.08) {
                const tip = at(u - 0.034, y + 0.054, v + 0.32);
                beam(string, tip, 0.017, linen);
                beam(at(u - 0.033, y + 0.05, v + 0.25), tip, 0.042, dark);
            }
            // Yew bow, taut linen string and a quiver of white-fletched arrows.
            for (const k of [-1, 1]) {
                const nock = at(u + 0.045 * raise, y + k * (0.617 - 0.045 * pull), v - 0.117 - 0.036 * pull);
                const shoulder = at(u, y + k * 0.341, v - 0.018 - 0.021 * pull);
                beam(nock, shoulder, 0.042, oak);
                beam(shoulder, at(u, y, v), 0.064, wood);
                beam(nock, string, 0.011, linen);
                const tail = at(0.137 + k * 0.043, 1.31, -0.263);
                beam(at(0.127, 0.921, -0.21), tail, 0.026, wood);
                beam(tail, at(0.136 + k * 0.039, 1.207, -0.246), 0.051, linen);
            }
            beam(at(0.073, 0.629, -0.2), at(0.127, 1.08, -0.25), 0.166, wood);
        }
        else if (lit && !home) {
            const [u, v, k] = at(-0.263, 0.53, 0.178);
            beam(at(-0.195, 0.715, 0.123), [u, v + 0.13, k], 0.024, dark);
            cone(u, v, k, 0.069, 0.14, 0x1ffca75, 6, 0.079);
            cone(u, v - 0.026, k, 0.043, 0.036, wood, 6, 0.081);
            cone(u, v + 0.134, k, 0.092, 0.057, dark, 6, 0.04);
        }
        if (w.payment)
            part("purse", 0, 0, 0);
        if (w.stone && !(w.phase === "Delivering" && w.time >= 6))
            hold("cutstone");
        if (!towing && !leading && (w.cargo || gathered)) {
            const basket = w.bread ? "breadtray" : "basket";
            if (baking) {
                const slide = Math.max(0, Math.min(1, (bakeTime - 8) / 19, (bakeTicks - 9 - bakeTime) / 19));
                for (const name of ["bakerpeel", "batch"]) {
                    instances.push({
                        mesh: kit.get(name),
                        x: x + d * (0.183 - 0.174 * slide),
                        z: z - c * (0.183 - 0.174 * slide),
                        angle,
                        lift: lift + 0.021 * Math.cos(bakeTime * 0.153),
                        limit: 500,
                    });
                }
            }
            else if (sale?.basket) {
                const b = sale.basket;
                const u = heldX - da * 0.41, v = heldZ + ca * 0.41;
                instances.push({
                    mesh: kit.get(basket),
                    x: u + (b.x - u) * b.blend,
                    z: v + (b.z - v) * b.blend - 0.41,
                    angle: 0,
                    lift: b.bottom - 0.71 + heldLift * (1 - b.blend),
                    limit: 500,
                    focus: w.id === follow,
                });
            }
            else if (handoff) {
                const u = heldX - da * 0.41, v = heldZ + ca * 0.41, y = heldLift + 0.71;
                instances.push({
                    mesh: kit.get(basket),
                    x: u + (toll.x - 0.181 - u) * handoff,
                    z: v + (officeZ + 0.087 - v) * handoff - 0.41,
                    angle: 0,
                    lift: y -
                        0.71 +
                        (1.209 - y) * handoff +
                        0.086 * Math.sin(Math.PI * handoff),
                    limit: 500,
                });
            }
            else
                hold(basket);
        }
        if (carry) {
            const n = w.phase === "Delivering" ? 2 - Math.floor(w.time / 4) : 3;
            if (n > 0)
                hold("load" + n);
        }
        if (work && !push) {
            // Keep the joiner's mallet anchored in the palm through both joints.
            const a = sa + ea;
            const y = 0.998 -
                0.212 * Math.cos(sa) -
                0.178 * Math.cos(a) -
                0.036 * Math.sin(a);
            const v = -0.212 * Math.sin(sa) - 0.178 * Math.sin(a) + 0.036 * Math.cos(a);
            const [mx, my, mz] = upperAt(0.282, y, v);
            if (cutter) {
                // The operator works a haul line until the block reaches the landing.
                const bight = yardPoint(cutter, 1.12, 1.312);
                beam([bight.x, 1.488, bight.z], [mx, my, mz], 0.029, linen);
                beam([mx, my, mz], [mx, my - 0.195, mz], 0.029, linen);
                cone(mx, my - 0.241, mz, 0.047, 0.069, wood, 7, 0.05);
            }
            else
                instances.push({
                    mesh: kit.get(sawing ? "framesaw" : "mallet"),
                    x: mx,
                    z: mz,
                    angle: sawing ? upper + 0.47 : upper,
                    swing: lean + (sawing ? 0.035 * draw : a),
                    lift: my,
                    limit: 500,
                    focus: w.id === follow,
                });
        }
        // Never clip a passing villager into fragments to reveal the focus.
        // Keep their hands, tools and loads in the same depth-tested group.
        for (let i = actorStart; i < instances.length; i++)
            instances[i].actor = true;
        if ((!routeView && w.id === follow) ||
            (!follow && selected && selected === w.job))
            for (const p of w.path) {
                cone(p.x, footHeight(p.x, p.z) + 0.065, p.z, 0.167, 0.035, dark, 8);
                cone(p.x, footHeight(p.x, p.z) + 0.104, p.z, 0.127, 0.04, 0x1fff4aa, 8);
            }
    }
    if (plans.length && !cut)
        for (const { x, z } of surveyPosts(s)) {
            box(x, 0.065, z, 0.67, 0.035, 0.055, linen);
            box(x, 0.065, z, 0.055, 0.035, 0.67, linen);
        }
    // Banking swallows. Tangent to the flight arc, with a bent wrist and forked tail.
    for (let i = 0; i < 5; i++) {
        const a = t * 0.29 + i * 0.19, x = 14 * Math.cos(a), z = -20 + Math.sin(a) * 6;
        const y = 5 + i * 0.49 + 0.37 * Math.sin(a * 3);
        const heading = Math.atan2(-14 * Math.sin(a), 6 * Math.cos(a));
        const c = Math.cos(heading), s = Math.sin(heading);
        const lift = 0.19 * Math.sin(t * 7 + i) * Math.max(0, Math.sin(t * 2.34 + i));
        const p = (u, v, h) => [
            x + c * u + s * v,
            y + h - u * 0.19,
            z - s * u + c * v,
        ];
        const back = p(0, 0.04, 0.064), chest = p(0, 0.06, -0.042), nose = p(0, 0.245, 0.02), tail = p(0, -0.19, 0);
        for (const k of [-1, 1]) {
            const shoulder = p(k * 0.064, 0.084, 0), elbow = p(k * 0.24, 0.096, lift * 0.57), tip = p(k * 0.52, -0.103, lift - 0.04), wrist = p(k * 0.24, -0.066, lift * 0.48);
            tri(back, shoulder, nose, 0x253947);
            tri(nose, chest, shoulder, 0xc66934);
            tri(shoulder, back, tail, 0x213345);
            tri(chest, shoulder, tail, 0xe6d4ac);
            tri(p(k * 0.04, -0.106, 0), tail, p(k * 0.128, -0.389, 0.024), 0x192c41);
            quad(shoulder, elbow, wrist, tail, 0x243d54);
            tri(elbow, wrist, tip, 0x1a2d41);
        }
    }
    for (const sign of [-1, 1]) {
        const a = sign * 22.45;
        box(a, 0, 1, 0.15, 3.65, 0.15, wood);
        for (let i = 0; i < 6; i++) {
            const point = (u, v) => [
                a - sign * u * 0.29,
                3.5 - v + 0.085 * Math.sin(u * 0.9 + t * 3),
                1 + 0.13 * Math.sin(t * 3 + u),
            ];
            quad(point(i, 0), point(i, 0.82 - i * 0.07), point(i + 1, 0.75 - i * 0.07), point(i + 1, 0), i === 1 ? linen : 0xac3321);
        }
    }
    towerPennant(t, s.siege?.tide ? stormAt(s).front : 0);
    flush(moving);
}
const raiderPoses = new Map();
function drawSiege(s, siege, t, subtick) {
    const tick = s.tick + subtick;
    for (const id of raiderPoses.keys())
        if (!siege.foes.some((f) => f.id === id))
            raiderPoses.delete(id);
    // Wave members enter round-robin, so each column carries one standard
    // until its last marcher falls. Recompute from IDs on load or casualty.
    const fronts = waves[siege.wave - 1]?.entries.length ?? 1;
    let flags = 0;
    for (const f of siege.foes) {
        const wall = f.target ? s.sites.find((h) => h.id === f.target) : undefined;
        const goal = f.path[0] ?? wall ?? s.sites[0];
        const gx = f.x / 5, gz = f.z / 5;
        const target = Math.atan2(gx - goal.x, goal.z - gz);
        const flank = (f.id % 2 ? 1 : -1) * (wall ? 0.513 : 0.287);
        const laneX = gx + flank * Math.cos(target);
        const laneZ = gz + flank * Math.sin(target);
        const pose = raiderPoses.get(f.id) ?? {
            x: laneX,
            z: laneZ,
            turn: target,
            tick,
            cycle: f.id,
        };
        // Keep adjacent shields on alternate sides of the march. Ease into
        // corners over a few ticks instead of jumping every fifth of a tile.
        const dt = Math.max(0, tick - pose.tick);
        const weight = 1 - Math.exp(-dt * 0.69);
        const dx = weight * (laneX - pose.x);
        const dz = weight * (laneZ - pose.z);
        pose.x += dx;
        pose.z += dz;
        pose.turn +=
            Math.atan2(Math.sin(target - pose.turn), Math.cos(target - pose.turn)) *
                weight;
        pose.tick = tick;
        pose.cycle =
            (pose.cycle + (Math.hypot(dx, dz) * Math.PI) / (2 * strideLength)) %
                (2 * Math.PI);
        raiderPoses.set(f.id, pose);
        const { x, z, turn: angle } = pose;
        // Lean into the blow and buckle briefly as an arrow lands. Use the
        // existing impact travel time and keep the feet planted at a wall.
        const wind = wall ? (f.windup + subtick) / 40 : 0;
        let hit = 0;
        for (const shot of siege.shots) {
            const since = tick - shot.tick - 5;
            if (shot.kill ||
                since < 0 ||
                since >= 7 ||
                Math.hypot(shot.to.x - gx, shot.to.z - gz) > 1.2)
                continue;
            hit = Math.max(hit, Math.sin((since * Math.PI) / 7));
        }
        const weightShift = wall
            ? 0.046 * (0.5 + 0.5 * Math.cos(wind * Math.PI * 2))
            : 0.009;
        const gait = walkPose(pose.cycle, wall || siege.result ? 0 : 1, 4 * strideLength, weightShift + 0.047 * hit);
        const c = Math.cos(angle), d = Math.sin(angle);
        const base = {
            x,
            z,
            angle,
            lift: deck(z) + gait.lift,
            limit: 500,
            actor: true,
        };
        for (const k of [-1, 1]) {
            const foot = k === 1 ? gait.right : gait.left;
            instances.push({
                ...base,
                mesh: kit.get("leg"),
                x: x + k * 0.122 * c,
                z: z + k * 0.122 * d,
                swing: foot.hip,
                pivot: 0.59,
                hinge: 0.324,
                bend: foot.knee,
            });
        }
        // Recover, draw back slowly, then drive the axe home on the strike tick.
        const chop = wall
            ? wind < 0.23
                ? 1.13 * (1 - wind / 0.23)
                : wind < 0.85
                    ? -0.94 * Math.sin((((wind - 0.23) / 0.62) * Math.PI) / 2)
                    : -0.94 + 2.07 * ((wind - 0.85) / 0.15) ** 2
            : 0.087 + gait.right.z * 0.61;
        instances.push({
            ...base,
            mesh: kit.get("ironCloak"),
            pivot: 0.68,
            swing: 0.088 +
                chop * 0.154 -
                hit * 0.21 +
                0.018 * Math.sin(0.14 * tick + f.id),
        }, {
            ...base,
            mesh: kit.get("ironShield"),
            pivot: 1.06,
            swing: (wall ? -0.08 - chop * 0.17 : gait.left.z * 0.49) - hit * 0.29,
        }, { ...base, mesh: kit.get("ironAxe"), pivot: 1.06, swing: chop });
        if (!wall && !siege.result && z >= -10 && f.path.length) {
            // Pace the puffs from stride phase. Recede behind the trailing heel
            // along the heading instead of attaching a sprite to the foot.
            const step = pose.cycle / Math.PI;
            for (let k = 0; k < 3; k++) {
                const u = ((step % 1) + k) / 3;
                const side = (Math.floor(step) + k) % 2 ? 0.155 : -0.155;
                const trail = u * strideLength * 6;
                dustPuff(x + trail * d + side * c, 0.13 + 0.241 * u, z - trail * c + side * d, 0.286 + 0.783 * u, u, 0.87, f.id * 2.3 + k);
            }
        }
        const standard = 1 << (f.id % fronts);
        if (!(flags & standard)) {
            flags |= standard;
            instances.push({ ...base, mesh: kit.get("ironStandard") });
            // A black chevron in bone-white cloth, streaming away from the spear.
            // Widen the split towards the two ragged tails.
            const sx = x + 0.331 * d, sz = z - 0.331 * c;
            const cloth = (u, v) => {
                const l = u * (1.06 + 0.57 * Math.abs(v - 0.5) * 2);
                return [
                    sx + 1.208 * l,
                    base.lift +
                        2.723 -
                        0.887 * v -
                        0.13 * u +
                        0.082 * u * Math.sin(t * 5.9 - u * 5),
                    sz +
                        (0.25 + 0.25 * Math.cos(t * 1.13)) * l +
                        0.165 * u * Math.sin(t * 6.1 - u * 7 + v * 0.7) +
                        0.51 * (v - 0.5) * u,
                ];
            };
            for (let j = 0; j < 8; j++) {
                const a = j / 8, b = (j + 1) / 8;
                for (const [u, v, color] of [
                    [0, 0.11, 0xaf303c],
                    [0.11, 0.37, 0xffebbc],
                    [0.37, 0.6, 0x211c33],
                    [0.6, 1, 0xffebbc],
                ]) {
                    quad(cloth(u, a), cloth(u, b), cloth(v, b), cloth(v, a), color);
                }
            }
        }
    }
    for (const shot of siege.shots) {
        const age = tick - shot.tick;
        if (age < 0 || age >= 20)
            continue;
        const { from, to, kill } = shot;
        const length = Math.hypot(to.x - from.x, to.z - from.z);
        const path = (p) => [
            from.x + (to.x - from.x) * p,
            1.16 +
                deck(from.z) * (1 - p) +
                deck(to.z) * p +
                Math.min(3.8, 2.19 + 0.143 * length) * 4 * p * (1 - p),
            from.z + (to.z - from.z) * p,
        ];
        const end = Math.min(1, age / 5);
        // A tapered luminous wake is legible even across dark rooflines.
        for (let i = 0; i < 6; i++) {
            const a = end * (i / 6), b = end * ((i + 1) / 6);
            if (age > 5 + a * 5 || !end || length < 0.01)
                continue;
            beam(path(a), path(b), 0.023 + i * 0.009, i < 2 ? 0xd49e58 : 0x1fff29a);
        }
        if (age < 5 && length > 0.01) {
            const shaft = Math.min(0.67 / length, end);
            if (shaft > 0) {
                beam(path(end - shaft), path(end), 0.053, wood);
                beam(path(end - shaft * 0.2), path(end), 0.085, 0x1ffffdf);
            }
        }
        if (age < 5)
            continue;
        const p = (age - 5) / 15;
        const hit = path(1);
        for (let i = 0; i < (kill ? 11 : 5); i++) {
            const dir = i * 2.39 + shot.tick;
            const spark = (u) => [
                to.x + u * Math.sin(dir),
                hit[1] + u * (1.32 + Math.sin(dir * 2.7)) - u * u * 3.34,
                to.z + u * Math.cos(dir),
            ];
            if (spark(p)[1] > deck(to.z) + 0.12)
                beam(spark(p), spark(p + 0.119), 0.054, i % 2 ? 0x1fffabb : 0x1ff8639);
        }
        if (kill) {
            // The fallen shield tumbles once, landing face up on the road.
            const fall = Math.min(1, p * 1.9);
            instances.push({
                mesh: kit.get("ironShield"),
                x: to.x,
                z: to.z,
                angle: Math.atan2(from.x - to.x, to.z - from.z),
                swing: -Math.PI * 0.5 * fall,
                pivot: 0.85,
                lift: deck(to.z) + 0.26 * Math.sin(fall * Math.PI) - 1.076 * fall,
                limit: 500,
                dissolve: Math.max(0, (p - 0.76) / 0.24),
            });
        }
    }
}
function millFires(x, z, loss, t) {
    // The first ember is on the balcony. Additional fires spread around the
    // windmill as supplies are lost. The flame count is restored on reload.
    for (let i = 0; i < loss; i++) {
        const { x: sx, z: sz } = millEmber({ x, z }, i);
        for (let j = 0; j < 5; j++) {
            const phase = i * 26 + j * 1.31;
            const high = 1.12 + 0.29 * Math.sin(phase + t * 7.2) + 0.28 * loss;
            const ring = (u) => {
                const r = 0.186 * (1 - u * u);
                const a = sx +
                    0.31 * Math.cos(phase) +
                    u * (0.17 + 0.203 * Math.sin(phase - u * 7 + t * 7));
                const b = sz +
                    0.31 * Math.sin(phase) +
                    u * 0.176 * Math.sin(t * 6.18 - u * 6 + phase);
                const y = 3.115 + high * u;
                return [
                    [a - r, y, b],
                    [a, y, b + r],
                    [a + r, y, b],
                    [a, y, b - r],
                ];
            };
            let base = ring(0);
            for (const [k, color] of [
                0x1ffffc1, 0x1ffcd38, 0x1ff8217, 0x1ff3d09,
            ].entries()) {
                const next = ring((k + 1) * 0.25);
                for (let n = 0; n < 4; n++) {
                    const m = (n + 1) % 4;
                    if (k === 3)
                        tri(base[n], base[m], next[n], color);
                    else
                        quad(base[n], base[m], next[m], next[n], color);
                }
                base = next;
            }
            const lift = (t * 0.53 + i * 0.13 + j * 0.2) % 1;
            cone(sx + lift * 1.39, 4.23 + lift * 4.68, sz + 0.194 * Math.sin(phase), 0.047 * (1 - lift), 0.166, 0x1ff9c28, 4);
        }
    }
}
