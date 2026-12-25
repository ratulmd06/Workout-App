import * as THREE from "three";
import type { Gym } from "./gym";
import type { Arm, Body, Leg, Pose, V3 } from "./mannequin";
import { AHEAD, BACK, type Base, DOWN, foot, hand, IN, lying, mirrorAll, onBall, OUT, type Pattern, plus, pose, sag, SIT, SEAT, spot, STAGGER, STAND, UP } from "./poses";

/** Warm-ups, stretches and floor work. Same rules as patterns.ts: a code names one of these, then its options. */
const mat = (g: Gym, from = -1.1, to = 1.1) => { g.pad([0, from], [0, to], 0.7, 0.02).position.y = 0; };
const HANG: Arm = hand([0.24, 0.9, 0.04], DOWN, IN, [0.3, 0, -1]);
const flat = (x: number, z: number): Leg => foot([x, 0.093, z], [0.12, 0, 1]);
/** Hands on the hips, for a body that may lean. */
const akimbo = (p: Base): Arm => hand(spot({ ...p, arm: HANG }, 0.21, 0.07, 0.05), [-0.7, -0.4, 0.3], [-0.9, 0, -0.2], [1, 0, -0.4], 0.25);
const onHips = (p: Base): Pose => ({ ...p, arm: akimbo(p) });
/** Standing on the balls of the feet. */
const tiptoe = (x: number, z = 0.12): Leg => ({ ...onBall([x, 0.008, z], -36), knee: AHEAD });
const PRONE: Base = { hips: [0, 0.13, 0], lean: 90, look: 82, leg: foot([0.1, 0.075, -0.86], [0, -0.25, -1], DOWN) };

export const MOBILITY: Record<string, Pattern> = {
  // Moving warm-ups
  inchworm() {
    const floor = (x: number, z: number): Arm => hand([x, 0.05, z], AHEAD, DOWN, [0.6, 0.2, -1], 0.05);
    const stand = (z: number): Pose => ({ hips: [0, 0.99, z - 0.01], lean: 2, look: 0, leg: flat(0.1, z), arm: hand([0.24, 0.9, z + 0.04], DOWN, IN, [0.3, 0, -1]) });
    const fold = (z: number): Pose => ({ hips: [0, 0.92, z - 0.12], lean: 128, chest: 150, look: 140, leg: flat(0.1, z), arm: floor(0.2, z + 0.3) });
    const pike = (feet: number, hands: number): Pose => ({ hips: [0, 0.8, feet + 0.4], lean: 118, chest: 122, look: 118, leg: foot([0.1, 0.12, feet], [0, -0.35, 1]), arm: floor(0.2, hands + 0.05), armR: floor(0.2, hands - 0.07) });
    const plank: Pose = { hips: [0, 0.43, 0.86], lean: 72, look: 62, leg: foot([0.1, 0.15, 0], [0, -0.88, 0.47], [0, -1, 0.3]), arm: floor(0.22, 1.36) };
    return { view: 62, seconds: [1, 0.9, 0.9, 1, 1, 0.9, 1.1, 0.7, 0.02], frames: [stand(0), fold(0), pike(0, 1), plank, plank, pike(0.38, 1.36), fold(1.06), stand(1.06), stand(1.06)] };
  },
  /** A long lunge, elbow to the floor, then the same arm to the ceiling. */
  greatest() {
    const front = foot([0.13, 0.093, 0.5], [0.08, 0, 1], [0.2, 0.6, 1]), behind = foot([0.1, 0.16, -0.88], [0, -0.75, 0.66], [0, -1, 0.3]);
    const other = hand([0.24, 0.05, 0.48], AHEAD, DOWN, [0.7, 0.3, -1], 0.05);
    const stand: Pose = { ...STAND, leg: flat(0.1, 0), legR: flat(0.1, 0), arm: HANG, armR: HANG };
    const at = (y: number, lean: number, arm: Arm, turn = 0): Pose => ({ hips: [0, y, -0.03], lean, chest: lean + 4, look: lean - 14, turn, leg: front, legR: behind, arm, armR: other });
    const set = at(0.44, 74, hand([-0.02, 0.05, 0.48], AHEAD, DOWN, [0.6, 0.3, -1], 0.05));
    const elbow = at(0.36, 86, hand([-0.1, 0.05, 0.62], [-0.8, 0, 0.6], DOWN, [0.4, -1, 0], 0.05));
    const reach = at(0.44, 74, hand([0.33, 1.17, 0.32], UP, [0, 0.1, 1], [0.6, 0, -1], 0.05), 62);
    const side = [stand, set, elbow, elbow, reach, reach, set];
    return { view: -58, seconds: [...side, ...side].map((_, i) => [1, 0.8, 0.7, 0.9, 0.8, 0.8, 1][i % 7]), frames: [...side, ...side.map(mirrorAll)], build: (g) => mat(g) };
  },
  /** On one leg, up on the toes: hug a knee, or pull a heel to the back pocket. */
  oneLegReach(o) {
    const butt = o.has("heel");
    const stand: Pose = { ...STAND, leg: flat(0.1, 0), legR: flat(0.1, 0), arm: HANG, armR: HANG };
    const up: Pose = { hips: [0, 1.08, 0.02], lean: butt ? 4 : 0, look: -4, legR: tiptoe(0.05),
      leg: butt ? foot([0.1, 0.93, -0.25], [0, 0.55, -0.8], DOWN) : foot([0.1, 0.76, 0.4], [0, -0.45, 1], [0, 1, 0.4]),
      arm: butt ? hand([0.17, 1.0, -0.27], [-0.5, -0.4, -0.7], [-0.4, -0.2, 0.9], [0.8, 0, -1], 0.7) : hand([0.17, 1.08, 0.49], [-1, 0, 0], BACK, [0.8, -1, 0], 0.5),
      armR: hand([0.12, 2.1, 0.06], UP, IN, [1, 0, 0.1], 0.05) };
    const frames = [stand, up, up];
    return { view: butt ? -60 : 38, seconds: [1, 1.2, 1, 1, 1.2, 1], frames: [...frames, ...frames.map(mirrorAll)] };
  },
  hops() {
    const leg = (up: number, point: number): Leg => ({ ...onBall([0.09, 0.008 + up, 0.1], point), knee: AHEAD });
    const at = (y: number, l: Leg): Pose => onHips({ hips: [0, y, 0.02], lean: 2, look: 0, leg: l });
    return { view: 22, seconds: [0.24, 0.24], frames: [at(1.0, leg(0, -22)), at(1.17, leg(0.1, -52))] };
  },

  // Holds and stretches
  /** On the back with the legs up a wall and everything pushed long. */
  eldoa() {
    const at = (long: number): Pose => ({ hips: [0, 0.13, 0], lean: -90, look: -92 + long * 4, leg: foot([0.06, 0.99 + long * 0.005, 0.1], long ? [0, 0.42, -1] : [0, 0.95, -0.4], [0, 0.2, -1]), arm: hand([0.16, 0.12, -0.95 - long * 0.05], long ? [-0.15, 1, -0.1] : [-0.1, 0.35, -1], long ? [0, 0, -1] : UP, [1, 0.1, 0], 0.05) });
    return { view: 98, seconds: [1.6, 3, 1.4], frames: [at(0), at(1), at(1)], build(g) { mat(g, -1.15, 0.2); g.box([0.7, 1.25, 0.06], [0, 0.625, 0.235], g.frame); } };
  },
  /** On the floor with one leg bent in front and one to the side. */
  ninety(o) {
    const block = o.has("block"), lift = block ? 0.075 : 0;
    const leg = foot([-0.1, 0.075 + lift, 0.42], [-1, 0, 0.35], [1, 0.1, 0.35]), legR = foot([0.48, 0.07, -0.38], [0.35, 0, -1], [1, 0.1, 0.7]);
    const at = (lean: number, arm: Arm, armR: Arm, turn = 0): Pose => ({ hips: [0, 0.14, 0], lean, chest: lean + 6, look: lean * 0.7, turn, leg, legR, arm, armR });
    const side = (z: number): Arm => hand([0.44, 0.06, z], [0.3, 0, 1], DOWN, [0.6, 0.3, -1], 0.05);
    const tall = at(4, side(0.02), side(0.02), 6);
    const frames = block ? [tall, at(34, hand([0.32, 0.22, 0.42], [-0.6, 0, 0.8], DOWN, [1, 0.3, -0.6], 0.2), side(0.35), 14), at(16, side(0.1), side(0.1), 8)] : [tall, at(58, hand([0.24, 0.06, 0.84], AHEAD, DOWN, [0.6, 0.5, -0.4], 0.05), hand([0.1, 0.06, 0.84], AHEAD, DOWN, [0.6, 0.5, -0.4], 0.05), 16)];
    return { view: block ? 40 : 22, seconds: block ? [1.6, 1.4, 1.4, 1] : [2.2, 2.2, 1.8], frames: [frames[0], frames[1], ...frames.slice(1)], build(g) { mat(g, -0.9, 0.95); if (block) g.box([0.24, 0.08, 0.14], [-0.12, 0.05, 0.43], g.wood); } };
  },
  /** A band around the wrist: first behind the head, then out behind the body. */
  bandShoulder() {
    const back: Base = { ...STAGGER, look: 0 };
    const head = (lean: number): Pose => ({ ...back, hips: [0, 0.955, lean * 0.004], lean, chest: lean + 2, arm: hand([0.13, 1.7, -0.12 + lean * 0.009], [-0.6, -0.8, -0.1], [0, -0.2, 1], [0.3, 1, 0.45], 0.5), armR: HANG });
    const open = (lean: number): Pose => ({ ...back, hips: [0, 0.955, lean * 0.004], lean, chest: lean, turn: -8 - lean, arm: hand([0.56, 1.24, -0.32], [0.65, 0, -0.75], [0.6, 0, 0.75], [0.5, -0.6, -0.4], 0.6), armR: HANG });
    const post: V3 = [0.42, 0, -1.25];
    return { view: -112, seconds: [1.4, 1.6, 1.2, 1.4, 1.6, 1.2], frames: [head(3), head(16), head(16), open(3), open(12), open(12)], build(g) {
      g.rod(post, [post[0], 2.3, post[2]], 0.04); g.box([0.5, 0.05, 0.5], [post[0], 0.025, post[2]]); g.edges.push([post[0], 1.9, post[2] - 0.1]);
      const from = (b: Body) => new THREE.Vector3(post[0], THREE.MathUtils.clamp(1.25 + (b.left.wrist.y - 1.24) * 1.5, 1.2, 1.95), post[2] + 0.04);
      g.both((s) => g.rod((b) => from(b).add(new THREE.Vector3(0, s * 0.03, 0)), (b) => b.left.wrist.clone().addScaledVector(b.left.thumb, s * 0.03), 0.009, g.band));
    } };
  },
  /** One knee down with that foot up on a bench behind. */
  couch() {
    const at = (z: number, lean: number): Pose => onHips({ hips: [0, 0.52, z], lean, look: 0, leg: foot([0.12, 0.093, 0.42], AHEAD, AHEAD), legR: foot([0.1, 0.46, -0.24], [0, 0.35, -1], [0, -1, 0.35]) });
    return { view: 52, seconds: [2.2, 2.2, 1.8], frames: [at(-0.08, 16), at(0.03, -2), at(0.03, -2)], build(g) { mat(g, -0.25, 0.75); g.bench([0.385, -0.34], [0.385, -0.95], undefined, 0.5); } };
  },

  // Joint circles and control
  kneelLift() {
    const down = foot([0.13, 0.075, -0.5], [0, -0.1, -1], AHEAD), top = foot([0.21, 0.15, -0.46], [0.05, -0.1, -1], [0.45, 0.25, 1]);
    const at = (leg: Leg, tip = 0): Pose => onHips({ hips: [0, 0.53, -0.06], lean: 0, look: 0, tip, leg, legR: down });
    const side = [at(down), at(top, -2), at(top, -2)];
    return { view: 40, seconds: [1.1, 0.9, 1, 1.1, 0.9, 1], frames: [...side, ...side.map(mirrorAll)], build: (g) => mat(g, -0.8, 0.5) };
  },
  kneeCircle() {
    const thigh: V3 = [0.03, 0.72, 0.7], legR = foot([0.1, 0.08, 0.87], [0.05, 1, 0.15], UP);
    const at = (shin: V3, toe: V3): Pose => ({ hips: [0, 0.14, 0], lean: -10, chest: 2, look: 16, leg: { thigh, shin, toe, knee: [0, 1, 0.6] }, legR, arm: hand([0.2, 0.32, 0.31], [-1, 0, 0.1], [0, 0.8, 0.6], [0.8, -0.2, -0.6], 0.5), armR: hand([0.02, 0.3, 0.32], [-1, 0, 0.1], [0, 0.8, 0.6], [0.8, -0.2, -0.6], 0.5) });
    return { view: 45, seconds: [1.1, 1.1, 1.1, 1.1], frames: [at([0.02, -1, 0.15], [0.1, 0.1, 1]), at([-0.42, -0.6, 0.62], [-0.6, 0.55, 0.65]), at([0, 0.05, 1], [0, 1, 0.25]), at([0.42, -0.6, 0.62], [0.7, 0.55, 0.6])], build: (g) => mat(g, -0.5, 1.1) };
  },
  /** On one leg: hinge forward with the other leg reaching back. */
  oneLegHinge() {
    const leg = foot([0.05, 0.093, 0], AHEAD, AHEAD);
    return { lowerFirst: true, view: -56, frames: [onHips({ hips: [0.03, 0.985, -0.01], lean: 2, look: 0, leg, legR: foot([0.1, 0.17, -0.16], [0, -0.7, 0.8], AHEAD) }), onHips({ hips: [0.03, 0.93, -0.14], lean: 80, look: 62, leg, legR: foot([0.09, 0.86, -1.0], [0, -1, -0.1], DOWN) })] };
  },
  footBalance() {
    const at = (lift: number, x: number): Pose => onHips({ hips: [x, 0.985, 0], lean: 2, look: 6, leg: foot([0.05, 0.093, 0], AHEAD, [0.05, 0, 1]), legR: foot([0.1, 0.12 + lift, 0.2], [0, 0.1, 1], AHEAD) });
    return { view: 26, seconds: [1.8, 1.8], frames: [at(0, 0.035), at(0.03, 0.045)] };
  },
  /** A band low around the ankle while the knee travels over the toes. */
  bandAnkle() {
    const leg = foot([0.09, 0.093, 0.22], AHEAD, [0.12, 0, 1]), post: V3 = [-1.15, 0.14, 0.2];
    const at = (y: number, z: number, rear: number): Pose => onHips({ hips: [0, y, z], lean: 5, look: 14, leg, legR: { ...onBall([0.11, 0.008, -0.3], rear), knee: AHEAD } });
    return { lowerFirst: true, view: 36, frames: [at(0.95, 0.03, -20), at(0.8, 0.24, -48)], build(g) {
      g.rod([post[0], 0, post[2]], [post[0], 0.9, post[2]], 0.035); g.box([0.4, 0.05, 0.4], [post[0], 0.025, post[2]]);
      g.both((s) => { g.rod(post, [0.09, 0.15, 0.22 + s * 0.055], 0.01, g.band); }); g.rod([0.14, 0.15, 0.165], [0.14, 0.15, 0.275], 0.01, g.band);
    } };
  },
  hipCircle() {
    const base: Base = { hips: [0.02, 0.985, 0], lean: 2, look: 0, leg: {}, legR: foot([0.07, 0.093, 0], AHEAD, AHEAD) }, held: V3 = [0.5, 1.12, 0.16];
    const armR: Arm = { grip: held, thumb: UP, pole: [0.3, -1, -0.3] };
    const at = (thigh: V3, shin: V3, toe: V3, knee: V3): Pose => ({ ...base, leg: { thigh, shin, toe, knee }, arm: akimbo(base), armR });
    return { view: 22, seconds: [1, 1.2, 1.2, 1.1], frames: [at([0.05, -1, 0.1], [0, -1, -0.25], [0, -0.3, 1], AHEAD), at([0.02, 0.25, 1], DOWN, AHEAD, AHEAD), at([1, 0.1, 0.12], [0.05, -1, 0.05], [1, 0, 0.35], OUT), at([0.8, -0.6, -0.35], [0.15, -0.25, -1], [0.3, -0.75, -0.6], [0.8, -0.6, 0.2])], build(g) { g.rod([-held[0], 0, held[2]], [-held[0], 1.9, held[2]], 0.024); g.box([0.35, 0.04, 0.35], [-held[0], 0.02, held[2]]); } };
  },
  /** On the side: the top leg goes from bent in front to long behind, toes turned in. */
  sideKick() {
    const base: Omit<Base, "leg"> = { hips: [0, 0.99, 0], lean: 2, legR: { thigh: [0, -1, 0.35], shin: [0, -1, -0.5], toe: [0, -0.5, 1], knee: AHEAD } };
    const armR: Arm = { up: [0.12, 0.8, 0.45], fore: [-0.45, 0.6, -0.55], fingers: [-0.6, 0.5, -0.5], palm: [-0.6, 0.2, 0.4], curl: 0.2 };
    const arm = hand([-0.17, 1.24, 0.42], [0, 1, 0.2], IN, [0.9, -0.3, 0], 0.05);
    const at = (thigh: V3, shin: V3, toe: V3): Pose => ({ ...base, leg: { thigh, shin, toe, knee: AHEAD }, arm, armR });
    return { view: 12, roll: { degrees: 90, at: [0.8, 0.2, 0] }, seconds: [1.3, 0.7, 1.5], frames: [at([0.02, -0.25, 1], [-0.05, -1, -0.15], [-0.3, -0.2, 1]), at([0.32, -1, -0.32], [0.3, -1, -0.34], [-0.55, -0.35, 0.8]), at([0.32, -1, -0.32], [0.3, -1, -0.34], [-0.55, -0.35, 0.8])] };
  },
  /** Seated, thumbs together, drawing a sideways 8 in front of the eyes. */
  eyeEight() {
    const frames = Array.from({ length: 8 }, (_, i): Pose => {
      const a = (i / 8) * 2 * Math.PI, x = Math.sin(a) * 0.17, y = 1.23 + Math.sin(2 * a) * 0.075;
      const one = (d: number): Arm => ({ grip: [d + 0.035, y, 0.5], thumb: UP, pole: [0.7, -1, 0] });
      return { ...SIT, look: 0, arm: one(x), armR: one(-x) };
    });
    return { view: 12, seconds: frames.map(() => 0.55), frames, build(g) { g.stool(-0.02, SEAT); } };
  },
  shoulderCircle() {
    const at = (dir: V3, thumb: V3, turn = 0): Pose => ({ ...STAND, turn, arm: { up: dir, fore: dir, thumb, curl: 0.05 }, armR: { up: [0.14, -1, 0], fore: [0.05, -1, 0.12], thumb: AHEAD, curl: 0.3 } });
    return { view: 42, seconds: [1.1, 1.1, 1.1, 1.1, 1], frames: [at([0.12, -1, 0.08], AHEAD), at([-0.2, 0, 1], UP), at([0.08, 1, 0.1], BACK), at([0.55, 0.35, -0.85], [0.5, -0.9, -0.05]), at([0.25, -1, -0.5], [-0.7, -0.1, -0.2])] };
  },
  /** Straight arm on a band: only the shoulder blade moves. */
  bandBlade() {
    const post: V3 = [0.2, 1.32, 1.35];
    const at = (dir: V3, turn: number, lean = 2, shrug = 0): Pose => ({ ...STAND, lean, chest: lean, look: 0, turn, shrug, arm: { up: dir, fore: dir, thumb: UP }, armR: { up: [0.14, -1, 0], fore: [0.05, -1, 0.12], thumb: AHEAD } });
    return { view: 128, seconds: [1.1, 1.1, 1.1, 1.1], frames: [at([0.04, -0.05, 1], -14), at([0.04, -0.05, 1], 12), at([0.04, -0.3, 1], -12, 12, 0.03), at([0.04, -0.36, 1], 10, 12, -0.02)], build(g) { g.rod([post[0], 0, post[2]], [post[0], 2.1, post[2]], 0.04); g.box([0.5, 0.05, 0.5], [post[0], 0.025, post[2]]); g.both((s) => g.rod([post[0], post[1] + s * 0.03, post[2]], (b) => b.left.grip.clone().addScaledVector(b.left.thumb, s * 0.045), 0.009, g.band)); g.follow(new THREE.Group().add(g.tube(0.012, 0.11, g.band)), g.inHand(1)); } };
  },

  // Floor and bench strength
  /** Face down with the forehead on one arm: the other lifts off the floor in a Y. */
  floorY() {
    const armR = hand([-0.08, 0.05, 0.66], [-1, 0, 0.05], DOWN, [1, 0, 0.35], 0.05);
    const at = (y: number): Pose => ({ ...PRONE, arm: { up: [0.55, y, 0.85], fore: [0.42, y + 0.02, 0.9], thumb: UP, curl: 0.3 }, armR });
    return { view: 58, frames: [at(-0.1), at(0.3)], build: (g) => mat(g, -1.0, 1.1) };
  },
  /** Face down with a dumbbell between the feet. */
  floorCurl() {
    const arm = hand([-0.04, 0.05, 0.66], [-1, 0, 0.05], DOWN, [1, 0, 0.35], 0.05);
    const at = (a: number): Pose => ({ ...PRONE, arm, armR: hand([-0.02, 0.07, 0.62], [-1, 0, 0.05], DOWN, [1, 0, 0.35], 0.05), leg: { thigh: [-0.06, 0, -1], shin: sag(a), toe: sag(a + 40, 0.12), knee: DOWN } });
    return { view: 126, frames: [at(176), at(98)], build(g) { mat(g, -1.1, 1.0); g.follow(g.dumbbell(1.1), (b) => { const d = b.left.ankle.clone().sub(b.left.knee).normalize(); return new THREE.Matrix4().compose(b.left.ankle.clone().lerp(b.right.ankle, 0.5).addScaledVector(d, 0.075), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d), new THREE.Vector3(1, 1, 1)); }); } };
  },
  situp() {
    const { base, bench } = lying(-18);
    const at = (lean: number, chest: number, look: number): Pose => ({ ...base, lean, chest, look, arm: { grip: [-0.13, 0.03, 0.15], onChest: true, fingers: [-0.8, 0.55, -0.1], palm: [0, 0, -1], curl: 0.08, pole: [0.6, -1, 0.5] } });
    return { view: 64, frames: [at(-108, -104, -92), at(-14, 14, 14)], build: bench };
  },
  /** On the back: one dumbbell down across the body to the other shoulder. */
  crossExt() {
    const { base, bench } = lying(0), body = pose(base, HANG);
    const armR = hand(plus(spot(body, 0.05, 0.14, 0.13), [0, 0.01, 0]), [-1, 0, -0.2], DOWN, [1, 0.2, 0.3], 0.1);
    const at = (fore: V3, thumb: V3): Pose => ({ ...base, arm: { up: [0.02, 1, 0.04], fore, thumb }, armR });
    return { lowerFirst: true, view: 38, frames: [at([-0.05, 1, 0.02], [0, 0, 1]), at([-1, -0.42, -0.12], [0, -0.1, 1])], build(g) { bench(g); g.dumbbells("left"); } };
  },
};
