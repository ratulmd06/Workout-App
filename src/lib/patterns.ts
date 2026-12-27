import * as THREE from "three";
import { along, type Gym, middle } from "./gym";
import { type Arm, between, type Body, type Leg, type Pose, type V3 } from "./mannequin";
import { MOBILITY } from "./mobility";
import { rad, sag, DOWN, spot, shoulder, plus, reach, onBall, REST, STAND, STAGGER, SEAT, SIT, hinge, pose, mirrorAll, lying, prone, UP, AHEAD, BACK, IN, OUT, type Base, type Options, type Pattern, type Scene } from "./poses";

/**
 * How each kind of exercise moves. An exercise stores a short code such as
 * "bench 45 db": a pattern from this list, then its options. Everything is in
 * meters, for the left side; the person faces +z.
 */
const seated = (o: Options): [Base, (g: Gym) => void] => o.has("sit") ? [SIT, (g) => { g.stool(-0.02, SEAT); if (!o.has("free")) { g.pad([SEAT + 0.08, -0.185], [SEAT + 0.72, -0.2], 0.3); g.rod([0, SEAT - 0.05, -0.18], [0, SEAT + 0.3, -0.24], 0.025); } }] : [STAND, () => {}];

/** A bar, an EZ bar or dumbbells, as the code says. */
function load(g: Gym, o: Options, otherwise: "bar" | "ez" | "db" = "db") {
  const is = o.has("bar") ? "bar" : o.has("ez") ? "ez" : o.has("db") || o.has("hammer") ? "db" : otherwise;
  if (is === "bar") g.barbell(); else if (is === "ez") g.ezBar(o.has("pronated")); else g.dumbbells();
}
const curlRoll = (o: Options) => (o.has("hammer") || o.has("rope") ? 90 : o.has("pronated") ? 158 : o.has("ez") ? 20 : 0);
const LOW: V3 = [0, 0.14, 1.05], HIGH: V3 = [0, 2.12, 0.62];
const jaws = (g: Gym, o: Options, from: V3) => { if (o.has("rope")) g.rope(from); else if (o.has("ez")) g.cableBar(from, 0.3, o.has("pronated") ? "flipped" : "ez"); else if (o.has("single")) g.handles(from); else g.cableBar(from, 0.24); };
const twist = (deg: number): Pick<Arm, "roll"> => ({ roll: deg });

const SQUAT = { top: { hips: [0, 0.985, -0.03], lean: 5, chest: 3, look: 2 }, low: { hips: [0, 0.475, -0.22], lean: 41, chest: 29, look: 10 }, upright: { hips: [0, 0.475, -0.17], lean: 28, chest: 15, look: 6 }, half: { hips: [0, 0.655, -0.22], lean: 38, chest: 27, look: 8 } } satisfies Record<string, Partial<Pose>>;

/** Hands together in front of the chest. */
const CLASPED: Arm = { up: [0.1, -0.8, 0.6], fore: [-0.62, 0.35, 0.75], fingers: [-0.6, 0.6, 0.7], palm: [-1, 0, 0], curl: 0.2 };

const PATTERNS: Record<string, Pattern> = {
  ...MOBILITY,
  // Presses
  bench(o) {
    const tilt = o.number(0), { base, bench, rack } = lying(tilt);
    const dumb = o.has("db") || o.has("hammer"), neutral = o.has("hammer"), close = o.has("close");
    const x = dumb ? 0.34 : close ? 0.17 : tilt > 20 ? 0.36 : 0.38;
    const thumb: V3 = neutral ? [0, 0, -1] : IN;
    const body = pose(base, REST);
    const chest = spot(body, x, tilt > 60 ? 0.46 : tilt > 20 ? 0.42 : tilt < 0 ? 0.33 : 0.36, dumb ? 0.13 : 0.148);
    const low: V3 = o.has("mid") ? plus(chest, [0, 0.13, 0.02]) : chest;
    const pole: V3 = neutral ? [0.35, -1, 0.5] : close ? [0.4, -1, 0.75] : [1, -1, 0.45];
    const top = reach(body, UP, dumb ? 0.2 : x, 0.615);
    const at = (grip: V3): Pose => pose(base, { grip, thumb, pole });
    return {
      lowerFirst: !o.has("mid"), frames: o.has("mid") ? [at(low), at(top)] : [at(top), at(low)],
      view: o.has("head") ? 150 : dumb ? 52 : o.has("lever") ? 50 : tilt > 20 ? 18 : -32,
      build(g) {
        bench(g);
        if (dumb) g.dumbbells();
        else if (o.has("lever")) g.both((s) => { g.handleAt(s, 0.16); const pivot: V3 = [s * 0.5, 1.25, -1.15]; g.rod(pivot, (b) => g.side(b, s).grip.clone().add(new THREE.Vector3(s * 0.1, 0.02, 0)), 0.028); g.rod((b) => g.side(b, s).grip.clone().add(new THREE.Vector3(s * 0.1, 0.02, 0)), (b) => g.side(b, s).grip, 0.017); g.rod([s * 0.5, 0, -1.2], pivot, 0.035); g.rod(pivot, [s * 0.5, 0.05, -0.4], 0.025); });
        else {
          g.barbell();
          if (o.has("smith")) g.rails(top[2]); else rack(g, top, 0.05);
          if (o.has("mid")) g.both((s) => { g.rod([s * 0.6, low[1] - 0.045, low[2] - 0.35], [s * 0.6, low[1] - 0.045, low[2] + 0.3], 0.026, g.accent); g.rod([s * 0.6, 0, low[2] + 0.3], [s * 0.6, low[1] - 0.045, low[2] + 0.3], 0.03); });
          if (o.has("bands")) g.both((s) => g.rod([s * 0.62, 0.02, low[2]], (b) => middle(b).add(new THREE.Vector3(s * 0.62, 0, 0)), 0.012, g.band));
        }
      },
    };
  },
  fly(o) {
    const tilt = o.has("incline") ? 45 : 0, { base, bench } = lying(tilt);
    const thumb: V3 = o.has("neutral") ? BACK : IN;
    return { lowerFirst: true, view: o.has("head") ? 150 : 52, frames: [pose(base, { up: [0.12, 1, 0.05], fore: [-0.18, 1, 0.02], thumb }), pose(base, { up: [1, -0.1, 0.12], fore: [0.95, 0.42, 0.05], thumb })], build(g) { bench(g); g.dumbbells(); } };
  },
  machinePress(o) {
    const slope = o.number(0), base: Base = { ...SIT, lean: -8, chest: -6, look: 0 }, body = pose(base, REST);
    const thumb: V3 = IN;
    const low = spot(body, 0.33, slope > 0 ? 0.42 : slope < 0 ? 0.28 : 0.35, 0.2), high = reach(body, sag(slope), 0.24, 0.6);
    const pole: V3 = slope > 0 ? [0.8, -1, 0] : [1, -0.5, -0.4];
    const pivot: V3 = slope < 0 ? [0.52, 1.95, -0.1] : slope > 0 ? [0.52, 0.5, -0.45] : [0.52, 1.9, 0.15];
    return { view: 25, frames: [pose(base, { grip: low, thumb, pole }), pose(base, { grip: high, thumb, pole })], build(g) { chair(g); levers(g, pivot); } };
  },
  dip(o) {
    const hand: V3 = [0.27, 1.16, 0.06];
    const at = (y: number, z: number, lean: number): Pose => ({ hips: [0, y, z], lean, chest: lean + 4, look: lean * 0.6, arm: { grip: hand, thumb: AHEAD, pole: [0.35, 0.1, -1] }, leg: { thigh: [0.02, -1, -0.12], shin: [0, -0.3, -1], toe: [0, -1, -0.2], knee: AHEAD } });
    return { lowerFirst: true, view: 112, frames: [at(1.32, 0.02, 8), o.has("mid") ? at(1.13, -0.03, 18) : at(1.05, -0.05, 24)], build(g) { g.both((s) => { g.rod([s * 0.27, 1.16, -0.32], [s * 0.27, 1.16, 0.42], 0.021, g.steel); g.rod([s * 0.27, 1.16, 0.42], [s * 0.27, 0, 0.42], 0.03); g.rod([s * 0.27, 0.03, 0.42], [s * 0.27, 0.03, -0.4], 0.028); }); g.rod([-0.27, 0.6, 0.42], [0.27, 0.6, 0.42], 0.026); } };
  },
  dipMachine() {
    const base: Base = { ...SIT, lean: 6, chest: 8, look: 4 }, body = pose(base, REST);
    const pole: V3 = [0.4, 0, -1];
    return { view: 25, frames: [pose(base, { grip: spot(body, 0.3, 0.27, 0.16), thumb: AHEAD, pole }), pose(base, { grip: plus(shoulder(body), [0.09, -0.61, 0.07]), thumb: AHEAD, pole })], build(g) { chair(g, 0.14); levers(g, [0.42, 0.72, -0.5]); } };
  },
  benchDip() {
    const at = (y: number, z: number): Pose => ({ hips: [0, y, z], lean: -4, chest: 0, arm: { grip: [0.24, 0.44, -0.02], fingers: [0, -0.4, 1], palm: DOWN, curl: 0.5, pole: [0.2, 0.1, -1] }, leg: { at: [0.1, 0.09, 1.0], toe: sag(70), knee: UP } });
    return { lowerFirst: true, view: 60, frames: [at(0.6, 0.14), at(0.34, 0.17)], build: (g) => { g.bench([0.385, 0.06], [0.385, -0.24], undefined, 1.1); } };
  },
  pushup(o) {
    const diamond = o.has("diamond");
    const at = (y: number, lean: number): Pose => ({ hips: [0, y, 0], lean, look: lean - 12, arm: { grip: diamond ? [0.085, 0.03, 0.4] : [0.27, 0.03, 0.5], fingers: diamond ? [-0.55, 0, 1] : AHEAD, palm: DOWN, curl: 0.05, pole: diamond ? [0.45, 0.1, -1] : [0.8, 0.2, -1] }, leg: { at: [0.09, 0.15, -0.86], pitch: 62, knee: [0, -1, 0.3] } });
    return { lowerFirst: true, view: 62, frames: [at(0.43, 70), at(0.2, 86)] };
  },

  // Shoulders
  press(o) {
    const [base, seat] = seated(o), body = pose(base, REST);
    if (o.has("bar")) {
      const at = (grip: V3, look = 0): Pose => pose(base, { grip, thumb: IN, pole: [0.75, -1, 0.35] }, { look });
      return { view: 15, frames: [at(spot(body, 0.27, 0.46, 0.17), -10), at(plus(reach(body, UP, 0.27, 0.65), [0, 0, 0.02]))], build(g) { seat(g); g.barbell(); if (!o.has("sit")) g.rack(-0.42, 1.42, { half: 0.68 }); } };
    }
    const neutral = o.has("hammer"), thumb: V3 = neutral ? BACK : IN;
    const low: Arm = { up: neutral ? [0.55, -0.75, 0.6] : [1, -0.35, 0.3], fore: [0.02, 1, 0.02], thumb }, top: Arm = { up: neutral ? [0.12, 1, 0.12] : [0.32, 1, 0.08], fore: [-0.12, 1, 0], thumb };
    return { view: o.has("sit") ? 35 : 8, frames: [pose(base, low), pose(base, top)], build(g) { seat(g); if (o.has("lever")) levers(g, [0.5, 1.15, -0.55]); else g.dumbbells(); } };
  },
  pushPress() {
    const arm = (grip: V3): Arm => ({ grip, thumb: IN, pole: [0.75, -1, 0.35] });
    const body = pose(STAND, REST), dip: Base = { ...STAND, hips: [0, 0.86, -0.04], lean: 6, chest: 2 };
    return { view: 20, seconds: [0.5, 0.45, 1.6], frames: [pose(STAND, arm(spot(body, 0.27, 0.46, 0.17))), pose(dip, arm(spot(pose(dip, REST), 0.27, 0.46, 0.17))), pose(STAND, arm(reach(body, UP, 0.27, 0.65)))], build: (g) => { g.barbell(); } };
  },
  arnold(o) {
    const [base, seat] = seated(o);
    const front: Arm = { up: [0.12, -0.72, 0.75], fore: [0.02, 1, 0.12], thumb: OUT }, open: Arm = { up: [0.95, -0.4, 0.3], fore: [0.02, 1, 0.03], thumb: [-0.35, 0, -1] }, top: Arm = { up: [0.32, 1, 0.08], fore: [-0.12, 1, 0], thumb: IN };
    return { view: o.has("sit") ? 35 : 8, seconds: [0.9, 0.8, 1.1, 1.2], frames: [front, open, top, open].map((a) => pose(base, a)), build(g) { seat(g); g.dumbbells(); } };
  },
  lateral(o) {
    const [base, seat] = seated({ ...o, has: (w) => w === "free" || o.has(w) });
    const side: Arm = { up: [0.16, -1, 0.02], fore: [0.06, -1, 0.14], thumb: AHEAD }, before: Arm = { up: [0.1, -1, 0.12], fore: [-0.16, -1, 0.34], thumb: IN };
    const top: Arm = { up: [1, 0.02, 0.16], fore: [1, -0.02, 0.32], thumb: AHEAD };
    if (o.has("elbow")) return { view: 8, frames: [pose(STAND, { up: [0.2, -1, 0], fore: [0.05, 0.05, 1], thumb: UP }), pose(STAND, { up: [1, 0.02, 0.1], fore: [0.12, 0, 1], thumb: [-0.15, 1, 0] })], build: (g) => { g.dumbbells(); } };
    if (o.has("bent")) return { view: 20, frames: [pose(SIT, { up: [0.25, -1, 0], fore: [0.1, 0.05, 1], thumb: UP }), pose(SIT, { up: [1, 0, 0.1], fore: [0.1, 0, 1], thumb: [-0.1, 1, 0] })], build(g) { chair(g); g.both((s) => { g.follow(new THREE.Group().add(g.tube(0.05, 0.16, g.leather, 24)), (b) => along(b.left.fingers, g.side(b, s).elbow.clone().add(new THREE.Vector3(s * 0.085, -0.02, 0.06)))); g.handleAt(s, 0.12); g.rod([s * 0.2, 1.02, -0.36], (b) => g.side(b, s).elbow.clone().add(new THREE.Vector3(s * 0.1, -0.02, 0)), 0.022); g.rod([s * 0.2, 0, -0.38], [s * 0.2, 1.05, -0.36], 0.03); }); } };
    if (o.has("lever")) return { view: 150, frames: [pose(STAND, side), pose(STAND, top)], build(g) { g.both((s) => { g.handleAt(s, 0.14); const pivot: V3 = [s * 0.2, 1.42, 0.42]; g.rod(pivot, (b) => g.side(b, s).grip.clone().add(new THREE.Vector3(0, 0, 0.24)), 0.022); g.rod((b) => g.side(b, s).grip.clone().add(new THREE.Vector3(0, 0, 0.24)), (b) => g.side(b, s).grip, 0.016); }); g.rod([0, 0, 0.5], [0, 1.7, 0.5], 0.05); g.box([0.6, 0.1, 0.1], [0, 1.42, 0.47]); g.pad([0.95, 0.2], [1.3, 0.2], 0.26); g.rod([0, 1.12, 0.22], [0, 1.12, 0.5], 0.025); g.box([0.7, 0.05, 0.7], [0, 0.0, 0.3]); } };
    return { view: o.has("sit") ? 35 : 5, frames: [pose(base, o.has("front") ? before : side), pose(base, top)], build(g) { seat(g); g.dumbbells(); } };
  },
  cableLateral(o) {
    const lean = o.has("lean");
    const base: Base = lean ? { hips: [0.1, 0.965, 0], lean: 2, chest: 1, tip: -17, leg: { at: [-0.06, 0.093, 0], out: 6 }, legR: { at: [0.2, 0.093, 0.02], out: 6 } } : STAND;
    const armR: Arm = lean ? { grip: [0.42, 1.2, 0.04], thumb: UP, pole: [0, -1, -0.3] } : { grip: [0.2, 1.02, 0.08], fingers: [-0.7, -0.4, 0.3], palm: [-0.9, 0, -0.2], curl: 0.2, pole: [1, 0, -0.3] };
    const low: Arm = { up: [lean ? -0.12 : -0.05, -1, 0.26], fore: [-0.4, -1, 0.3], thumb: [-0.6, 0.1, 1] }, top: Arm = { up: [1, lean ? -0.02 : 0.02, 0.16], fore: [1, 0, 0.3], thumb: AHEAD };
    return { view: 14, frames: [pose(base, low, { armR }), pose(base, top, { armR })], build(g) { g.tower(-0.5, 0.05, 0.12, 2.1); if (lean) { g.rod([-0.42, 0.9, 0.04], [-0.42, 1.5, 0.04], 0.017, g.steel); for (const y of [0.92, 1.48]) g.rod([-0.42, y, 0.04], [-0.6, y, 0.05], 0.014, g.steel); } g.handles([-0.48, 0.12, 0.05], "left"); } };
  },
  frontRaise(o) {
    if (o.has("ez")) return { view: 34, frames: [pose(STAND, { up: [0.05, -1, 0.1], fore: [0, -1, 0.16], thumb: OUT }), pose(STAND, { up: [0.03, 0.12, 1], fore: [0, 0.2, 1], thumb: OUT })], build: (g) => { g.ezBar(); } };
    if (o.has("db")) return { view: 40, frames: [pose(STAND, { up: [0.1, -1, 0.1], fore: [0, -1, 0.2], thumb: IN }), pose(STAND, { up: [0.02, 0.02, 1], fore: [-0.05, 0.05, 1], thumb: IN })], build: (g) => { g.dumbbells(); } };
    const base: Base = { ...STAND, hips: [0, 0.975, 0.02], leg: { at: [0.2, 0.093, 0.02], out: 10 } };
    return { view: -48, frames: [pose(base, { up: [-0.12, -1, 0.12], fore: [-0.38, -1, 0.2], thumb: [-0.25, -0.1, 1] }), pose(base, { up: [-0.14, 0.05, 1], fore: [-0.34, 0.1, 1], thumb: [-0.3, 1, 0] })], build(g) { g.tower(0, -0.85, 0.12); const from: V3 = [0, 0.12, -0.83], under: V3 = [0, 0.62, 0.0]; g.cable(from, (b) => (middle(b).y < 1 ? new THREE.Vector3(0, Math.min(0.62, middle(b).y - 0.12), 0.02) : new THREE.Vector3(...under))); g.rope([0, 0.62, 0]); } };
  },
  /** Lying back on a bench: raise forward, or out to the sides. */
  lyingRaise(o) {
    const { base, bench } = lying(45), low: Arm = { up: [0.12, -1, 0.02], fore: [0.02, -1, 0.1], thumb: o.has("front") ? AHEAD : IN };
    return { view: 45, frames: [pose(base, low), pose(base, o.has("front") ? { up: [0.03, 0.2, 1], fore: [-0.02, 0.26, 1], thumb: UP } : { up: [1, 0.05, 0.12], fore: [1, 0.05, 0.25], thumb: [-0.1, 0.35, 1] })], build(g) { bench(g); g.dumbbells(); } };
  },
  sixWay(o) {
    const [base, seat] = seated(o);
    const down: Arm = { up: [0.16, -1, 0], fore: [0.06, -1, 0.14], thumb: AHEAD }, out: Arm = { up: [1, 0, 0.12], fore: [1, 0, 0.24], thumb: [-0.2, 0.1, 1] }, front: Arm = { up: [0.05, 0, 1], fore: [0, 0.02, 1], thumb: [-1, 0.5, 0] }, over: Arm = { up: [0.18, 1, 0.08], fore: [-0.05, 1, 0], thumb: [-1, 0, -0.6] };
    return { view: 12, seconds: [1, 0.9, 1, 1, 0.9, 1.2], frames: [down, out, front, over, front, out].map((a) => pose(base, a)), build(g) { seat(g); g.dumbbells(); } };
  },
  upright(o) {
    if (o.has("db")) return { view: 8, frames: [pose(STAND, { grip: [0.13, 0.84, 0.15], thumb: IN, pole: [1, 0, -0.35] }), pose(STAND, { grip: [0.24, 1.31, 0.17], thumb: IN, pole: [1, 0.75, 0.05] })], build: (g) => { g.dumbbells(); } };
    const cabled = o.has("cable"), wide = o.has("wide"), rope = cabled && !wide, x = rope ? 0.05 : wide ? 0.4 : 0.2;
    const arm = (y: number, z: number, pole: V3): Arm => ({ grip: [x, y, z], thumb: rope ? [-1, -0.35, 0] : IN, pole });
    const top = arm(rope ? 1.36 : wide ? 1.23 : 1.33, rope ? 0.22 : 0.18, [1, wide ? 0.35 : 0.75, 0.05]);
    return { view: cabled ? 55 : 15, frames: [pose(STAND, arm(rope ? 0.86 : wide ? 0.87 : 0.83, 0.14, [1, 0, -0.35])), pose(STAND, top)], build(g) { if (cabled) { g.tower(0, LOW[2], LOW[1]); if (rope) g.rope(LOW); else g.cableBar(LOW, 0.55); } else g.barbell({ r: 0.17 }); } };
  },
  swordDraw() {
    const base: Base = { ...STAND, leg: { at: [0.16, 0.093, 0.02], out: 12 } }, pivot: V3 = [1.35, 0.05, 0.4];
    const armR: Arm = { grip: [0.21, 1.03, 0.06], fingers: [-0.5, -0.3, 0.8], palm: [-0.9, 0, -0.2], curl: 0.25, pole: [1, 0, -0.3] };
    return { view: 30, frames: [pose(base, { up: [-0.35, -1, 0.42], fore: [-0.62, -0.75, 0.3], thumb: [1, -0.7, 0.2] }, { armR, turn: -18, chest: 6 }), pose(base, { up: [0.95, 0.25, 0.4], fore: [0.85, 0.6, 0.12], thumb: [0.35, -1, 0.2] }, { armR, turn: 14 })], build(g) { const end = (b: Body) => { const d = b.left.grip.clone().sub(new THREE.Vector3(...pivot)).normalize(); return b.left.grip.clone().addScaledVector(d, 0.09); }; g.rod(pivot, end, 0.024, g.steel); g.box([0.4, 0.06, 0.4], [pivot[0], 0.03, pivot[2]], g.rubber); } };
  },
  externalRotation() {
    const base: Base = { hips: [0, 0.99, 0], lean: 4, chest: 2, leg: { thigh: [0, -1, 0.3], shin: [0, -1, -0.35], toe: [0, -0.5, 1] }, legR: { thigh: [0, -1, 0.55], shin: [0, -1, -0.6], toe: [0, -0.5, 1] } };
    const armR: Arm = { up: [0.12, 0.75, 0.5], fore: [-0.45, 0.6, -0.55], fingers: [-0.6, 0.5, -0.5], palm: [-0.6, 0.2, 0.4], curl: 0.2 };
    return { view: 0, roll: { degrees: 90, at: [0.8, 0.2, 0] }, frames: [pose(base, { up: [0.06, -1, 0.06], fore: [-0.5, -0.06, 1], thumb: UP }, { armR }), pose(base, { up: [0.06, -1, 0.06], fore: [0.95, -0.02, 0.6], thumb: UP }, { armR })], build: (g) => { g.dumbbells("left"); } };
  },
  /** On one side on the floor, head on the lower arm; the long top arm lifts from the floor to over the shoulder. */
  powell() {
    const base: Base = { hips: [0, 0.99, 0], lean: 4, chest: 2, leg: { thigh: [0, -1, 0.45], shin: [0, -1, -0.5], toe: [0, -0.5, 1] }, legR: { thigh: [0, -1, 0.2], shin: [0, -1, -0.3], toe: [0, -0.5, 1] } };
    const under: Arm = { up: [0.12, 0.75, 0.5], fore: [-0.45, 0.6, -0.55], fingers: [-0.6, 0.5, -0.5], palm: [-0.6, 0.2, 0.4], curl: 0.2 };
    return { view: 0, roll: { degrees: -90, at: [-0.8, 0.2, 0] }, frames: [pose(base, under, { armR: { up: [-0.42, 0.3, 0.85], fore: [-0.34, 0.3, 0.9], thumb: UP } }), pose(base, under, { armR: { up: [1, 0.12, 0.12], fore: [1, 0.12, 0.18], thumb: UP } })], build: (g) => { g.follow(g.dumbbell(), g.inHand(-1)); } };
  },
  shrug: () => ({ view: 20, frames: [0, 0.06].map((shrug) => pose(STAND, { up: [0.14, -1, 0], fore: [0.04, -1, 0.06], thumb: AHEAD }, { shrug })), build: (g) => { g.dumbbells(); } }),
  bandApart() {
    const chest = (b: Body) => { const m = middle(b); const front = new THREE.Vector3(0, 0, 0.14).applyMatrix4(b.spine(0.42)); return m.z > front.z ? m : new THREE.Vector3(0, m.y, front.z); };
    return { view: 12, frames: [pose(STAND, { up: [0.05, -0.02, 1], fore: [-0.05, 0.02, 1], thumb: IN }), pose(STAND, { up: [1, 0, 0.12], fore: [1, 0, 0.12], thumb: [-0.12, 0, 1] })], build(g) { g.both((s) => g.rod((b) => g.side(b, s).grip, chest, 0.009, g.band)); g.both((s) => { g.follow(new THREE.Group().add(g.tube(0.012, 0.12, g.band)), g.inHand(s)); }); } };
  },

  // Rear shoulders and traps
  rearRaise(o) {
    const sit = o.has("sit"), swing = o.has("swing");
    const base: Base = sit ? { hips: [0, SEAT + 0.12, -0.1], lean: swing ? 50 : 66, chest: swing ? 52 : 70, look: 40, leg: { at: [0.1, 0.093, 0.36], out: 6 } } : hinge(14);
    const low: Arm = swing ? { up: [0.22, -1, 0.05], fore: [0.05, -1, 0.05], thumb: IN } : { up: [0.12, -1, 0.04], fore: [0.02, -1, 0.08], thumb: AHEAD };
    const top: Arm = swing ? { up: [0.95, -0.75, -0.22], fore: [0.85, -0.8, -0.15], thumb: [-0.7, -0.5, 0.2] } : { up: [1, 0.05, 0.1], fore: [1, -0.05, 0.22], thumb: AHEAD };
    if (o.has("one")) {
      const armR: Arm = { grip: [0.2, 0.72, 0.42], fingers: AHEAD, palm: DOWN, curl: 0.1, pole: [0.4, -0.3, -1] };
      return { view: 28, frames: [pose(base, low, { armR }), pose(base, top, { armR })], build(g) { g.bench([0.665, 0.2], [0.665, 1.1]); g.dumbbells("left"); } };
    }
    return { view: swing ? 60 : 26, seconds: swing ? [0.55, 0.75] : undefined, frames: [pose(base, low), pose(base, top)], build(g) { if (sit) g.bench([SEAT - 0.035, -0.02], [SEAT - 0.035, -0.95]); g.dumbbells(); } };
  },
  /** Chest on a bench, arms out to the sides. */
  chestRaise(o) {
    const { base, bench } = prone(o.has("steep") ? 58 : 35);
    if (o.has("rear")) {
      const swing = o.has("swing"), low: Arm = { up: [swing ? 0.25 : 0.1, -1, 0.05], fore: [0.02, -1, 0.05], thumb: IN };
      return { view: 55, seconds: swing ? [0.55, 0.75] : undefined, frames: [pose(base, low), pose(base, swing ? { up: [0.9, -0.62, 0.02], fore: [0.85, -0.7, 0.05], thumb: [-0.6, -0.75, 0.1] } : { up: [1, 0.05, 0.1], fore: [1, 0, 0.16], thumb: [0.05, -1, 0.35] })], build(g) { bench(g); g.dumbbells(); } };
    }
    return { view: 48, frames: [pose(base, { up: [0.12, -1, 0.05], fore: [0.02, -1, 0.1], thumb: AHEAD }), pose(base, { up: [1, 0.06, 0.12], fore: [1, 0, 0.28], thumb: AHEAD })], build(g) { bench(g); g.dumbbells(); } };
  },
  cableRearFly(o) {
    if (o.has("lying")) {
      const { base, bench } = lying(0), body = pose(base, REST), from: V3 = [0, 2.1, 0.75];
      return { view: 55, frames: [pose(base, { grip: reach(body, sag(62), 0.05, 0.6), thumb: [-1, 0.2, -0.3], pole: [1, -0.4, 0.2] }), pose(base, { grip: spot(body, 0.2, 0.64, 0.16), thumb: [-1, 0, -0.2], pole: [1, -0.3, 0.2] })], build(g) { bench(g); g.tower(0, 0.95, 2.1); g.rope(from); } };
    }
    const from: V3 = [-1.05, 1.42, 0.3], armR: Arm = { grip: [0.62, 1.2, 0.18], thumb: UP, pole: [0.2, -1, -0.4] };
    return { view: 5, frames: [pose(STAND, { up: [-0.55, 0, 0.85], fore: [-0.75, 0.02, 0.65], thumb: UP }, { armR }), pose(STAND, { up: [1, 0.02, 0.1], fore: [1, 0, 0.22], thumb: [-0.2, 1, 0] }, { armR })], build(g) { g.tower(-1.05, 0.3, 1.42); g.rod([-0.62, 0, 0.18], [-0.62, 1.75, 0.18], 0.017, g.steel); g.handles(from, "left"); } };
  },
  pecDeck(o) {
    const rear = o.has("rear"), base: Base = rear ? { ...SIT, lean: 3, chest: 3, leg: { at: [0.24, 0.093, 0.25], out: 20 } } : SIT;
    const thumb = (inward: boolean): V3 => ((rear || o.has("pronated")) && !o.has("neutral") ? (inward ? IN : [-0.12, 0, 1]) : inward ? UP : UP);
    const front: Arm = { up: [0.05, 0, 1], fore: [-0.08, 0, 1], thumb: thumb(true) }, wide: Arm = { up: [1, 0, 0.12], fore: [1, 0, rear ? 0.18 : 0.4], thumb: thumb(false) };
    return { view: rear ? 60 : 25, lowerFirst: false, frames: (rear ? [front, wide] : [wide, front]).map((a) => pose(base, a)), build(g) { if (rear) { g.stool(-0.02, SEAT); g.pad([0.85, 0.185], [1.18, 0.2], 0.26); g.rod([0, 1.0, 0.24], [0, 1.0, 0.75], 0.03); g.rod([0, 0, 0.75], [0, 1.95, 0.75], 0.045); g.rod([0, 1.95, 0.75], [0, 1.95, 0], 0.04); } else { chair(g); g.rod([0, 0, -0.4], [0, 1.95, -0.4], 0.045); g.rod([0, 1.95, -0.4], [0, 1.95, 0], 0.04); } g.both((s) => { g.handleAt(s, 0.15); const high = (b: Body) => { const p = g.side(b, s).grip.clone(); p.y = 1.8; return p.multiply(new THREE.Vector3(1.08, 1, 1)); }; g.rod([s * 0.12, 1.95, 0], (b) => high(b), 0.024); g.rod(high, (b) => g.side(b, s).grip.clone().addScaledVector(g.side(b, s).fingers, 0.02), 0.02); }); } };
  },
  cableFly(o) {
    const y = o.has("high") ? 2.05 : o.has("low") ? 0.14 : 1.3;
    if (o.has("bench")) {
      const { base, bench } = lying(45), thumb: V3 = [0, 0.75, -0.65];
      return { view: 8, frames: [pose(base, { up: [1, -0.05, 0.2], fore: [0.95, 0.12, 0.2], thumb }), pose(base, { up: [0.12, 0.78, 0.66], fore: [-0.42, 0.72, 0.6], thumb })], build(g) { bench(g); g.both((s) => { const from: V3 = [s * 1.25, 0.95, 0.05]; g.tower(s * 1.27, 0.05, 0.95); g.handleAt(s); const h = (b: Body) => g.side(b, s); const tip = (b: Body) => h(b).grip.clone().addScaledVector(new THREE.Vector3(...from).sub(h(b).grip).normalize(), 0.11); g.both((e) => g.rod((b) => h(b).grip.clone().addScaledVector(h(b).thumb, e * 0.06), tip, 0.007, g.rubber)); g.cable(from, tip); }); } };
    }
    const base: Base = { ...STAGGER, lean: 8, chest: 8, look: 2 };
    const [wide, close]: [Arm, Arm] = o.has("high") ? [{ up: [1, 0.12, 0.05], fore: [0.95, 0.42, 0.22], thumb: UP }, { up: [0.12, -0.75, 0.65], fore: [-0.48, -0.55, 0.6], thumb: [0, 0.6, 0.6] }]
      : o.has("low") ? [{ up: [0.85, -0.7, 0], fore: [0.8, -0.65, 0.25], thumb: [0.3, 0.4, 1] }, { up: [0.05, -0.12, 1], fore: [-0.5, 0.35, 0.9], thumb: [0.9, 0.3, 0] }]
      : [{ up: [1, -0.08, 0.05], fore: [0.95, 0.02, 0.32], thumb: UP }, { up: [0.12, -0.2, 1], fore: [-0.52, -0.02, 0.9], thumb: UP }];
    return { view: 5, frames: [pose(base, wide), pose(base, close)], build(g) { g.both((s) => { g.tower(s * 1.3, -0.12, y); }); g.both((s) => { g.handleAt(s); const h = (b: Body) => g.side(b, s); const from: V3 = [s * 1.28, y, -0.12]; const tip = (b: Body) => h(b).grip.clone().addScaledVector(new THREE.Vector3(...from).sub(h(b).grip).normalize(), 0.11); g.both((e) => g.rod((b) => h(b).grip.clone().addScaledVector(h(b).thumb, e * 0.06), tip, 0.007, g.rubber)); g.cable(from, tip); }); } };
  },
  facePull(o) {
    const sit = o.has("sit"), base: Base = sit ? { hips: [0, 0.4, 0], lean: -6, chest: -4, look: 0, leg: { at: [0.12, 0.3, 0.78], toe: sag(75, 0.1), knee: UP } } : { ...STAGGER, lean: -3, chest: -3, look: 0 };
    const body = pose(base, REST), y = sit ? 1.1 : 1.72, from: V3 = [0, y, sit ? 1.45 : 1.25];
    const far = reach(body, sag(sit ? 14 : 16), 0.06, 0.62), near = spot(body, 0.2, 0.62, 0.11);
    return { view: 65, frames: [pose(base, { grip: far, thumb: [-1, 0, -0.2], pole: [1, -0.5, 0] }), pose(base, { grip: near, thumb: [-0.9, 0.2, -0.3], pole: [1, 0.05, -0.35] })], build(g) { g.tower(0, from[2], y); g.rope(from); if (sit) { g.bench([0.245, -0.2], [0.245, 0.3]); g.box([0.5, 0.34, 0.03], [0, 0.31, 0.885]); } } };
  },
  proneY(o) {
    const { base, bench } = prone(35);
    return { view: 55, frames: [pose(base, { up: [0.1, -1, 0.1], fore: [0.02, -1, 0.1], thumb: AHEAD }), pose(base, { up: [0.5, 0.52, 0.85], fore: [0.45, 0.55, 0.85], thumb: [-0.1, 0.85, -0.55] })], build(g) { bench(g); load(g, o); } };
  },
  /** The right arm works, the left hand rests on the stomach. */
  cableY() {
    const from: V3 = [-0.12, 0.14, 0.95], rest: Arm = { grip: [0.06, 1.12, 0.16], fingers: [-1, 0.1, 0.05], palm: [0, 0, -1], curl: 0.1, pole: [1, -0.5, -0.4] };
    return { view: 48, frames: [pose(STAND, rest, { armR: { up: [-0.02, -0.62, 0.78], fore: [-0.1, -0.5, 0.85], thumb: [0, 0.8, 0.6] } }), pose(STAND, rest, { armR: { up: [0.34, 0.95, 0.22], fore: [0.28, 1, 0.16], thumb: [0, 0.2, -1] } })], build(g) { g.tower(0.0, 1.0, 0.14); g.handles(from, "right"); } };
  },

  // Pulls
  pulldown(o) {
    const wide = o.has("wide"), under = o.has("under"), v = o.has("vbar"), lean = o.has("lean");
    const x = wide ? 0.45 : v ? 0.055 : under ? 0.19 : lean ? 0.24 : 0.29;
    const back = lean ? -30 : -9;
    const base: Base = { hips: [0, SEAT + 0.12, 0], lean: lean ? -26 : -5, chest: back, look: lean ? -30 : -16, leg: { at: [0.15, 0.093, 0.4], out: 10 } }, body = pose(base, REST);
    const neutral = v || o.has("neutral"), thumb: V3 = neutral ? BACK : o.has("ez") ? [0.94, 0, -0.34] : under ? OUT : IN;
    const pole: V3 = v || under || lean ? [0.35, -1, 0.1] : [1, -1, 0];
    const from: V3 = [0, 2.35, lean ? 0.42 : 0.24];
    const top = reach(body, lean ? [0, 1, 0.42] : [0, 1, 0.16], x, 0.655), low = spot(body, x, 0.42, wide ? 0.17 : 0.165), up: V3 = [x, low[1] + 0.2, low[2] + 0.05];
    const at = (grip: V3): Pose => pose(base, { grip, thumb, pole });
    const quarter = o.has("quarter");
    if (o.has("one")) {
      const line: V3 = [0.1, 2.35, 0.24], armR: Arm = { grip: [0.17, 0.79, 0.36], thumb: IN, pole: [0.8, -1, -0.3] };
      return { view: 35, frames: [reach(body, [0, 1, 0.16], 0.16, 0.655), spot(body, 0.2, 0.36, 0.16)].map((grip) => pose(base, { grip, thumb: BACK, pole: [0.35, -1, 0.1] }, { armR })), build(g) { thighPad(g); g.handles(line, "left"); } };
    }
    return { view: quarter ? -150 : 35, seconds: quarter ? [1.2, 0.6, 0.6, 1.9] : undefined, frames: (quarter ? [top, low, up, low] : [top, low]).map(at), build(g) {
      thighPad(g);
      if (v) g.vGrip(from); else if (neutral) { g.both((s) => { g.handleAt(s, 0.13); g.rod((b) => g.side(b, s).grip.clone().addScaledVector(b.left.fingers.clone().add(b.right.fingers).normalize(), 0.07), (b) => middle(b).addScaledVector(b.left.fingers.clone().add(b.right.fingers).normalize(), 0.09), 0.013, g.steel); g.both((e) => g.rod((b) => g.side(b, s).grip.clone().addScaledVector(g.side(b, s).thumb, e * 0.06), (b) => g.side(b, s).grip.clone().addScaledVector(b.left.fingers.clone().add(b.right.fingers).normalize(), 0.07), 0.009, g.steel)); }); g.cable(from, (b) => middle(b).addScaledVector(b.left.fingers.clone().add(b.right.fingers).normalize(), 0.09)); }
      else g.cableBar(from, wide ? 0.62 : 0.5, o.has("ez") ? "ez" : undefined);
    } };
  },
  pullup(o) {
    const neutral = o.has("neutral"), under = o.has("under"), x = neutral ? 0.2 : under ? 0.21 : 0.3, bar = 2.2;
    const at = (y: number, z: number, lean: number): Pose => ({ hips: [0, y, z], lean, chest: lean - 6, look: -12, arm: { grip: [x, bar, 0], thumb: neutral ? BACK : under ? OUT : IN, pole: under || neutral ? [0.3, -1, 0.5] : [1, -1, 0.15] }, leg: { thigh: [0.02, -1, 0.02], shin: [0, -1, -0.3], toe: [0.05, -1, 0.35], knee: AHEAD } });
    return { view: 6, frames: [at(1.13, -0.04, 0), at(1.6, -0.15, -9)], build(g) {
      if (neutral) { g.both((s) => g.rod([s * x, bar, -0.16], [s * x, bar, 0.16], 0.016, g.steel)); g.rod([-0.62, bar + 0.02, -0.18], [0.62, bar + 0.02, -0.18], 0.022); } else g.rod([-0.62, bar, 0], [0.62, bar, 0], 0.0155, g.steel);
      g.both((s) => { g.rod([s * 0.62, 0, -0.18], [s * 0.62, bar + 0.05, -0.18], 0.034); g.rod([s * 0.62, bar, -0.18], [s * 0.62, bar, 0.02], 0.024); g.box([0.08, 0.04, 0.7], [s * 0.62, 0.02, -0.18]); });
    } };
  },
  row(o) {
    if (o.has("one") && o.has("high")) {
      const base: Base = { hips: [0, 0.9, -0.28], lean: 70, chest: 72, look: 76, leg: { at: [0.17, 0.093, -0.42], out: 8 }, legR: { at: [0.13, 0.093, -0.12], out: 8 } };
      const armR: Arm = { grip: [-0.06, 1.0, 0.42], fingers: [-1, 0, 0.15], palm: DOWN, curl: 0.1, pole: [1, 0.1, 0.4] };
      return { view: 80, frames: [pose(base, { up: [0.05, -1, 0.05], fore: [0, -1, 0.05], thumb: AHEAD }, { armR }), pose(base, { up: [0.18, 0.35, -1], fore: [0, -1, 0.05], thumb: AHEAD }, { armR })].map(mirrorAll), build(g) { g.bench([0.46, 0.72], [0.95, 0.38], [[0.42, 0.75], [0.44, 1.1]]); g.follow(g.dumbbell(), g.inHand(-1)); } };
    }
    if (o.has("one") && o.has("incline")) {
      const base: Base = { hips: [0, 0.87, -0.3], lean: 68, chest: 70, look: 74, leg: { at: [0.2, 0.093, -0.36], out: 8 }, legR: { at: [0.09, 0.5, -0.66], toe: [0, -0.1, -1], knee: [0, -1, 0.5] } };
      const armR: Arm = { grip: [-0.06, 1.0, 0.4], fingers: [-1, 0, 0.15], palm: DOWN, curl: 0.1, pole: [1, 0.1, 0.4] };
      return { view: -60, frames: [pose(base, { up: [0.05, -1, 0.05], fore: [0, -1, 0.05], thumb: AHEAD }, { armR }), pose(base, { up: [0.12, 0.35, -1], fore: [0, -1, 0.05], thumb: AHEAD }, { armR })], build(g) { g.bench([0.45, -0.12], [0.94, 0.42], [[0.41, -0.75], [0.41, -0.16]]); g.dumbbells("left"); } };
    }
    if (o.has("one")) {
      const base: Base = { hips: [0, 0.83, -0.2], lean: 80, look: 66, leg: { at: [0.2, 0.093, -0.26], out: 8 }, legR: { at: [0.09, 0.5, -0.6], toe: [0, -0.1, -1], knee: [0, -1, 0.5] } };
      const armR: Arm = { grip: [0.16, 0.46, 0.3], fingers: AHEAD, palm: DOWN, curl: 0.05, pole: [0.3, 0, -1] };
      return { view: -60, frames: [pose(base, { up: [0.05, -1, 0.05], fore: [0, -1, 0.05], thumb: AHEAD }, { armR }), pose(base, { up: [0.18, 0.4, -1], fore: [0, -1, 0.05], thumb: AHEAD }, { armR })], build(g) { g.bench([0.41, -0.75], [0.41, 0.5]); g.dumbbells("left"); } };
    }
    const land = o.has("landmine"), smith = o.has("smith"), under = o.has("under"), base = hinge(o.number(18)), body = pose(base, REST), x = land ? 0.06 : smith ? 0.34 : under ? 0.25 : 0.28, thumb: V3 = land ? AHEAD : under ? OUT : IN;
    const at = (grip: V3): Pose => pose(base, { grip, thumb, pole: land || under ? [0.25, 0.5, -1] : [0.7, 0.5, -1] });
    const high = spot(body, x, land ? 0.24 : 0.17, 0.17), low = reach(body, [0, -1, 0.06], x, 0.62);
    if (smith) low[2] = high[2]; // The rails only let it go straight up and down.
    return { view: smith ? -34 : 24, frames: [at(low), at(high)], build(g) { if (smith) g.rails(high[2]); if (land) { const tip = (b: Body) => middle(b).add(new THREE.Vector3(0, -0.05, 0.12)); g.rod([0, 0.05, -1.35], tip, 0.024, g.steel); g.both((s) => g.handleAt(s)); g.rod((b) => b.left.grip, (b) => b.right.grip, 0.012, g.steel); g.follow(turnedPlate(g), (b) => along(tip(b).sub(new THREE.Vector3(0, 0.05, -1.35)), tip(b))); } else g.barbell(); } };
  },
  /** Bent over with the elbows out to the sides. */
  wideRow(o) {
    const base = hinge(6);
    if (o.has("one")) {
      const b: Base = { hips: [0, 0.83, -0.24], lean: 74, look: 58, leg: { at: [0.26, 0.093, -0.32], out: 10 }, legR: { at: [0.08, 0.47, -0.62], toe: [0, -0.15, -1], knee: [0, -1, 0.6] } };
      const armR: Arm = { grip: [0.06, 0.775, 0.36], fingers: [0, 0.35, 1], palm: [0, -1, 0.35], curl: 0.1, pole: [0.5, 0, -1] };
      return { view: 28, frames: [pose(b, { up: [0.1, -1, 0.05], fore: [0, -1, 0], thumb: IN }, { armR }), pose(b, { up: [1, 0.25, -0.12], fore: [0.02, -1, 0], thumb: [-1, 0, 0.1] }, { armR })], build(g) { g.bench([0.45, -0.28], [0.79, 0.55], [[0.42, -0.78], [0.42, -0.34]]); g.dumbbells("left"); } };
    }
    if (o.has("db")) return { view: 12, frames: [pose(base, { up: [0.14, -1, 0.05], fore: [0, -1, 0.02], thumb: IN }), pose(base, { up: [1, 0.3, -0.35], fore: [0.02, -1, 0.02], thumb: IN })], build: (g) => { g.dumbbells(); } };
    const body = pose(base, REST), at = (grip: V3): Pose => pose(base, { grip, thumb: IN, pole: [1, 0.55, -0.05] });
    return { view: 12, frames: [at(reach(body, [0, -1, 0.02], 0.42, 0.62)), at(spot(body, 0.42, 0.38, 0.165))], build: (g) => { g.barbell({ r: 0.17 }); } };
  },
  proneRow(o) {
    const { base, bench } = prone(o.number(35)), bar = o.has("bar"), thumb: V3 = bar ? IN : AHEAD;
    return { view: 50, frames: [pose(base, { up: [0.1, -1, 0.06], fore: [0, -1, 0.06], thumb }), pose(base, { up: [bar ? 0.75 : 0.32, 0.3, -1], fore: [bar ? 0.05 : 0, -1, 0.1], thumb })], build(g) { bench(g); if (bar) { g.handleAt(1); g.handleAt(-1); g.rod((b) => b.left.grip, (b) => b.right.grip, 0.014, g.steel); g.rod([0, 0.06, 1.5], (b) => middle(b), 0.024, g.steel); g.follow(turnedPlate(g), (b) => along(middle(b).sub(new THREE.Vector3(0, 0.06, 1.5)), middle(b).lerp(new THREE.Vector3(0, 0.06, 1.5), 0.35))); } else g.dumbbells(); } };
  },
  cableRow(o) {
    const wide = o.has("wide"), ez = o.has("ez"), barred = wide || ez, under = o.has("under");
    const base: Base = { hips: [0, 0.4, 0], lean: 0, look: 0, leg: { at: [0.13, 0.3, 0.76], toe: sag(75, 0.1), knee: UP } }, single = o.has("single");
    const start: Base = { ...base, lean: 12, chest: 22, look: 6 }, end: Base = { ...base, lean: -4, chest: -6 }, x = wide ? 0.42 : ez ? (under ? 0.16 : 0.24) : single ? 0.17 : 0.055, from: V3 = [0, 0.78, 1.5];
    const pole: V3 = wide ? [1, 0.1, -0.7] : ez && !under ? [0.8, -0.3, -1] : [0.3, -0.8, -1];
    if (barred) {
      const thumb: V3 = under ? [0.94, -0.34, 0] : ez ? [-0.94, 0.34, 0] : IN;
      return { view: 48, frames: [pose(start, { grip: reach(pose(start, REST), sag(-14), x, 0.63), thumb, pole }), pose(end, { grip: spot(pose(end, REST), x, wide ? 0.28 : 0.2, 0.18), thumb, pole })], build(g) { g.bench([0.245, -0.22], [0.245, 0.3]); g.box([0.55, 0.34, 0.03], [0, 0.31, 0.87]); g.tower(0, from[2], from[1]); g.cableBar(from, wide ? 0.55 : 0.36, ez ? (under ? "ez" : "flipped") : undefined); } };
    }
    return { view: 112, frames: [pose(start, { grip: reach(pose(start, REST), sag(-14), x, 0.63), thumb: single ? [-1, 0.35, 0] : UP, pole }), pose(end, { grip: spot(pose(end, REST), single ? 0.2 : 0.055, 0.17, 0.2), thumb: single ? [1, 0.35, 0] : UP, pole })], build(g) { g.bench([0.245, -0.22], [0.245, 0.3]); g.box([0.55, 0.34, 0.03], [0, 0.31, 0.87]); g.tower(0, from[2], from[1]); if (single) g.handles(from); else g.vGrip(from); } };
  },
  machineRow(o) {
    if (o.has("stand")) {
      const base: Base = { hips: [0, 0.965, -0.06], lean: 16, chest: 16, look: 6, leg: { at: [0.15, 0.093, -0.16], out: 8 } }, body = pose(base, REST), pole: V3 = [1, 0.1, -0.6];
      return { view: 28, frames: [pose(base, { grip: reach(body, sag(-20), 0.32, 0.61), thumb: IN, pole }), pose(base, { grip: spot(body, 0.36, 0.33, 0.13), thumb: IN, pole })], build(g) { chestPad(g, 0.36, 0.7); levers(g, [0.46, 0.35, 0.95]); } };
    }
    const high = o.has("high"), base: Base = { ...SIT, lean: 2, chest: 2, leg: { at: [0.22, 0.093, 0.3], out: 16 } }, body = pose(base, REST), pole: V3 = high ? [0.5, -1, 0] : [0.25, -0.5, -1];
    const thumb: V3 = high ? [0.95, 0, -0.35] : UP;
    return { view: high ? 25 : 60, frames: [pose(base, { grip: reach(body, sag(high ? 62 : -8), 0.22, 0.63), thumb, pole }), pose(base, { grip: high ? spot(body, 0.27, 0.42, 0.2) : spot(body, 0.21, 0.25, 0.14), thumb, pole })], build(g) { g.stool(-0.02, SEAT); chestPad(g, 0.3, 0.75); if (high) levers(g, [0.46, 1.95, 0.75], -0.55); else levers(g, [0.46, 0.25, 0.95]); if (high) g.roller([0, 0.7, 0.34], 0.5, 0.05); } };
  },
  pullover(o) {
    const across = o.has("across"), tilt = o.number(0), { base: flat, bench } = lying(across ? 0 : tilt);
    const base: Base = across ? { hips: [0, 0.42, 0.42], lean: -100, chest: -90, look: -84, leg: { at: [0.17, 0.093, 0.78], out: 14 } } : flat;
    // The hands stay under the top end, so the dumbbell keeps hanging down between them.
    const arm = (a: number, b: number, c: number): Arm => ({ up: sag(a, 0.14), fore: sag(b, -0.3), palm: sag(c), fingers: [-0.8, Math.sin((c - 90) * rad) * -0.55, Math.cos((c - 90) * rad) * -0.55], curl: 0.22 });
    return { lowerFirst: true, view: tilt < 0 && !across ? 125 : 60, frames: [pose(base, arm(86, 100, 94)), pose(base, tilt < 0 && !across ? arm(192, 222, 140) : arm(168, 196, 132))], build(g) { if (across) { g.pad([0.42, -0.14], [0.42, 0.18], 1.15, 0.08); g.both((s) => { g.rod([s * 0.45, 0.4, 0.02], [s * 0.45, 0.03, 0.02], 0.028); g.box([0.06, 0.04, 0.4], [s * 0.45, 0.02, 0.02]); }); } else bench(g); g.cupped(-0.05); } };
  },
  straightPulldown() {
    const base = hinge(48, 0.16), from: V3 = [0, 2.1, 1.0];
    return { view: 62, frames: [pose({ ...base, look: 30 }, { up: sag(38, 0.05), fore: sag(44, -0.12), thumb: [-0.8, 0.35, -0.3] }), pose({ ...base, look: 30 }, { up: sag(-98, 0.14), fore: sag(-88, 0.02), thumb: [-0.5, 0.2, 0.8] })], build(g) { g.tower(0, 1.0, 2.1); g.rope(from); } };
  },

  // Biceps
  curl(o) {
    if (o.has("poliquin") || o.has("commerford")) {
      const back = o.has("poliquin"), at = (up: V3, fore: V3): Pose => pose(STAND, { up, fore, roll: 0, bend: back ? -38 : 0 });
      return { view: back ? 14 : 4, frames: back ? [at([0.12, -1, 0], [0.04, -1, 0.14]), at([0.1, -1, 0.14], [0.04, 0.95, 0.42])] : [at([0.24, -1, -0.02], [0.42, -1, 0.1]), at([0.24, -1, 0.04], [0.85, 0.85, 0.22])], build: (g) => { g.dumbbells(); } };
    }
    const cabled = o.has("cable"), [base, seat] = seated({ ...o, has: (w) => (w === "free" ? !o.has("back") : o.has(w)) }), wide = o.has("wide"), tight = o.has("close");
    const out = wide ? 0.32 : tight ? -0.42 : o.has("rope") ? -0.35 : o.has("ez") ? -0.06 : 0.04, roll = twist(curlRoll(o));
    const low: Arm = { up: [wide ? 0.2 : 0.12, -1, cabled ? 0.1 : 0], fore: [out * 0.8, -1, 0.14], ...roll }, top: Arm = { up: [wide ? 0.18 : 0.1, -1, 0.16], fore: [out, 0.9, 0.5], ...roll };
    const frames = o.has("alternate") ? [pose(base, low, { armR: low }), pose(base, top, { armR: low }), pose(base, low, { armR: low }), pose(base, low, { armR: top })] : [pose(base, low), pose(base, top)];
    return { view: cabled ? 55 : o.has("sit") ? 32 : 10, seconds: o.has("alternate") ? [1, 1.6, 1, 1.6] : undefined, frames, build(g) { seat(g); if (cabled) { g.tower(0, LOW[2], LOW[1]); jaws(g, o, LOW); } else load(g, o); } };
  },
  crossCurl: () => ({ view: 10, frames: [pose(STAND, REST), pose(STAND, { up: [0.12, -1, 0.12], fore: [-0.75, 0.62, 0.45], thumb: [-0.5, 0.6, 0.4] }, { armR: REST })].map((p) => ({ ...p, arm: { ...p.arm, roll: undefined, thumb: p.arm.thumb ?? AHEAD, curl: 0.93 }, armR: { ...REST, curl: 0.93 } })), build: (g) => { g.dumbbells(); } }),
  inclineCurl(o) {
    const { base, bench } = lying(o.number(55)), roll = twist(o.has("hammer") ? 90 : 0);
    if (o.has("zottman")) {
      const low = (r: number): Arm => ({ up: [0.12, -1, -0.04], fore: [0.04, -1, 0.06], roll: r }), top = (r: number): Arm => ({ up: [0.1, -1, 0.06], fore: [0.02, 0.85, 0.6], roll: r });
      return { view: 24, seconds: [1.1, 0.7, 2.1, 0.7], frames: [low(0), top(0), top(175), low(175)].map((a) => pose(base, a)), build(g) { bench(g); g.dumbbells(); } };
    }
    return { view: 42, frames: [pose(base, { up: [0.12, -1, -0.04], fore: [0.04, -1, 0.06], ...roll }), pose(base, { up: [0.1, -1, 0.06], fore: [0.02, 0.85, 0.6], ...roll })], build(g) { bench(g); g.dumbbells(); } };
  },
  preacher(o) {
    const one = o.has("one"), lever = o.has("lever"), base: Base = { ...SIT, hips: [0, SEAT + 0.23, -0.12], lean: 16, chest: 20, look: 22, leg: { at: [0.27, 0.093, 0.26], out: 22 } };
    const up: V3 = [-0.02, -0.72, 0.72], roll = twist(o.has("hammer") ? 90 : o.has("pronated") ? 158 : lever ? 25 : 10);
    const low: Arm = { up, fore: [0, -0.5, 0.86], ...roll }, top: Arm = { up, fore: [0, 1, 0.12], ...roll };
    const armR: Arm = { up: [0.05, -0.75, 0.68], fore: [-0.95, -0.1, 0.2], fingers: [-1, 0, 0.1], palm: DOWN, curl: 0.15 };
    const at = (a: Arm): Pose => pose(base, a, one ? { armR } : {});
    return { view: one ? 12 : 22, frames: [at(low), at(top)], build(g) { g.stool(-0.14, SEAT + 0.11); g.pad([0.9, 0.09], [0.63, 0.36], 0.46, 0.08); g.rod([0, 0.72, 0.26], [0, 0.03, 0.34], 0.035); g.box([0.45, 0.04, 0.5], [0, 0.02, 0.35]); if (lever) { g.both((s) => { g.handleAt(s, 0.15); const pivot = (b: Body) => g.side(b, s).elbow.clone().setX(s * 0.36); g.rod(pivot, (b) => g.side(b, s).grip.clone().setX(s * 0.36), 0.022); g.rod((b) => g.side(b, s).grip.clone().setX(s * 0.36), (b) => g.side(b, s).grip, 0.016); }); } else if (one) g.dumbbells("left"); else load(g, o, "ez"); } };
  },
  spider(o) {
    const { base, bench } = prone(o.number(35)), roll = twist(o.has("ez") ? 20 : o.has("hammer") ? 90 : 0);
    return { view: 55, frames: [pose(base, { up: [0.05, -1, 0.02], fore: [-0.02, -1, 0.1], ...roll }), pose(base, { up: [0.05, -1, 0.1], fore: [-0.02, 0.72, 0.75], ...roll })], build(g) { bench(g); load(g, o); } };
  },
  bentCurl(o) {
    const base = hinge(12);
    return { view: 28, frames: [pose(base, { up: [0.05, -1, 0.02], fore: [0, -1, 0.1], roll: 0 }), pose(base, { up: [0.05, -1, 0.08], fore: [0.02, 0.35, 1], roll: 0 })], build: (g) => { load(g, o, "bar"); } };
  },
  zottman() {
    const low = (roll: number): Arm => ({ up: [0.12, -1, 0], fore: [0.05, -1, 0.14], roll }), top = (roll: number): Arm => ({ up: [0.1, -1, 0.16], fore: [0.04, 0.9, 0.5], roll });
    return { view: 10, seconds: [1.1, 0.7, 2.1, 0.7], frames: [low(0), top(0), top(175), low(175)].map((a) => pose(SIT, a)), build(g) { g.stool(-0.02, SEAT); g.dumbbells(); } };
  },
  wristCurl() {
    const base: Base = { ...SIT, lean: 34, chest: 40, look: 34, leg: { at: [0.17, 0.093, 0.4], out: 4 } };
    return { view: 40, frames: [-38, 48].map((bend) => pose(base, { up: [0.03, -1, 0.38], fore: [-0.05, -0.04, 1], roll: 0, bend })), build(g) { g.stool(-0.05, SEAT); g.dumbbells(); } };
  },

  // Triceps
  pushdown(o) {
    const straps = o.has("straps"), one = o.has("one"), rope = o.has("rope") || straps, under = o.has("under"), roll = twist(rope ? 90 : under ? 0 : 180), base: Base = { ...STAND, hips: [0, 0.98, -0.05], lean: 7, chest: 8, look: 8 };
    const x = straps ? -0.1 : rope ? -0.4 : one ? 0 : -0.16;
    const start: Arm = { up: [0.12, -1, 0.08], fore: [x, 0.62, 0.8], ...roll }, end: Arm = { up: [0.12, -1, 0.02], fore: [rope ? 0.1 : one ? 0.02 : -0.1, -1, 0.2], ...roll };
    const armR: Arm | undefined = one ? { grip: [0.21, 1.02, 0.04], fingers: [-0.5, -0.4, 0.7], palm: [-0.9, 0, -0.2], curl: 0.25, pole: [1, 0, -0.3] } : undefined;
    return { view: 58, frames: [pose(base, start, { armR }), pose(base, end, { armR })], build(g) { g.tower(0, HIGH[2], HIGH[1]); if (straps) g.both((s) => { g.rod(HIGH, (b) => g.side(b, s).grip.clone().addScaledVector(g.side(b, s).thumb, 0.05), 0.011, g.leather); g.rod((b) => g.side(b, s).grip.clone().addScaledVector(g.side(b, s).thumb, 0.055), (b) => g.side(b, s).grip.clone().addScaledVector(g.side(b, s).thumb, -0.07), 0.013, g.leather); }); else if (one) g.handles([0.12, HIGH[1], HIGH[2]], "left"); else jaws(g, o, HIGH); } };
  },
  overheadExt(o) {
    const [base, seat] = seated({ ...o, has: (w) => (w === "free" ? o.has("one") : o.has(w)) });
    const cabled = o.has("cable"), one = o.has("one"), cup = !cabled && !one && !o.has("ez");
    const roll = twist(cabled || one ? 90 : 160), x = one ? -0.25 : o.has("close") ? -0.36 : -0.22;
    const hold = (b: number): Partial<Arm> => (cup ? { palm: sag(b), fingers: [-0.8, -0.55 * Math.sin((b - 90) * rad), -0.55 * Math.cos((b - 90) * rad)], curl: 0.22, roll: undefined } : roll);
    const top: Arm = { up: [0.12, 1, 0.1], fore: [cup ? -0.42 : x, 1, 0.02], ...hold(90) }, low: Arm = { up: [0.16, 1, 0.16], fore: [cup ? -0.42 : x, -0.72, -0.8], ...hold(150) };
    const armR: Arm | undefined = one ? { grip: [0.17, 0.66, 0.2], fingers: AHEAD, palm: DOWN, curl: 0.2, pole: [1, 0, -0.5] } : undefined;
    if (cabled) { const from: V3 = [0, 1.05, -1.05]; return { view: 28, frames: [pose(STAGGER, low), pose(STAGGER, top)], build(g) { g.tower(0, -1.05, 1.05); g.rope(from); } }; }
    return { lowerFirst: true, view: o.has("sit") ? 35 : 22, frames: [pose(base, top, { armR }), pose(base, low, { armR })], build(g) { seat(g); if (one) g.dumbbells("left"); else if (cup) g.cupped(-0.05); else g.ezBar(true); if (o.has("fat")) g.both((s) => g.follow(new THREE.Group().add(g.tube(0.027, 0.13, g.accent)), g.inHand(s))); } };
  },
  forwardExt() {
    const base: Base = { ...STAGGER, hips: [0, 0.93, -0.06], lean: 38, chest: 42, look: 30, leg: { at: [0.11, 0.093, 0.3], out: 5 }, legR: { at: [0.11, 0.13, -0.42], pitch: 20, out: 8 } };
    return { view: -58, frames: [pose(base, { up: sag(40, 0.12), fore: [-0.24, 0.45, -0.85], roll: 90 }), pose(base, { up: sag(34, 0.1), fore: sag(26, -0.08), roll: 90 })], build(g) { g.tower(0, -1.0, 2.1); g.rope([0, 2.1, -1.0]); } };
  },
  skull(o) {
    const tilt = o.number(0), { base, bench } = lying(tilt), ez = o.has("ez"), arm = (fore: number, up: number): Arm => ({ up: sag(up, 0.03), fore: sag(fore, ez ? -0.14 : 0.03), roll: ez ? 160 : 90 });
    return { lowerFirst: true, view: tilt ? 48 : -55, frames: [pose(base, arm(94, 94)), pose(base, arm(ez ? 208 : 212, 100))], build(g) { bench(g); if (ez) g.ezBar(true); else g.dumbbells(); } };
  },

  // Squats, presses and lunges
  squat(o) {
    const heel = o.has("heel"), goblet = o.has("goblet"), front = o.has("front"), free = o.has("free"), belt = o.has("belt"), smith = o.has("smith"), half = o.has("mid"), safety = o.has("safety");
    const upright = safety || heel || goblet || front || smith || belt, lift = heel ? 0.049 : 0;
    const leg: Leg = heel ? { at: [0.19, 0.142, 0.021], out: 16, pitch: 13.2 } : { at: [0.18, 0.093, smith ? 0.08 : 0], out: 16 };
    const arm: Arm = goblet ? { grip: [0.054, 0.086, 0.163], onChest: true, fingers: [-0.02, 0.12, 1], palm: [-0.1, 1, -0.1], curl: 0.42, pole: [0.45, -1, -0.05] }
      : front ? { grip: [0.24, 0.15, 0.135], onChest: true, fingers: [0.1, -0.35, -1], palm: [0, 1, -0.35], curl: 0.4, pole: [0.25, -0.4, 1] }
      : free || belt ? { up: [0.1, -0.45, 1], fore: [-0.55, 0.3, 1], fingers: [-0.6, 0.6, 0.7], palm: [-1, 0, 0], curl: 0.2 }
      : safety ? { grip: [0.13, 0.1, 0.27], onChest: true, thumb: UP, pole: [0.5, -1, 0.1] }
      : { grip: [0.36, 0.11, -0.145], onChest: true, thumb: IN, pole: [0.35, -1, -0.45] };
    const shift = (p: { hips: number[]; lean: number; chest: number; look: number }, y = lift): Pose => ({ ...p, hips: [0, p.hips[1] + y, p.hips[2]], leg, arm });
    const top = shift(SQUAT.top), low = shift(half ? SQUAT.half : upright ? SQUAT.upright : SQUAT.low, lift * 0.5);
    if (o.has("jump")) {
      const air: Pose = { ...top, hips: [0, 1.28, 0.02], leg: { thigh: [0.08, -1, 0.05], shin: [0.02, -1, -0.08], toe: [0.1, -0.85, 0.5] }, arm: { up: [0.1, -1, 0.1], fore: [0, -1, 0.3], roll: 90, curl: 0.4 } };
      const load: Pose = { ...low, hips: [0, 0.62, -0.22], arm: { ...arm, up: [0.25, -0.8, -0.8], fore: [0.1, -1, -0.3], roll: 90, fingers: undefined, palm: undefined } }, push: Pose = { ...air, hips: [0, 1.04, 0], leg: { at: [0.18, 0.16, 0], out: 16, pitch: 38 } };
      const feet = (p: Pose): Pose => ({ ...p, leg: p.leg.at ? p.leg : { at: [0.17, p.hips[1] - 0.9, -0.02], out: 14, pitch: 48 } });
      return { view: 35, seconds: [0.35, 0.28, 0.28, 0.5, 0.5], frames: [load, push, air, push, { ...load, hips: [0, 0.78, -0.16] } as Pose].map(feet) };
    }
    return {
      lowerFirst: !half, view: goblet ? 24 : smith ? 30 : 22, frames: half ? [low, top] : [top, low],
      build(g) {
        const across = (b: Body) => (safety ? new THREE.Vector3(0, 0.125, -0.12).applyMatrix4(b.spine(0.36)) : middle(b));
        if (heel) g.wedge(0.72, 0.34, 0.08, -0.12);
        if (goblet) g.follow(g.dumbbell(1.05), (b) => b.spine(0.36).multiply(new THREE.Matrix4().makeTranslation(0, 0.043, 0.212)));
        else if (belt) { g.follow(new THREE.Group().add(g.box([0.36, 0.09, 0.03], [0, 0, 0], g.leather)), (b) => b.spine(0).multiply(new THREE.Matrix4().makeTranslation(0, 0.02, 0.135))); g.rod([0, 0.1, 0.55], (b) => new THREE.Vector3(0, 0, 0.15).applyMatrix4(b.spine(0)), 0.012, g.steel); g.rod([0, 0.1, 1.2], [0, 0.1, 0.55], 0.035); g.rod([0, 0, 0.95], [0, 1.2, 0.95], 0.035); g.rod([-0.3, 1.2, 0.95], [0.3, 1.2, 0.95], 0.02, g.steel); }
        else if (!free) {
          g.both((s) => g.edges.push((b) => middle(b).setX(s * 0.8)));
          if (safety) g.both((s) => { const on = (x: number, y: number, z: number) => (b: Body) => new THREE.Vector3(s * x, y, z).applyMatrix4(b.spine(0.36)); g.rod(on(0.13, 0.135, -0.1), on(0.13, 0.155, 0.1), 0.033, g.leather); g.rod(on(0.13, 0.155, 0.1), (b) => g.side(b, s).grip.clone().addScaledVector(g.side(b, s).thumb, 0.06), 0.022, g.leather); g.rod((b) => g.side(b, s).grip.clone().addScaledVector(g.side(b, s).thumb, 0.06), (b) => g.side(b, s).grip.clone().addScaledVector(g.side(b, s).thumb, -0.07), 0.016, g.rubber); });
          g.follow(g.bar(), (b) => { const m = new THREE.Matrix4().setPosition(front ? new THREE.Vector3(0, 0.135, 0.062).applyMatrix4(b.spine(0.36)) : across(b)); return m; });
          if (smith) g.rails(-0.09); else {
            const y = half ? shoulderBar(low) : 1.38;
            g.rack(-0.62, y, { half: 0.62, arm: half ? 0.95 : 0.14, pins: half });
          }
          if (o.has("bands")) g.both((s) => g.rod([s * 0.62, 0.02, 0.04], (b) => (front ? new THREE.Vector3(0, 0.135, 0.062).applyMatrix4(b.spine(0.36)) : across(b)).setX(s * 0.62), 0.012, g.band));
        }
        if (o.has("box")) g.box([0.5, 0.36, 0.4], [0, 0.18, -0.42], g.wood);
      },
    };
  },
  boxJump() {
    const swing = (up: V3, fore: V3): Arm => ({ up, fore, roll: 90, curl: 0.4 }), high = 0.45, z = 0.75;
    const leg = (y: number, d: number, pitch = 0): Leg => ({ at: [0.15, y, d], out: 8, pitch });
    const frames: Pose[] = [
      { hips: [0, 0.66, -0.22], lean: 40, chest: 34, look: 12, leg: leg(0.093, 0), arm: swing([0.2, -0.75, -0.85], [0.1, -1, -0.3]) },
      { hips: [0, 1.06, 0.06], lean: 12, look: 4, leg: leg(0.17, 0, 40), arm: swing([0.1, 0.1, 1], [0, 0.5, 1]) },
      { hips: [0, 1.32, 0.45], lean: 28, chest: 24, look: 10, leg: leg(high + 0.3, 0.55, 10), arm: swing([0.1, 0.25, 1], [0, 0.7, 1]) },
      { hips: [0, 1.0, z - 0.18], lean: 34, chest: 28, look: 10, leg: leg(high + 0.093, z), arm: swing([0.1, -0.5, 1], [0, 0.1, 1]) },
      { hips: [0, high + 0.99, z - 0.02], lean: 2, look: 0, leg: leg(high + 0.093, z), arm: REST },
    ];
    return { view: 62, seconds: [0.35, 0.3, 0.3, 0.7, 1.6], frames, build: (g) => { g.box([0.75, high, 0.6], [0, high / 2, z + 0.05], g.wood); } };
  },
  hack(o) {
    const pendulum = o.has("pendulum"), x = o.has("close") ? 0.09 : 0.17, lean = pendulum ? -8 : -30;
    const slope = 90 - lean, down = 0.44, foot: V3 = [x, 0.3, 0.42];
    const at = (d: number): Pose => {
      const tip = pendulum ? lean + d * 26 : lean;
      const hips: V3 = pendulum ? [0, foot[1] + 0.86 - d * 0.5, foot[2] - 0.12 - d * 0.24] : [0, foot[1] + 0.8 - Math.sin(slope * rad) * down * d, foot[2] - 0.33 - Math.cos(slope * rad) * down * d];
      return { hips, lean: tip, chest: tip, look: tip * 0.5 + 6, leg: { at: foot, toe: sag(pendulum ? 12 : 24, o.has("close") ? 0.05 : 0.16), knee: [0.2, 0.2, 1] }, arm: pendulum ? { grip: [0.06, 0.2, 0.26], onChest: true, thumb: IN, pole: [0.7, -1, 0.1] } : { grip: [0.24, 0.13, 0.17], onChest: true, thumb: [-0.3, 1, 0], pole: [0.8, -1, 0] } };
    };
    return { lowerFirst: true, view: pendulum ? 60 : -58, frames: [at(0), at(1)], build(g) {
      g.backPad(-0.05, 0.62, -0.165, 0.34); g.both((s) => { g.follow(shoulderPad(g), (b) => b.spine(0.52).multiply(new THREE.Matrix4().makeTranslation(s * 0.15, 0.03, 0.01))); const end = (b: Body) => (pendulum ? g.side(b, s).grip.clone().setX(s * 0.27) : g.side(b, s).grip); if (pendulum) g.rod((b) => g.side(b, s).grip.clone().setX(0), end, 0.016, g.rubber); else g.handleAt(s, 0.13); g.rod(end, (b) => new THREE.Vector3(s * 0.27, 0.55, -0.12).applyMatrix4(b.spine(0)), 0.014, g.steel); });
      const plate = g.box([0.62, 0.035, 0.46], [0, 0.205, 0.53], g.frame, pendulum ? -12 : -24); plate.position.y = pendulum ? 0.222 : 0.232; g.rod([0, 0.18, 0.55], [0, 0.02, 0.55], 0.04); g.box([0.6, 0.05, 1.5], [0, 0.025, -0.1]);
      if (pendulum) { const pivot: V3 = [0, 1.95, -0.95]; g.both((s) => { g.rod([s * 0.32, 0, -0.95], [s * 0.32, 1.95, -0.95], 0.04); g.rod([s * 0.32, 1.95, -0.95], (b) => new THREE.Vector3(s * 0.2, 0.3, -0.22).applyMatrix4(b.spine(0)), 0.032); }); g.rod([-0.32, pivot[1], pivot[2]], [0.32, pivot[1], pivot[2]], 0.035); }
      else { const a = at(1.12), b = at(-0.2); g.both((s) => { const p = spot(a, s * 0.24, -0.05, -0.24), q = spot(b, s * 0.24, 0.72, -0.24); g.rod(p, q, 0.025, g.steel); g.rod([q[0], 0, q[2]], q, 0.03); g.rod([p[0], 0, p[2]], p, 0.03); g.follow(sidePlate(g), (body) => body.spine(0.2).multiply(new THREE.Matrix4().makeTranslation(s * 0.42, 0, -0.2)).multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2))); g.rod((body) => new THREE.Vector3(0, 0.2, -0.2).applyMatrix4(body.spine(0)), (body) => new THREE.Vector3(s * 0.46, 0.2, -0.2).applyMatrix4(body.spine(0)), 0.02, g.steel); }); }
    } };
  },
  legPress(o) {
    const dir = 42, x = o.has("close") ? 0.09 : o.has("wide") ? 0.27 : 0.16, out = o.has("duck") ? 30 : o.has("close") ? 3 : 10, one = o.has("one");
    const base: Base = { hips: [0, 0.43, 0], lean: -52, chest: -48, look: -14, leg: {} };
    const arm: Arm = { grip: [0.27, 0.36, 0.06], thumb: AHEAD, pole: [0.5, -0.3, -1] }, toe = sag(dir + 90, Math.sin(out * rad));
    const from = spot(pose(base, arm), 0, -0.03, 0);
    const high = o.has("high") ? 0.13 : 0, lift = sag(dir + 90).map((n) => n * high) as V3;
    const at = (d: number): V3 => plus([x, from[1] + Math.sin(dir * rad) * d, from[2] + Math.cos(dir * rad) * d], lift);
    const knee: V3 = [Math.sin(out * rad) + 0.12, 1, -0.4], resting: Leg = { at: [0.2, 0.093, 0.62], out: 12 };
    let frames: Pose[], seconds: number[] | undefined;
    const calf = o.has("calf");
    if (calf) {
      // The knees stay almost straight, so the sled travels as the ankles bend.
      const foot = (a: number): Pose => {
        let near = 0.7, far = 1.1;
        for (let i = 0; i < 24; i++) { const d = (near + far) / 2, [, y, z] = onBall(at(d), dir + 90 + a).at!; if (Math.hypot(y - base.hips[1], z - base.hips[2]) > 0.855) far = d; else near = d; }
        return { ...base, arm, leg: { ...onBall(at(near), dir + 90 + a), knee } };
      };
      frames = o.has("double") ? [foot(20), foot(2), foot(20), foot(-28), foot(-12), foot(-28)] : [foot(20), foot(-28)];
      seconds = o.has("double") ? [0.45, 0.45, 1.1, 0.35, 0.35, 1.6] : undefined;
    } else frames = [high ? 0.825 : 0.845, 0.44].map((d) => ({ ...base, arm, leg: { at: at(d), toe, knee }, ...(one ? { legR: resting } : {}) }));
    return { lowerFirst: !calf, seconds, view: -58, frames, build(g) {
      const under = (y: number): [number, number] => { const [, a, b] = spot(frames[0], 0, y, -0.165); return [a, b]; };
      g.pad(under(0.06), under(0.78), 0.4); g.pad([under(0.06)[0] - 0.02, -0.12], [0.3, 0.2], 0.4);
      g.both((s) => { g.rod([s * 0.27, 0.36, -0.06], [s * 0.27, 0.36, 0.18], 0.016, g.rubber); g.rod([s * 0.27, 0.36, 0.0], [s * 0.27, 0.05, 0], 0.024); });
      const n = new THREE.Vector3(...sag(dir));
      const sled = (b: Body) => { const l = b.left; const c = calf ? l.ankle.clone().addScaledVector(l.toe, 0.12).addScaledVector(l.sole, 0.086) : l.ankle.clone().addScaledVector(n, 0.092).sub(new THREE.Vector3(...lift)); return c.setX(0); };
      const face = new THREE.Group(); const plate = g.box([0.78, 0.035, 0.6], [0, 0, 0], g.accent); face.add(plate); g.both((s) => { const post = g.tube(0.02, 0.44, g.steel); post.rotation.z = Math.PI / 2; post.position.set(s * 0.56, 0.1, -0.24); face.add(post); const w = sidePlate(g); w.rotation.z = Math.PI / 2; w.position.set(s * 0.52, 0.1, -0.24); face.add(w); });
      g.edges.push((b) => sled(b).addScaledVector(n, 0.2));
      g.follow(face, (b) => along(n, sled(b).addScaledVector(n, 0.018).add(new THREE.Vector3(...sag(dir + 90)).multiplyScalar(calf ? 0.22 : 0.05))));
      g.both((s) => { const p = plus(at(0.3), [s * 0.42 - x, -0.3, 0]), q = plus(at(1.15), [s * 0.42 - x, -0.12, 0]); g.rod(p, q, 0.028, g.steel); g.rod([q[0], 0, q[2]], q, 0.035); g.rod([p[0], 0, p[2]], p, 0.03); });
      g.rod([0, 0.04, -0.55], [0, 0.04, 1.0], 0.035);
    } };
  },
  splitSquat(o) {
    const raised = o.has("back"), front = o.has("front"), high = front ? 0.32 : 0;
    const leg: Leg = { at: [0.1, 0.093 + high, 0.36], out: 4 }, legR: Leg = raised ? { at: [0.1, 0.5, -0.62], toe: [0, -0.55, -1], knee: [0, -1, 0.6] } : { at: [0.1, 0.17, -0.42], pitch: 48, knee: [0, -1, 0.8] };
    const at = (y: number, z: number, lean: number): Pose => ({ hips: [0, y, z], lean, chest: lean - 2, look: 2, leg, legR, arm: o.has("free") ? CLASPED : { up: [0.16, -1, 0], fore: [0.04, -1, 0.06], thumb: AHEAD } });
    return { lowerFirst: true, view: raised || front ? 62 : 45, frames: [at(front ? 0.95 : 0.9, raised ? 0.1 : 0.0, 8), at(raised ? 0.56 : front ? 0.6 : 0.5, raised ? -0.02 : front ? 0.06 : -0.05, raised ? 18 : 9)], build(g) { if (raised) g.bench([0.4, -0.5], [0.4, -1.2]); if (front) g.box([0.4, high, 0.42], [0.1, high / 2, 0.4], g.wood); if (!o.has("free")) g.dumbbells(); } };
  },
  lunge(o) {
    const bar = o.has("bar"), drop = o.has("drop"), high = drop ? 0.12 : 0;
    const arm: Arm = bar ? { grip: [0.36, 0.11, -0.145], onChest: true, thumb: IN, pole: [0.35, -1, -0.45] } : { up: [0.16, -1, 0], fore: [0.04, -1, 0.06], thumb: AHEAD };
    const foot = (y: number, z: number, pitch = 0): Leg => ({ at: [0.1, y, z], out: 4, pitch, knee: pitch > 30 ? [0, -0.4, 1] : [0.05, 0, 1] });
    const up: Pose = { hips: [0, 0.985 + high, 0], lean: 3, chest: 2, look: 0, arm, leg: foot(0.093 + high, 0), legR: foot(0.093 + high, 0) };
    // A drop lunge steps down off the box to the front; the back foot stays on it.
    const deep: Pose = { hips: [0, drop ? 0.57 : 0.52, drop ? 0.27 : 0], lean: 8, chest: 5, look: 0, arm, leg: foot(0.093, drop ? 0.68 : 0.4), legR: foot(0.18 + high, drop ? -0.13 : -0.47, 52) };
    const pass: Pose = drop ? { ...up, hips: [0, 0.94, 0.14], leg: foot(0.24, 0.42), legR: foot(0.13 + high, -0.03, 20) } : { ...up, hips: [0, 0.93, 0], leg: foot(0.093, 0.04), legR: foot(0.26, -0.06, 24) };
    return { view: drop ? 55 : 18, seconds: drop ? [0.6, 0.9, 0.6, 0.6, 0.6, 0.9, 0.6, 0.6] : [1.3, 0.6, 0.6, 1.3, 0.6, 0.6], frames: drop ? [up, pass, deep, pass, up, mirrorAll(pass), mirrorAll(deep), mirrorAll(pass)] : [up, deep, pass, up, mirrorAll(deep), mirrorAll(pass)], build(g) { if (bar) g.both((s) => g.edges.push((b) => middle(b).setX(s * 0.8))); if (bar) g.follow(g.bar({ r: 0.17 }), (b) => new THREE.Matrix4().setPosition(middle(b))); else g.dumbbells(); if (drop) g.box([0.6, high, 0.32], [0, high / 2, 0.0], g.wood); } };
  },
  stepup() {
    const arm: Arm = { up: [0.16, -1, 0], fore: [0.04, -1, 0.06], thumb: AHEAD }, high = 0.4, leg: Leg = { at: [0.1, high + 0.093, 0.42], out: 5 };
    return { view: 55, seconds: [0.8, 0.5, 0.5, 1.6], frames: [
      { hips: [0, 0.95, 0.04], lean: 20, chest: 16, look: 4, arm, leg, legR: { at: [0.1, 0.1, -0.06], out: 6, pitch: 4 } }, { hips: [0, 1.12, 0.26], lean: 18, chest: 12, look: 2, arm, leg, legR: { at: [0.1, 0.42, 0.0], out: 6, pitch: 35 } },
      { hips: [0, 1.38, 0.41], lean: 3, look: 0, arm, leg, legR: { at: [0.1, high + 0.093, 0.42], out: 6 } }, { hips: [0, 1.12, 0.26], lean: 18, chest: 12, look: 2, arm, leg, legR: { at: [0.1, 0.42, 0.0], out: 6, pitch: 35 } }], build(g) { g.box([0.6, high, 0.5], [0, high / 2, 0.45], g.wood); g.dumbbells(); } };
  },
  sissy(o) {
    if (o.has("free")) return { lowerFirst: true, view: 48, frames: [{ hips: [0, 1.05, 0], lean: 0, look: 0, leg: { ...onBall([0.12, 0.008, 0.12], -34), knee: AHEAD }, arm: CLASPED }, { hips: [0, 0.74, 0.08], lean: -30, chest: -30, look: -14, leg: { ...onBall([0.12, 0.008, 0.12], -50), knee: AHEAD }, arm: CLASPED }] };
    const armR: Arm = { up: [0.25, -1, 0.1], fore: [-0.35, -0.5, 0.7], fingers: [-0.35, -0.5, 0.7], palm: [0, 0, -1], curl: 0.15 };
    const hold: V3 = [0.42, 1.08, 0.14];
    return { lowerFirst: true, view: 50, frames: [{ hips: [0, 1.02, 0.0], lean: 0, look: 0, leg: onBall([0.12, 0.008, 0.12], -28), arm: { grip: hold, thumb: UP, pole: [0.5, -1, -0.3] }, armR }, { hips: [0, 0.66, 0.1], lean: -40, chest: -40, look: -22, leg: { ...onBall([0.12, 0.008, 0.12], -52), knee: AHEAD }, arm: { grip: hold, thumb: UP, pole: [0.5, -1, -0.3] }, armR }], build(g) { g.rod([0.42, 0, 0.14], [0.42, 1.6, 0.14], 0.025); g.box([0.35, 0.03, 0.35], [0.42, 0.015, 0.14]); } };
  },
  legExt() {
    const base: Base = { hips: [0, 0.62, 0], lean: -12, chest: -8, look: 0, leg: {} }, arm: Arm = { grip: [0.27, 0.53, 0.06], thumb: AHEAD, pole: [0.5, 0, -1] };
    const at = (a: number): Pose => ({ ...base, arm, leg: { thigh: [0.06, 0.02, 1], shin: sag(a), toe: sag(a + 75, 0.05), knee: UP } });
    return { view: 58, frames: [at(-102), at(-6)], build(g) { chair(g, 0, 0.5); g.both((s) => g.rod([s * 0.27, 0.53, -0.08], [s * 0.27, 0.53, 0.2], 0.016, g.rubber)); shinPads(g, 1, [0, 0.57, 0.47]); } };
  },
  spread(o) {
    const leg = (x: number): Leg => ({ at: [x, 0.2, 0.44], out: 6, knee: [x * 1.6, 0.4, 1] }), arm: Arm = { grip: [0.28, 0.53, 0.04], thumb: AHEAD, pole: [0.5, 0, -1] }, base: Base = { hips: [0, 0.6, 0], lean: -10, chest: -6, look: 0, leg: {} };
    const inward = o.has("in"), frames = (inward ? [0.4, 0.09] : [0.09, 0.4]).map((x) => ({ ...base, arm, leg: leg(x) }));
    return { view: 22, frames, build(g) { chair(g, 0, 0.48); g.both((s) => { g.follow(new THREE.Group().add(g.tube(0.055, 0.2, g.leather, 24)), (b) => { const l = g.side(b, s); const d = l.ankle.clone().sub(l.knee).normalize(); const side = new THREE.Vector3(s * (inward ? -1 : 1), 0, 0); return along(d, l.knee.clone().addScaledVector(d, 0.05).addScaledVector(side, 0.115)); }); g.rod((b) => { const l = g.side(b, s); return l.knee.clone().add(new THREE.Vector3(s * (inward ? -0.115 : 0.115), -0.12, 0)); }, [s * 0.1, 0.3, 0.05], 0.022); g.rod([s * 0.28, 0.53, -0.08], [s * 0.28, 0.53, 0.18], 0.016, g.rubber); g.follow(new THREE.Group().add(g.box([0.12, 0.02, 0.28], [0, 0, 0], g.accent)), (b) => new THREE.Matrix4().setPosition(g.side(b, s).ankle.clone().add(new THREE.Vector3(0, -0.105, 0.06)))); }); } };
  },

  // Hips and hamstrings
  deadlift(o) {
    const pins = o.has("pins"), wide = o.has("wide"), trap = o.has("trap"), x = wide ? 0.52 : trap ? 0.32 : 0.29, leg: Leg = { at: [0.12, 0.093, -0.02], out: 10 };
    const arm = (y: number, z: number): Arm => ({ grip: [x, y, trap ? 0 : z], thumb: trap ? AHEAD : IN, pole: [0.7, 0, -1] });
    const top: Pose = { hips: [0, 0.99, -0.01], lean: 0, look: 0, leg, arm: arm(wide ? 0.95 : 0.83, 0.115) };
    const knee: Pose = { hips: [0, 0.83, -0.25], lean: 52, chest: 50, look: 30, leg, arm: arm(wide ? 0.6 : 0.5, 0.1) };
    const low: Pose = pins ? { ...knee, hips: [0, 0.76, -0.27], arm: arm(0.42, 0.1) } : { hips: [0, wide ? 0.52 : trap ? 0.56 : 0.58, trap ? -0.24 : -0.29], lean: wide ? 58 : trap ? 47 : 55, chest: wide ? 57 : trap ? 43 : 52, look: 26, leg, arm: arm(0.225, 0.085) };
    return { view: 22, seconds: pins || trap ? undefined : [0.7, 0.75, 0.9, 0.9], frames: (pins || trap ? [low, top] : [low, knee, top, knee]).map((p, i): Pose => (o.has("deficit") ? { ...p, hips: plus(p.hips, [0, i ? 0.07 : 0.05, 0]), leg: { ...leg, at: plus(leg.at!, [0, 0.07, 0]) }, arm: { ...p.arm, grip: plus(p.arm.grip!, [0, i ? 0.07 : 0, 0]) } } : p)), build(g) {
      if (o.has("deficit")) g.box([0.6, 0.07, 0.42], [0, 0.035, 0.03], g.wood);
      if (trap) { const h = new THREE.Group(); const z = 0.3; const pts: V3[] = [[-0.34, 0, -0.13], [-0.34, 0, 0.13], [-0.14, 0, z], [0.14, 0, z], [0.34, 0, 0.13], [0.34, 0, -0.13], [0.14, 0, -z], [-0.14, 0, -z]]; pts.forEach((p, i) => { const q = new THREE.Vector3(...pts[(i + 1) % 8]), a = new THREE.Vector3(...p); const m = g.tube(0.016, a.distanceTo(q), g.steel); m.applyMatrix4(along(q.clone().sub(a), a.lerp(q, 0.5))); h.add(m); }); g.both((s) => { const m = g.tube(0.024, 0.55, g.steel); m.rotation.z = Math.PI / 2; m.position.x = s * 0.6; h.add(m); g.plates(h, s * 0.62, 0.225); }); g.follow(h, (b) => new THREE.Matrix4().setPosition(middle(b))); }
      else g.barbell();
      if (pins) g.rack(-0.45, 0.42, { arm: 0.95, pins: true });
    } };
  },
  rdl(o) {
    const behind = o.has("kick") ? { legR: { at: [0.11, 0.135, -0.3], pitch: 26, out: 4 } as Leg } : {};
    const stiff = o.has("stiff"), dumb = o.has("hammer"), x = dumb ? 0.17 : 0.27, leg: Leg = { at: [0.12, 0.093, -0.02], out: 7 };
    const arm = (y: number, z: number): Arm => ({ grip: [x, y, z], thumb: IN, pole: [0.7, 0, -1] });
    return { lowerFirst: true, view: o.has("kick") ? 42 : 20, frames: [{ hips: [0, o.has("kick") ? 0.965 : 0.99, -0.01], lean: 0, look: 0, leg, ...behind, arm: arm(0.82, dumb ? 0.15 : 0.115) }, stiff ? { hips: [0, 0.94, -0.27], lean: 84, chest: 82, look: 62, leg, arm: arm(0.28, 0.14) } : { hips: [0, 0.89, -0.33], lean: 74, chest: 70, look: 48, leg, ...behind, arm: arm(0.42, dumb ? 0.13 : 0.09) }], build(g) { if (dumb) g.dumbbells(); else g.barbell({ r: 0.2 }); } };
  },
  goodMorning() {
    const arm: Arm = { grip: [0.36, 0.11, -0.145], onChest: true, thumb: IN, pole: [0.35, -1, -0.45] }, leg: Leg = { at: [0.15, 0.093, -0.02], out: 10 };
    return { lowerFirst: true, view: 30, frames: [{ hips: [0, 0.985, -0.01], lean: 4, chest: 2, look: 0, leg, arm }, { hips: [0, 0.91, -0.29], lean: 74, chest: 72, look: 46, leg, arm }], build: (g) => { g.follow(g.bar({ r: 0.17 }), (b) => new THREE.Matrix4().setPosition(middle(b))); } };
  },
  swing() {
    const leg: Leg = { at: [0.2, 0.093, 0], out: 14 };
    const bell = (g: Gym) => { const k = new THREE.Group(); const body = new THREE.Mesh(new THREE.SphereGeometry(0.095, 28, 20), g.rubber); body.position.y = -0.15; const loop = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.016, 12, 28, Math.PI * 1.3), g.steel); loop.position.y = -0.045; loop.rotation.z = -Math.PI * 0.15; k.add(body, loop); return k; };
    return { view: 55, seconds: [0.6, 0.75], frames: [{ hips: [0, 0.83, -0.27], lean: 62, chest: 58, look: 40, leg, arm: { up: [-0.25, -1, -0.32], fore: [-0.32, -1, -0.5], thumb: IN } }, { hips: [0, 0.985, 0.01], lean: -4, look: 0, leg, arm: { up: [-0.2, -0.12, 1], fore: [-0.36, -0.06, 1], thumb: IN } }], build: (g) => { g.follow(bell(g), (b) => along(b.left.fingers.clone().add(b.right.fingers).negate(), middle(b))); } };
  },
  legCurl(o) {
    if (o.has("sit")) {
      const base: Base = { hips: [0, 0.62, 0], lean: -14, chest: -10, look: 0, leg: {} }, arm: Arm = { grip: [0.2, 0.86, 0.34], thumb: IN, pole: [0.6, -1, -0.3] };
      return { view: 58, frames: [-8, -108].map((a): Pose => ({ ...base, arm, leg: { thigh: [0.06, 0.03, 1], shin: sag(a), toe: sag(a + 85, 0.05), knee: UP } })), build(g) { chair(g, 0, 0.5); g.roller([0, 0.79, 0.3], 0.5, 0.055); g.rod([-0.3, 0.86, 0.34], [0.3, 0.86, 0.34], 0.015, g.steel); shinPads(g, -1, [0, 0.57, 0.47]); } };
    }
    if (o.has("stand")) {
      const base: Base = { hips: [0, 0.965, -0.02], lean: 16, chest: 14, look: 6, leg: {} }, arm: Arm = { grip: [0.22, 1.16, 0.34], thumb: UP, pole: [0.6, -1, -0.3] };
      return { view: -62, frames: [-94, -190].map((a): Pose => ({ ...base, arm, leg: { thigh: [0.02, -1, 0.02], shin: sag(a), toe: sag(a + 88), knee: AHEAD }, legR: { at: [0.1, 0.093, 0], out: 4 } })), build(g) { g.pad([0.62, 0.13], [0.95, 0.15], 0.34); g.rod([0, 0.8, 0.18], [0, 0.8, 0.45], 0.03); g.rod([0, 0, 0.45], [0, 1.2, 0.45], 0.04); g.both((s) => g.rod([s * 0.22, 1.08, 0.34], [s * 0.22, 1.26, 0.34], 0.016, g.rubber)); g.rod([0, 1.16, 0.45], [0.22, 1.1, 0.34], 0.016); g.rod([0, 1.16, 0.45], [-0.22, 1.1, 0.34], 0.016); const at = (b: Body) => b.left.ankle.clone().addScaledVector(b.left.toe, -0.09); g.roller(at, 0.2); g.rod((b) => at(b).setX(0.24), [0.24, 0.52, 0.02], 0.022); g.rod([0.24, 0.52, 0.02], [0, 0.52, 0.45], 0.028); } };
    }
    const turned = o.has("in") ? -0.28 : o.has("out") ? 0.3 : 0, ankle = o.has("plantar") ? 28 : 82;
    const base: Base = { hips: [0, 0.74, 0], lean: 90, look: 78, leg: {} }, arm: Arm = { grip: [0.24, 0.42, 0.6], thumb: UP, pole: [1, -0.2, 0] };
    const at = (a: number): Pose => ({ ...base, arm, leg: { thigh: [0.03, -0.03, -1], shin: sag(a), toe: sag(a + ankle, turned), knee: DOWN } });
    return { view: -60, frames: [at(184), at(72)], build(g) { g.pad([0.6, -0.46], [0.6, 0.62], 0.42); for (const z of [-0.25, 0.45]) { g.rod([0, 0.57, z], [0, 0.03, z], 0.035); g.box([0.5, 0.04, 0.08], [0, 0.02, z]); } g.both((s) => { g.rod([s * 0.24, 0.34, 0.6], [s * 0.24, 0.52, 0.6], 0.016, g.rubber); g.rod([0, 0.5, 0.52], [s * 0.24, 0.5, 0.6], 0.016); }); shinPads(g, -1, [0, 0.71, -0.45]); g.rod([0, 0.71, -0.5], [0, 0.5, -0.4], 0.02); } };
  },
  backExt(o) {
    const leg: Leg = { thigh: [0.03, -0.72, -0.72], shin: [0, -0.72, -0.72], toe: [0.04, -0.66, 0.75], knee: AHEAD }, arm: Arm = { up: [-0.1, -0.35, 0.9], fore: [-1, 0.55, -0.1], fingers: [-0.8, 0.8, -0.1], palm: BACK, curl: 0.1 };
    const chest = (p: Omit<Pose, "arm">): Pose => ({ ...p, arm: { grip: [-0.13, 0.03, 0.15], onChest: true, fingers: [-0.8, 0.55, -0.1], palm: [0, 0, -1], curl: 0.08, pole: [0.6, -1, 0.5] } });
    void arm;
    if (o.has("flat")) {
      const flat: Leg = { thigh: [0.03, -0.03, -1], shin: [0, -0.02, -1], toe: [0.03, -1, 0.05], knee: DOWN }, hips: V3 = [0, 0.98, 0.1];
      return { lowerFirst: true, view: -72, frames: [chest({ hips, lean: 90, look: 80, leg: flat }), chest({ hips, lean: 160, chest: 170, look: 165, leg: flat })], build(g) { g.pad([0.83, -0.4], [0.83, 0.1], 0.44, 0.09); g.rod([0, 0.8, -0.15], [0, 0.04, -0.15], 0.04); g.rod([0, 0.79, -0.15], [0, 0.79, -0.85], 0.03); g.roller([0, 1.06, -0.72], 0.5); g.roller([0, 0.86, -0.62], 0.5, 0.045); g.rod([0, 0.79, -0.72], [0, 1.06, -0.72], 0.022); g.rod([0, 0.04, -0.85], [0, 0.04, 0.35], 0.035); g.rod([0, 0.79, -0.85], [0, 0.04, -0.85], 0.03); for (const z of [-0.85, 0.35]) g.box([0.55, 0.04, 0.08], [0, 0.02, z]); } };
    }
    return { lowerFirst: true, view: -72, frames: [chest({ hips: [0, 0.98, 0.1], lean: 45, look: 40, leg }), chest({ hips: [0, 0.98, 0.1], lean: 128, chest: 134, look: 128, leg })], build(g) { const pad = g.pad([0.72, 0.03], [0.93, 0.23], 0.42, 0.09); pad.position.y -= 0.03; g.rod([0, 0.8, 0.12], [0, 0.05, 0.2], 0.035); const [, y, z] = [0, 0.98 - 0.72 * 0.9, 0.1 - 0.64]; g.roller([0, y + 0.02, z - 0.1], 0.5); const plate = g.box([0.5, 0.03, 0.3], [0, y - 0.09, z + 0.13], g.frame, 42); void plate; g.rod([0, y - 0.1, z + 0.1], [0, 0.05, z + 0.1], 0.03); g.rod([0, 0.04, z - 0.2], [0, 0.04, 0.4], 0.035); g.rod([0, y + 0.02, z - 0.1], [0, 0.04, z - 0.1], 0.024); g.both((s) => g.rod([s * 0.25, 0.04, 0.2], [0, 0.04, 0.2], 0.03)); } };
  },
  hipThrust() {
    const pivot: [number, number] = [0.545, -0.36];
    const at = (lean: number, look: number): Pose => { const h: V3 = [0, pivot[0] - Math.cos(lean * rad) * 0.4 + Math.sin(-lean * rad) * 0.0, pivot[1] - Math.sin(lean * rad) * 0.4]; return { hips: h, lean, look, leg: { at: [0.17, 0.093, 0.5], out: 14, knee: [0.25, 1, 0.4] }, arm: { grip: [0.32, h[1] + 0.17, h[2] + 0.07], thumb: IN, pole: [1, -0.4, -0.2] } }; };
    return { view: 34, frames: [at(-52, -22), at(-92, -48)], build(g) { g.pad([0.4, -0.62], [0.4, -0.3], 1.1, 0.08); g.both((s) => { g.rod([s * 0.4, 0.37, -0.46], [s * 0.4, 0.03, -0.46], 0.028); }); g.barbell(); const roll = new THREE.Group().add(g.tube(0.045, 0.36, g.leather, 24)); g.follow(roll, (b) => along(new THREE.Vector3(1, 0, 0), middle(b))); } };
  },

  // Calves and shins
  calf(o) {
    const machine = o.has("machine"), one = o.has("one"), donkey = o.has("donkey"), top = machine || one || donkey ? 0.12 : 0.1, ball: V3 = [one ? 0.05 : 0.13, top, 0.1];
    const at = (a: number): Pose => {
      const leg = onBall(ball, a, one ? 0 : 6), up = leg.at![1] - 0.093;
      if (donkey) return { hips: [0, 0.96 + up, -0.03], lean: 82, chest: 84, look: 66, leg, arm: { grip: [0.18, 0.98, 0.72], fingers: [-0.9, 0, 0.4], palm: DOWN, curl: 0.1, pole: [1, -0.6, 0] } };
      return { hips: [0, 0.985 + up, 0.01], lean: 2, chest: 1, look: 0, leg, ...(one ? { legR: { thigh: [0.02, -1, 0.2], shin: [0, -0.45, -1], toe: [0, -0.9, -0.3], knee: AHEAD } } : {}), arm: machine ? { grip: [0.27, 1.52 + up, 0.24], thumb: [-0.4, 1, 0], pole: [0.8, -1, 0.2] } : { grip: [0.3, 1.18, 0.42], thumb: IN, pole: [0.6, -1, -0.3] } };
    };
    return { view: one ? 150 : 38, frames: [at(17), at(-34)], build(g) {
      g.box([0.6, top, 0.26], [0, top / 2, 0.16], g.wood);
      if (donkey) { g.pad([0.93, 0.5], [0.93, 1.0], 0.44); g.rod([0, 0.9, 0.75], [0, 0, 0.75], 0.04); }
      else if (machine) { g.both((s) => { g.follow(shoulderPad(g), (b) => b.spine(0.52).multiply(new THREE.Matrix4().makeTranslation(s * 0.155, 0.045, 0.0))); g.handleAt(s, 0.13); const pad = (b: Body) => new THREE.Vector3(s * 0.155, 0.6, 0).applyMatrix4(b.spine(0)); g.rod(pad, (b) => pad(b).add(new THREE.Vector3(0, 0.02, 0.3)), 0.024); g.rod((b) => pad(b).add(new THREE.Vector3(0, 0.02, 0.3)), [s * 0.155, 1.3, 0.72], 0.024); g.rod((b) => g.side(b, s).grip, (b) => pad(b).add(new THREE.Vector3(0, 0.02, 0.2)), 0.014, g.steel); }); g.rod([0, 0, 0.75], [0, 1.95, 0.75], 0.05); g.rod([-0.2, 1.3, 0.72], [0.2, 1.3, 0.72], 0.03); g.box([0.6, 0.04, 0.9], [0, 0.02, 0.4]); }
      else { g.rod([-0.6, 1.18, 0.42], [0.6, 1.18, 0.42], 0.0155, g.steel); g.both((s) => g.rod([s * 0.6, 0, 0.42], [s * 0.6, 1.9, 0.42], 0.034)); }
    } };
  },
  seatedCalf() {
    const at = (a: number): Pose => ({ hips: [0, SEAT + 0.17, -0.06], lean: 6, chest: 4, look: 4, leg: { ...onBall([0.12, 0.13, 0.5], a), knee: [0, 1, 0.5] }, arm: { grip: [0.13, 0.86, 0.36], thumb: UP, pole: [0.7, -1, -0.3] } });
    return { view: -35, frames: [at(17), at(-32)], build(g) { g.stool(-0.08, SEAT + 0.05); g.box([0.5, 0.13, 0.12], [0, 0.065, 0.53], g.wood); const knee = (b: Body) => b.left.knee.clone().setX(0).add(new THREE.Vector3(0, 0.1, -0.06)); g.follow(new THREE.Group().add(g.tube(0.055, 0.46, g.leather, 24)), (b) => along(new THREE.Vector3(1, 0, 0), knee(b))); g.rod((b) => knee(b), [0, 0.4, 1.0], 0.03); g.rod([0, 0, 0.95], [0, 0.42, 1.0], 0.035); g.both((s) => { g.handleAt(s, 0.13); g.rod((b) => knee(b).setX(s * 0.13).add(new THREE.Vector3(0, 0.03, 0)), (b) => g.side(b, s).grip, 0.014); }); g.rod([0, 0.04, -0.25], [0, 0.04, 1.0], 0.035); const weight = (b: Body) => knee(b).lerp(new THREE.Vector3(0, 0.4, 1.0), 0.45); g.both((s) => { g.rod(weight, (b) => weight(b).setX(s * 0.26), 0.02, g.steel); g.follow(sidePlate(g), (b) => along(new THREE.Vector3(1, 0, 0), weight(b).setX(s * 0.18))); }); } };
  },
  tibialis() {
    const at = (lift: number): Pose => ({ hips: [0, 0.93, 0.1], lean: -7, chest: -4, look: 0, leg: { at: [0.12, 0.093 + (lift ? 0.012 : 0), 0.38], out: 5, pitch: lift ? -30 : 0, knee: [0, 0, 1] }, arm: { ...REST, up: [0.15, -1, -0.05] } });
    return { view: 62, frames: [at(0), at(1)], build: (g) => { g.box([1.5, 2.1, 0.06], [0, 1.05, -0.09], g.frame); } };
  },

  // Core
  lyingLegs() {
    const arm: Arm = { grip: [0.24, 0.035, 0.02], fingers: AHEAD, palm: DOWN, curl: 0.05, pole: [1, 0, 0] };
    return { view: 62, frames: [10, 86].map((a): Pose => ({ hips: [0, 0.125, 0], lean: -90, look: -80, arm, leg: { thigh: sag(a), shin: sag(a - 2), toe: sag(a + 55), knee: UP } })), build: (g) => { const m = g.pad([0.0, -0.95], [0.0, 1.0], 0.66, 0.02); m.position.y = 0.0; } };
  },
  garhammer(o) {
    if (o.has("hang")) {
      const at = (y: number, z: number, lean: number, thigh: number, shin: number): Pose => ({ hips: [0, y, z], lean, chest: lean * 0.4, look: 8, arm: { grip: [0.24, 2.2, 0], thumb: BACK, pole: [1, 0, -0.2] }, leg: { thigh: sag(thigh, 0.04), shin: sag(shin), toe: sag(shin + 60), knee: AHEAD } });
      return { view: 40, frames: [at(1.13, -0.02, -4, 0, -92), at(1.17, 0.04, -34, 58, -62)], build(g) { hangingBar(g, -0.18); g.both((s) => g.rod([s * 0.24, 2.2, -0.18], [s * 0.24, 2.2, 0.1], 0.0165, g.steel)); } };
    }
    if (o.has("floor")) {
      const at = (hips: V3, lean: number, chest: number, thigh: number, shin: number): Pose => ({ hips, lean, chest, look: -84, arm: { grip: [0.02, 0.16, -1.0], thumb: UP, pole: [1, 0.3, 0] }, armR: { grip: [0.02, 0.28, -1.0], thumb: UP, pole: [1, 0.3, 0] }, leg: { thigh: sag(thigh, 0.03), shin: sag(shin), toe: sag(shin + 60), knee: UP } });
      return { view: 72, frames: [at([0, 0.125, 0], -90, -90, 88, 0), at([0, 0.27, -0.03], -122, -98, 138, 44)], build(g) { const m = g.pad([0, -0.85], [0, 0.8], 0.66, 0.02); m.position.y = 0; g.rod([0, 0, -1.02], [0, 1.1, -1.02], 0.034); g.box([0.5, 0.04, 0.12], [0, 0.02, -1.02]); } };
    }
    const tilt = -24, base: Base = { hips: [0, 0.68, 0], lean: tilt - 90 + 48, look: 0, leg: {} };
    void base;
    const lean = -66, body: Base = { hips: [0, 0.48, 0.1], lean, look: lean + 8, leg: {} }, top = spot(pose(body, REST), 0.13, 0.86, -0.02);
    const at = (hips: V3, l: number, thigh: number, shin: number): Pose => ({ hips, lean: l, chest: lean, look: lean + 8, arm: { grip: top, thumb: IN, pole: [1, 0.3, -0.2] }, leg: { thigh: sag(thigh, 0.05), shin: sag(shin), toe: sag(shin + 60), knee: UP } });
    return { view: -68, frames: [at(body.hips, lean, 82, -2), at([0, 0.53, 0.09], lean - 26, 128, 34)], build(g) { const under = (y: number): [number, number] => { const [, a, b] = spot(pose(body, REST), 0, y, -0.16); return [a, b]; }; g.bench(under(-0.35), under(0.72)); g.roller(top, 0.4, 0.045); g.rod([0, under(0.72)[0], under(0.72)[1]], top.map((n, i) => (i ? n : 0)) as V3, 0.022); } };
  },
  hangingLegs() {
    const at = (thigh: number, lean: number, y: number, z: number): Pose => ({ hips: [0, y, z], lean, chest: lean * 0.4, look: 8, arm: { grip: [0.24, 2.2, 0], thumb: BACK, pole: [1, 0, -0.2] }, leg: { thigh: sag(thigh, 0.02), shin: sag(thigh - 6), toe: sag(thigh + 60), knee: AHEAD } });
    return { view: 32, frames: [at(-88, 0, 1.13, 0), at(30, -28, 1.16, 0.03)], build(g) { hangingBar(g, -0.18); g.both((s) => g.rod([s * 0.24, 2.2, -0.18], [s * 0.24, 2.2, 0.1], 0.0165, g.steel)); } };
  },
  crunch(o) {
    if (o.has("kneel")) {
      const leg: Leg = { at: [0.13, 0.075, -0.5], toe: [0, -0.1, -1], knee: [0, 0, 1] }, arm: Arm = { grip: [0.09, 0.27, 0.13], onChest: true, thumb: [-0.2, 1, 0.1], pole: [0.8, -1, 0.6] };
      return { view: 62, frames: [{ hips: [0, 0.53, -0.18], lean: 12, chest: 18, look: 20, leg, arm }, { hips: [0, 0.52, -0.2], lean: 40, chest: 104, look: 118, leg, arm }], build(g) { g.tower(0, 0.75, 2.1); g.rope([0, 2.1, 0.75]); } };
    }
    const arm: Arm = { grip: [0.1, 0.12, 0.18], onChest: true, thumb: [-0.1, 1, -0.3], pole: [0.8, -1, 0.2] };
    const base: Base = { ...STAND, hips: [0, 0.97, 0], leg: { at: [0.15, 0.093, 0], out: 10 } };
    return { view: -52, frames: [pose({ ...base, lean: 4, chest: 6, look: 6 }, arm), pose({ ...base, hips: [0, 0.955, -0.05], lean: 16, chest: 66, look: 74 }, arm)], build(g) { g.tower(0, -0.6, 2.1); const from: V3 = [0, 2.1, -0.6]; const nape = (b: Body) => new THREE.Vector3(0, 0.62, -0.13).applyMatrix4(b.spine(0)); g.cable(from, nape); g.both((s) => { const over = (b: Body) => new THREE.Vector3(s * 0.1, 0.555, -0.01).applyMatrix4(b.spine(0)); g.rod(nape, over, 0.013, g.accent); g.rod(over, (b) => g.side(b, s).grip, 0.013, g.accent); g.rod((b) => g.side(b, s).grip.clone().addScaledVector(g.side(b, s).thumb, 0.05), (b) => g.side(b, s).grip.clone().addScaledVector(g.side(b, s).thumb, -0.07), 0.014, g.accent); }); } };
  },
  plank() {
    const at = (y: number): Pose => ({ hips: [0, y, 0], lean: 80, chest: 80, look: 84, arm: { up: [0.03, -1, 0.06], fore: [-0.3, -0.02, 1], thumb: UP, curl: 0.9 }, leg: { at: [0.09, 0.15, -0.88], pitch: 62, knee: [0, -1, 0.3] } });
    return { view: 60, seconds: [1.6, 1.6], frames: [at(0.29), at(0.296)], build: (g) => { const m = g.pad([0.0, -1.1], [0.0, 0.95], 0.66, 0.02); m.position.y = 0; } };
  },
  rollout() {
    const leg: Leg = { at: [0.1, 0.075, -0.56], toe: [0, -0.1, -1], knee: [0, -0.6, 1] };
    const at = (hips: V3, lean: number, z: number): Pose => ({ hips, lean, chest: lean + 8, look: lean - 6, leg, arm: { grip: [0.14, 0.095, z], thumb: IN, pole: [0.8, 0.2, -1] } });
    return { lowerFirst: true, view: 62, frames: [at([0, 0.52, -0.2], 62, 0.36), at([0, 0.35, 0.09], 82, 1.12)], build: (g) => { const w = new THREE.Group(); const wheel = g.tube(0.095, 0.05, g.rubber, 40); wheel.rotation.z = Math.PI / 2; const axle = g.tube(0.014, 0.4, g.steel); axle.rotation.z = Math.PI / 2; w.add(wheel, axle); g.follow(w, (b) => new THREE.Matrix4().setPosition(middle(b))); } };
  },
  pallof() {
    const base: Base = { ...STAND, hips: [0, 0.95, -0.03], lean: 6, chest: 4, leg: { at: [0.19, 0.093, 0], out: 10 } }, from: V3 = [-1.15, 1.2, 0.3];
    const arm = (z: number): Arm => ({ grip: [0.018, 1.2, z], fingers: [-0.45, 0.25, 0.8], palm: [-0.9, 0, -0.35], curl: 0.6, pole: [0.8, -1, 0] });
    return { view: 28, frames: [pose(base, arm(0.24)), pose(base, arm(0.6))], build(g) { g.tower(-1.15, 0.3, 1.2); g.cable(from, (b) => middle(b)); g.follow(new THREE.Group().add(g.tube(0.016, 0.12, g.rubber)), (b) => new THREE.Matrix4().setPosition(middle(b))); } };
  },

  // Whole body
  walk(o) {
    const push = o.has("push"), pull = o.has("pull");
    const base: Omit<Pose, "leg" | "arm"> = push ? { hips: [0, 0.84, -0.3], lean: 48, chest: 46, look: 20 } : pull ? { hips: [0, 0.86, -0.12], lean: -8, chest: -6, look: 0 } : { hips: [0, 0.965, 0], lean: 3, chest: 2, look: 0 };
    const arm: Arm = push ? { grip: [0.24, 1.08, 0.42], thumb: UP, pole: [0.5, -1, -0.5] } : pull ? { grip: [0.02, 1.2, 0.44], thumb: UP, pole: [0.4, -1, 0] } : { up: [0.16, -1, 0], fore: [0.04, -1, 0.06], thumb: AHEAD };
    const reachOut = push ? 0.3 : 0.27, mid = push ? -0.42 : 0;
    const foot = (z: number, y = 0, pitch = 0): Leg => ({ at: [0.1, 0.093 + y, mid + z], out: 4, pitch, knee: [0.05, 0, 1] });
    const a: Pose = { ...base, arm, leg: foot(reachOut), legR: foot(-reachOut, 0.07, 38) }, b: Pose = { ...base, hips: [0, base.hips[1] + 0.02, base.hips[2]], arm, leg: foot(0), legR: foot(0.02, 0.12, 12) };
    const steps = [a, b, mirrorAll(a), mirrorAll(b)].map((p) => (pull ? { ...p, arm, armR: { ...arm, grip: [0.02, 1.05, 0.44] as V3 } } : p));
    return { view: push ? 24 : pull ? 132 : 25, seconds: [0.42, 0.42, 0.42, 0.42], frames: pull ? [...steps].reverse() : steps, build(g) {
      if (push || pull) {
        // The pull holds one of the two posts, so the sled stands to that side.
        const z = push ? 0.42 : 0.46, x = pull ? -0.24 : 0, tall = pull ? 1.35 : 1.2;
        g.both((s) => { g.box([0.09, 0.05, 1.0], [x + s * 0.3, 0.03, z + 0.42], g.accent); g.rod([x + s * 0.24, 0.05, z], [x + s * 0.24, tall, z], 0.022, g.steel); });
        g.rod([x - 0.24, 0.3, z], [x + 0.24, 0.3, z], 0.018, g.steel); g.box([0.6, 0.05, 0.3], [x, 0.09, z + 0.5]); g.rod([x, 0.1, z + 0.5], [x, 0.5, z + 0.5], 0.022, g.steel);
        for (let i = 0; i < 3; i++) { const w = g.put(sidePlate(g)); w.position.set(x, 0.14 + i * 0.046, z + 0.5); }
      }
      else g.dumbbells();
    } };
  },
  clean() {
    const leg: Leg = { at: [0.12, 0.093, -0.02], out: 10 }, x = 0.29, hold = (y: number, z: number, pole: V3 = [0.7, 0, -1]): Arm => ({ grip: [x, y, z], thumb: IN, pole });
    const rack = (y: number, z: number): Arm => ({ grip: [0.22, y, z], thumb: IN, pole: [0.25, -0.3, 1] });
    return { view: 30, seconds: [0.7, 0.35, 0.3, 0.7, 1.5], frames: [
      { hips: [0, 0.58, -0.29], lean: 55, chest: 52, look: 26, leg, arm: hold(0.225, 0.085) },
      { hips: [0, 0.87, -0.16], lean: 28, chest: 24, look: 10, leg, arm: hold(0.66, 0.13) },
      { hips: [0, 1.07, 0.02], lean: -6, look: 0, shrug: 0.06, leg: { ...leg, at: [0.12, 0.17, -0.02], pitch: 38 }, arm: hold(1.08, 0.14, [1, 0.6, 0]) },
      { hips: [0, 0.76, -0.14], lean: 16, chest: 8, look: 4, leg, arm: rack(1.21, 0.14) },
      { hips: [0, 0.985, -0.02], lean: 2, look: 0, leg, arm: rack(1.44, 0.15) }], build: (g) => { g.barbell(); } };
  },
  slam() {
    const leg: Leg = { at: [0.18, 0.093, 0], out: 12 };
    const arm = (up: V3, fore: V3): Arm => ({ up, fore, fingers: fore, palm: [-1, 0, 0], curl: 0.15 });
    return { view: 45, seconds: [0.5, 0.35, 1.2], frames: [pose({ ...STAND, leg }, arm([0, 0.95, 0.3], [-0.1, 1, 0.1])), pose({ hips: [0, 0.76, -0.27], lean: 60, chest: 62, look: 54, leg }, arm([0, -0.9, 0.45], [-0.1, -1, 0.25])), pose({ hips: [0, 0.95, -0.06], lean: 14, look: 8, leg }, arm([0, -0.3, 1], [-0.1, 0.4, 1]))], build: (g) => { g.follow(new THREE.Mesh(new THREE.SphereGeometry(0.125, 32, 24), g.rubber), (b) => new THREE.Matrix4().setPosition(b.left.wrist.clone().add(b.right.wrist).multiplyScalar(0.5).addScaledVector(b.left.fingers, 0.09))); } };
  },
};

// Machine parts several patterns share.
/** The pulldown machine: its seat, the roller over the thighs and the frame. */
function thighPad(g: Gym) { g.stool(0, SEAT); g.roller([0, 0.72, 0.36], 0.56, 0.06); g.rod([0, 0, 1.05], [0, 2.4, 1.05], 0.04); g.rod([0, 0.72, 0.36], [0, 0.55, 0.7], 0.028); g.rod([0, 0.55, 0.7], [0, 0.03, 0.7], 0.03); g.rod([0, 2.38, 1.05], [0, 2.38, 0.1], 0.035); g.box([0.5, 0.04, 1.3], [0, 0.02, 0.5]); }
function chair(g: Gym, forward = 0, high = SEAT) { g.stool(-0.02 + forward * 0, high); g.pad([high + 0.1, -0.19], [high + 0.72, -0.27], 0.32); g.rod([0, 0.04, -0.3], [0, high + 0.5, -0.31], 0.035); g.rod([0, 0.04, -0.3], [0, 0.04, 0.1], 0.03); }
function chestPad(g: Gym, from: number, away: number) { g.follow(g.cushion(0.26, 0.3, 0.07), (b) => b.spine(from).multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.17))); g.rod((b) => new THREE.Vector3(0, from, 0.2).applyMatrix4(b.spine(0)), [0, 0.75, away], 0.026); g.rod([0, 0, away], [0, 1.0, away], 0.04); }
/** One lever for each hand, from a pivot to a handle. The upright can stand further back than the pivot. */
function levers(g: Gym, pivot: V3, post = pivot[2]) { g.both((s) => { const at: V3 = [pivot[0] * s, pivot[1], pivot[2]]; const elbow = (b: Body) => g.side(b, s).grip.clone().setX(at[0]); g.handleAt(s, 0.15); g.rod(at, elbow, 0.026); g.rod(elbow, (b) => g.side(b, s).grip, 0.017, g.steel); g.rod([at[0], 0, post], [at[0], at[1], post], 0.035); if (post !== at[2]) g.rod([at[0], at[1], post], at, 0.03); g.box([0.09, 0.04, 0.45], [at[0], 0.02, post]); g.follow(sidePlate(g), (b) => along(new THREE.Vector3(1, 0, 0), new THREE.Vector3(...at).lerp(elbow(b), 0.42).setX(at[0] + s * 0.07))); }); g.rod([-pivot[0], pivot[1], pivot[2]], [pivot[0], pivot[1], pivot[2]], 0.026); }
/** Rollers at the shins, on an arm that turns around the knee. */
function shinPads(g: Gym, side: 1 | -1, knee: V3) { const at = (b: Body) => b.left.ankle.clone().add(b.right.ankle).multiplyScalar(0.5).add(b.left.knee.clone().sub(b.left.ankle).normalize().multiplyScalar(0.06)).addScaledVector(front(b), side * 0.095); g.roller(at, 0.46); g.both((s) => g.rod([s * 0.27, knee[1], knee[2]], (b) => at(b).setX(s * 0.27), 0.02)); g.rod((b) => at(b).setX(-0.27), (b) => at(b).setX(0.27), 0.012, g.steel); g.rod([-0.27, knee[1], knee[2]], [0.27, knee[1], knee[2]], 0.02); }
/** Out of the front of the shin. */
const front = (b: Body) => { const shin = b.left.ankle.clone().sub(b.left.knee).normalize(); return b.left.toe.clone().setX(0).addScaledVector(shin, -b.left.toe.clone().setX(0).dot(shin)).normalize(); };
const hangingBar = (g: Gym, z = 0) => { g.rod([-0.62, 2.2, z], [0.62, 2.2, z], 0.0155, g.steel); g.both((s) => { g.rod([s * 0.62, 0, z], [s * 0.62, 2.25, z], 0.034); g.box([0.08, 0.04, 0.8], [s * 0.62, 0.02, z]); }); };
const shoulderPad = (g: Gym) => { const p = g.cushion(0.12, 0.2, 0.07); p.rotation.x = Math.PI / 2; return new THREE.Group().add(p); };
/** A plate standing across the y axis. */
const sidePlate = (g: Gym) => { const h = new THREE.Group(); const inner = new THREE.Group(); g.plates(inner, 0.0001, 0.19); inner.rotation.z = Math.PI / 2; h.add(inner); return h; };
const turnedPlate = sidePlate;
const shoulderBar = (p: Pose) => spot(p, 0, 0.47, -0.145)[1];

/** The side a movement is seen from, where it differs from its pattern's usual side. */
const VIEWS: Record<string, number> = {
  "bench 40 bar": -35, "bench bar smith mid": -35, "bench close smith": -40, "bench close quarter": 40, "bench -15 bar mid": 150,
  "fly neutral": 168, "skull -15": 152, "pullover": -60, "machinePress -25": -35,
  "cableRow": -40, "cableRow wide": -36, "cableRow ez": -36, "cableRow ez under": -36, "cableRow single": -115, "pulldown wide": -150, "machineRow": -60, "row smith 42": -45,
  "curl cable ez": -80, "curl cable ez pronated": -80, "curl cable rope": 68, "curl bar wide": 28, "inclineCurl 80 zottman": 8, "inclineCurl 75 zottman": 45, "inclineCurl 45 hammer": 25,
  "facePull sit": -125, "press db quarter": 20, "frontRaise db": 14, "frontRaise ez": 20, "wideRow db": 6, "rearRaise sit swing": 35, "proneY": 72, "chestRaise": 34,
  "hack": -72, "hack close": -50, "legExt": -42, "legCurl sit": -45, "sissy free": 35, "calf machine": -76, "deadlift trap": 40,
};
/** One and a quarter reps: down, a quarter of the way up, down again, then all the way up. */
function quarterRep({ frames, lowerFirst, ...scene }: Scene): Scene {
  const [top, bottom] = lowerFirst ? frames : [frames[1], frames[0]];
  return { ...scene, frames: [top, bottom, between(bottom, top, 0.3), bottom], seconds: [2, 0.6, 0.7, 1.4] };
}

const NUMBER = /^-?\d+$/;
/** The scene for a code, or nothing when this version of the app doesn't know it. */
export function sceneOf(code: string | undefined): Scene | undefined {
  const [name, ...words] = (code ?? "").split(" ");
  if (!Object.hasOwn(PATTERNS, name)) return undefined;
  const given = words.find((w) => NUMBER.test(w));
  const plain = PATTERNS[name]({ has: (w) => words.includes(w), number: (otherwise) => (given === undefined ? otherwise : Number(given)) });
  const seen = { ...plain, view: VIEWS[code!] ?? plain.view }, scene = words.includes("quarter") && seen.frames.length === 2 ? quarterRep(seen) : seen;
  // A pause stays in the low position for a moment longer.
  return words.includes("pause") ? { ...scene, frames: [scene.frames[0], scene.frames[1], scene.frames[1]], seconds: [2.3, 1.4, 1.3] } : scene;
}
