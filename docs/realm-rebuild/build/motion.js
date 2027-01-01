import { strideLength, walkPose, steer } from "./crowd.js";
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (n, max = 1) => Math.max(-max, Math.min(n, max));
const smooth = (t) => {
    const k = Math.max(0, Math.min(1, t));
    return k * k * (3 - 2 * k);
};
const tau = 2 * Math.PI;
const ease = (dt, speed) => 1 - Math.exp(-speed * dt);
// Render history belongs to a single actor. None of the smoothing or gaze
// targets enter the simulation, save stream, or navigation decisions.
export class VillagerMotion {
    x;
    z;
    speed = 0;
    pace = 0;
    cycle;
    gaze = 0;
    nod = 0;
    lean = 0;
    twist = 0;
    roll = 0;
    crouch = 0;
    gesture = 0;
    load = 0;
    stoop = 0;
    loading = false;
    reach = 0;
    heave = 0;
    drift = 0;
    greeting = 0;
    brace = 0;
    scarf = 0;
    pulse = -1;
    plume;
    // Capture one exhalation at the mouth. Keep the breath in world space
    // when the actor walks away or turns, and freeze it under pause.
    exhale(tick, id, x, y, z, angle, gust) {
        const period = 39 + (id % 7) * 3;
        const breath = tick + id * 23;
        const beat = Math.floor(breath / period);
        const dt = breath - beat * period;
        if (this.pulse !== beat && dt < 5) {
            this.pulse = beat;
            this.plume = {
                x,
                y,
                z,
                dx: -Math.sin(angle) * 0.36 + 0.3 * gust,
                dz: Math.cos(angle) * 0.36 - 0.074 * gust,
                born: tick,
            };
        }
        const p = this.plume;
        if (!p)
            return;
        const age = (tick - p.born) / 15;
        if (age <= 0 || age >= 1)
            return;
        return {
            x: p.x + p.dx * age,
            y: p.y + 0.234 * age * age,
            z: p.z + p.dz * age,
            age,
            radius: 0.103 + age * 0.33,
        };
    }
    tick = -1;
    time = 0;
    clock = 0;
    feet = [
        { x: 0, z: 0, planted: false, step: 0 },
        { x: 0, z: 0, planted: false, step: 0 },
    ];
    constructor(x, z, id) {
        this.x = x;
        this.z = z;
        this.cycle = id;
    }
    pose(s, w, x, z, t, subtick, target, last, bearing, working, reaping, speaking, carrying, towing, flurry = 0) {
        const tick = s.tick + subtick;
        const first = this.tick < 0;
        const dt = first
            ? 1 / 60
            : Math.max(0, Math.min(0.1, t - this.time, (tick - this.tick) / 20));
        this.time = t;
        this.tick = tick;
        this.clock += dt;
        const distance = Math.hypot(x - this.x, z - this.z);
        this.x = x;
        this.z = z;
        const walking = w.path.length > 0 && !w.blocked;
        this.speed +=
            (Math.min(8, distance / Math.max(0.001, dt)) - this.speed) * ease(dt, 14);
        const pace = Math.max(0, Math.min(1, (this.speed - 0.12) / 1.26));
        this.pace += (pace - this.pace) * ease(dt, 18);
        const run = clamp(Math.max(0, this.speed - 1.5) / 2.45);
        const sprint = clamp(Math.max(0, this.speed - 4) / 2.65);
        const stride = 4 * strideLength + 0.86 * run + 0.55 * sprint;
        // At fast-forward, bound the visual cadence to keep knees and arms
        // readable. Normal travel uses actual distance, including on paving.
        this.cycle =
            (this.cycle + tau * Math.min(distance / stride, dt * 3.5)) % tau;
        const turn = wrap(target - last);
        const pivot = this.pace < 0.09 && !walking && !towing && bearing === undefined;
        const facing = last + clamp(turn * ease(dt, 14), dt * (pivot ? 5.8 : 10.8));
        const angle = bearing ?? (towing ? steer(s, x, z, facing, last) : facing);
        const anticipation = w.path[1], corner = w.path[0];
        let ahead = wrap(target - angle);
        if (anticipation && walking) {
            const distance = Math.hypot(corner.x - x, corner.z - z);
            const turn = Math.atan2(corner.x - anticipation.x, anticipation.z - corner.z);
            ahead += wrap(turn - target) * Math.max(0, 1 - distance / 1.12) * 0.73;
        }
        const id = w.id, beat = this.clock * (1.34 + 0.053 * (id % 7)) + id * 2.44;
        const breath = Math.sin(beat) + 0.28 * Math.sin(beat * 1.67);
        const idle = !(walking || working || reaping || carrying || towing);
        // Snow sweeps east across the river. Headwinds catch the coat, while
        // an unladen worker occasionally draws the scarf up to their chin.
        const headwind = flurry > 0
            ? Math.max(0, 0.98 * Math.sin(angle) + 0.18 * Math.cos(angle))
            : 0;
        const exposure = flurry *
            (0.28 + 0.72 * headwind) *
            (0.82 + 0.18 * Math.sin(0.079 * tick - 0.23 * x - 0.054 * z));
        this.brace += (exposure - this.brace) * (first ? 1 : ease(dt, 6));
        const cover = flurry > 0 &&
            !carrying &&
            !towing &&
            !working &&
            !reaping &&
            !speaking &&
            (w.phase === "Collecting provisions" ||
                w.phase === "Meeting the barge" ||
                w.phase === "Meeting the masons" ||
                w.phase === "Going home" ||
                w.phase === "At home" ||
                w.phase === "To the mill");
        const scarf = cover
            ? smooth((Math.sin(beat * 1.81) + 0.39 * this.brace - 0.44) * 2.86) *
                smooth(flurry * 2.1)
            : 0;
        this.scarf += (scarf - this.scarf) * ease(dt, scarf > this.scarf ? 10 : 6);
        const settling = 1 - this.pace;
        const resting = idle && w.phase !== "On watch";
        const glance = Math.sin(0.67 * beat + id) * 0.31 + Math.sin(1.41 * beat) * 0.09;
        // Look at a passing neighbour for a beat, then break eye contact.
        // The glance is limited to the natural forward field of view.
        let interest = glance;
        let neighbour = false;
        if (resting && Math.sin(beat * 0.83) > 0.08) {
            let nearest = 3.8;
            for (const other of s.workers) {
                if (other.id === id || other.phase === "At home")
                    continue;
                const dx = x - other.x / 5, dz = other.z / 5 - z;
                const distance = Math.hypot(dx, dz);
                if (distance < 0.4 || distance >= nearest)
                    continue;
                const aim = wrap(Math.atan2(dx, dz) - angle);
                if (Math.abs(aim) > 1.38)
                    continue;
                nearest = distance;
                interest = clamp(aim, 0.75);
                neighbour = true;
            }
        }
        const scan = resting
            ? interest
            : idle && !s.siege?.foes.length
                ? glance * 1.45
                : 0;
        const gesture = resting && !speaking ? Math.max(0, Math.sin(0.45 * beat + id)) ** 16 : 0;
        this.gesture += (gesture - this.gesture) * ease(dt, 8);
        const greeting = resting && neighbour && !speaking && !w.payment
            ? Math.max(0, Math.sin(beat * 0.83)) ** 4
            : 0;
        this.greeting += (greeting - this.greeting) * ease(dt, 10);
        // Hands lead the bend. Take the strain with the knees before
        // straightening, then cushion the load as the first stride lands.
        const loaded = carrying && !towing;
        const age = w.time + subtick;
        const unloading = w.phase === "Delivering";
        const pickup = w.phase === "Loading stone"
            ? 8
            : w.phase === "Loading timber"
                ? 6
                : w.phase === "Gathering timber"
                    ? s.sites[0].stock
                        ? 6
                        : 20
                    : w.phase === "Harvesting" && !w.cart
                        ? 56
                        : 0;
        this.loading = pickup > 0 && !reaping && age >= pickup - 6;
        const taking = pickup ? smooth((age - pickup + 6) / 5) : 0;
        const release = w.stone ? 6 : 8;
        const lowering = unloading ? smooth(age / (release - 1)) : 0;
        const grasp = unloading
            ? 1 - smooth((age - release) / (12 - release))
            : loaded
                ? 1
                : taking;
        this.reach = grasp;
        // The final sheaf goes into the basket at tick 56, leaving eight
        // ticks for the reaper to rise and turn back towards the mill.
        const scoop = taking * (1 - smooth((age - pickup) / 5));
        const stoop = Math.max(scoop, lowering * (1 - smooth((age - release) / (11 - release))));
        this.stoop +=
            (stoop - this.stoop) *
                (first ? 1 : ease(dt, stoop > this.stoop ? 28 : 10));
        const weight = w.stone ? 1 : w.timber ? 0.78 : 0.4;
        this.load +=
            ((loaded ? weight * grasp : 0) - this.load) * (first ? 1 : ease(dt, 11));
        const swing = Math.sin(this.cycle), pulse = Math.cos(this.cycle * 2);
        // Keep timber level across the shoulders and absorb vertical rebound
        // in the elbows. A heavy block settles lower than a basket of grain.
        this.heave =
            -0.034 * this.load +
                this.pace * (0.014 * Math.sin(this.cycle * 2 - 0.6) - 0.008 * pulse) +
                0.006 * breath;
        this.drift =
            this.pace *
                (0.013 * Math.sin(this.cycle - 0.7) + 0.031 * clamp(turn, 0.7));
        const effort = (working || reaping) && !grasp && !this.loading;
        const stroke = w.phase === "Cutting poles"
            ? Math.sin(((w.time + subtick) * tau) / 7)
            : Math.sin(tick * 0.47);
        const bend = effort ? (reaping ? 0.21 : 0.1) - stroke * 0.078 : 0;
        const fatigue = towing ? (w.cargo ? 0.179 : 0.1) : -0.074 * this.load;
        const lean = bend +
            this.brace * (loaded ? 0.082 : 0.145) +
            0.46 * this.stoop +
            fatigue * (0.65 + 0.35 * this.pace) +
            0.012 * breath +
            this.pace * ((towing ? 0.01 : 0.058) * run + 0.02 * pulse) +
            speaking * 0.048 +
            this.gesture * 0.06;
        const wind = clamp(turn, 0.85) * this.pace;
        const twist = (towing ? 0 : loaded ? 0.029 : 0.118) * this.pace * Math.cos(this.cycle) +
            (effort ? 0.082 * stroke : 0) +
            0.29 * scan +
            0.13 * wind +
            this.greeting * (id % 2 ? -0.15 : 0.15);
        const roll = (idle ? 0.057 * Math.sin(beat * 0.74) : 0) +
            this.pace * ((loaded || towing ? 0.021 : 0.044) * swing - 0.08 * wind);
        const crouch = 0.034 * this.brace +
            0.123 * this.stoop +
            (effort
                ? 0.014 + 0.036 * (1 - stroke)
                : 0.006 * (1 + Math.sin(beat)) * settling + 0.024 * this.load);
        const body = ease(dt, 16);
        this.twist += (twist - this.twist) * body;
        this.lean += (lean - this.lean) * body;
        this.roll += (roll - this.roll) * body;
        this.crouch += (crouch - this.crouch) * body;
        const gaze = clamp(ahead + scan - this.twist + 0.027 * Math.sin(beat * 2.26), 0.65);
        this.gaze += (gaze - this.gaze) * ease(dt, 18);
        const nod = (effort ? 0.11 : loaded ? 0.055 : 0) +
            0.203 * this.brace +
            0.069 * this.scarf +
            0.32 * this.stoop +
            0.11 * this.greeting * Math.sin(beat * 4.1) +
            0.037 * Math.sin(beat * 0.68) +
            speaking * 0.074 * Math.sin(beat * 3.4) -
            0.65 * this.lean;
        this.nod += (nod - this.nod) * ease(dt, 12);
        const c = Math.cos(angle), sn = Math.sin(angle);
        // At a standstill, turn in short alternating steps. Lift the ankle
        // furthest from its neutral stance while the other supports the body.
        if (pivot &&
            dt &&
            Math.abs(turn) > 0.28 &&
            this.feet.every((f) => f.planted)) {
            const offset = (i) => {
                const f = this.feet[i], side = i ? 0.109 : -0.109;
                return Math.hypot(f.x - x - c * side, f.z - z - sn * side);
            };
            const lead = this.feet[offset(0) > offset(1) ? 0 : 1];
            lead.planted = false;
            lead.step = 0.1;
        }
        const plant = (sign, forward, high) => {
            const foot = this.feet[sign > 0 ? 1 : 0];
            const side = 0.109 * sign;
            // Retain a planted ankle in world space while the hips pivot. If the
            // new stance exceeds the width of the hip joint, lift and replant.
            if (pivot)
                high = 0;
            if (high > 0.004)
                foot.planted = false;
            if (foot.planted) {
                const dx = foot.x - x, dz = foot.z - z;
                const local = dz * c - dx * sn, shift = dx * c + dz * sn - side;
                if (Math.abs(shift) < (pivot ? 0.069 : 0.045) &&
                    Math.abs(local) < 0.267 &&
                    Math.abs(local - forward) < (pivot ? 0.119 : 0.09)) {
                    return { z: local, high: 0, shift };
                }
                foot.planted = false;
                foot.step = 0.1;
            }
            if (foot.step > 0) {
                high = Math.max(high, 0.058 * Math.sin(Math.PI * Math.min(0.92, foot.step / 0.135)));
                const fade = foot.step / 0.1;
                foot.step = Math.max(0, foot.step - dt);
                if (pivot) {
                    const dx = foot.x - x, dz = foot.z - z;
                    return {
                        high,
                        z: forward + clamp(dz * c - dx * sn - forward, 0.14) * fade,
                        shift: clamp(dx * c + dz * sn - side, 0.06) * fade,
                    };
                }
            }
            if (high <= 0.004) {
                foot.planted = true;
                foot.x = x + c * side - sn * forward;
                foot.z = z + sn * side + c * forward;
                high = 0;
            }
            return { z: forward, high, shift: 0 };
        };
        return {
            angle,
            ...walkPose(this.cycle, this.pace, stride, this.crouch, plant),
        };
    }
}
// Reach the grip and the string with the same upper/lower lengths as the
// model. The elbow bends in the plane between shoulder and target hand.
export function reachHand(side, [x, y, z]) {
    const dx = side * 0.251 - x;
    const depth = Math.hypot(dx, z);
    const down = 0.998 - y;
    const upper = 0.212, lower = 0.18;
    const elbow = -Math.acos(clamp((depth * depth + down * down - upper * upper - lower * lower) /
        (2 * upper * lower)));
    return {
        yaw: Math.atan2(dx, z),
        swing: Math.atan2(-depth, down) -
            Math.atan2(lower * Math.sin(elbow), upper + lower * Math.cos(elbow)),
        elbow,
    };
}
// The centre of a gloved palm sits 31 mm outside the arm plane and
// 36 mm forward of the wrist. Resolve the lateral offset before solving
// in the elbow plane. The target is relative to the rolled shoulder.
export function grip(side, dx, down, dz) {
    const outside = side * 0.031;
    const forward = Math.sqrt(Math.max(0, dx * dx + dz * dz - outside * outside));
    const upper = 0.212, lower = Math.hypot(0.178, 0.036);
    const angle = -Math.acos(clamp((forward * forward + down * down - upper * upper - lower * lower) /
        (2 * upper * lower)));
    return {
        yaw: Math.atan2(outside, forward) - Math.atan2(dx, dz),
        swing: Math.atan2(-forward, down) -
            Math.atan2(lower * Math.sin(angle), upper + lower * Math.cos(angle)),
        elbow: angle + Math.atan2(0.036, 0.178),
    };
}
export function drawBow(aim, pull) {
    const grip = [
        -0.247 + 0.15 * aim,
        0.786 + 0.29 * aim,
        0.307 + 0.033 * aim,
    ];
    const string = [
        grip[0] + 0.045 * (aim + pull),
        grip[1],
        grip[2] - 0.117 - 0.119 * pull,
    ];
    const hand = [
        0.251 + (string[0] - 0.251) * aim,
        0.629 + (string[1] - 0.629) * aim,
        0.072 + (string[2] - 0.072) * aim,
    ];
    return { grip, string, hand };
}
