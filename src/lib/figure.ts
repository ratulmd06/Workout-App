/** A small stick-and-pad figure. Poses are plain numbers, so any two can be blended into a movement. */
export type Pt = [number, number];
/** Angles are in degrees: 0 points ahead (right), 90 up, -90 down, 180 behind. */
export type Pair = [number, number];

interface Pose {
  hip: Pt; torso: number;
  /** An arm is either two angles (upper, lower) or a hand position. The second one is the far side; without it both match. */
  arm?: Pair; hand?: Pt; arm2?: Pair; hand2?: Pt;
  leg?: Pair; foot?: Pt; leg2?: Pair; foot2?: Pt;
  toe?: Pt; toe2?: Pt;
  /** Which way a bent elbow points when only the hand is given. */
  bend?: number;
  neck?: number; wrist?: number; lift?: number;
  /** Shortens a part that points toward the viewer: torso, upper arm, lower arm, legs. */
  short?: [number, number, number, number];
}
export type Prop =
  | { is: "bar" | "ez" | "db" | "hammer" | "grip" | "kettlebell" | "ball" | "wheel" | "sled"; at?: Spot; r?: number; side?: "near" | "far" }
  | { is: "wideBar"; at?: Spot; half: number; plates?: boolean }
  | { is: "cable" | "band" | "lever"; from: Pt; at?: Spot; side?: "near" | "far" }
  | { is: "pad"; from: Pt; to: Pt } | { is: "post"; from: Pt; to: Pt } | { is: "box"; at: Pt; w: number; h: number }
  | { is: "wedge"; at: Pt } | { is: "platform"; angle: number; at?: Spot } | { is: "pads"; at: Spot; side?: "near" | "far" }
  /** A pad that moves with the body (behind the back or in front of the chest), and a band held between the hands. */
  | { is: "back" | "frontPad" | "stretch" };
export type Spot = "hand" | "middle" | "neck" | "chest" | "hip" | "lap" | "ankle" | "toe" | "knee" | "elbow";
export interface Move { view: "side" | "front" | "above" | "end"; frames: Pose[]; props: Prop[]; /** The first change of pose is the slow, lowering one. */ lowerFirst?: boolean; still?: boolean; quick?: boolean }
export type { Pose };

export const SIZE = { torso: 46, upper: 26, lower: 24, thigh: 36, shin: 36, head: 9, floor: 150 };
const rad = (a: number) => (a * Math.PI) / 180;
export const go = ([x, y]: Pt, angle: number, length: number): Pt => [x + Math.cos(rad(angle)) * length, y - Math.sin(rad(angle)) * length];
export const angleTo = (a: Pt, b: Pt) => (Math.atan2(a[1] - b[1], b[0] - a[0]) * 180) / Math.PI;

/** The two joints of a limb that starts at `root` and reaches for `target`. */
export function reach(root: Pt, target: Pt, l1: number, l2: number, bend: number): [Pt, Pt] {
  const far = Math.hypot(target[0] - root[0], target[1] - root[1]);
  const d = Math.min(l1 + l2 - 0.01, Math.max(Math.abs(l1 - l2) + 0.01, far));
  const base = angleTo(root, target);
  const open = (Math.acos((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)) * 180) / Math.PI;
  return [go(root, base + bend * open, l1), go(root, base, d)];
}

type Blend = number | number[] | undefined;
const mix = (a: Blend, b: Blend, t: number): Blend =>
  a === undefined || b === undefined ? a ?? b : Array.isArray(a) ? a.map((x, i) => x + ((b as number[])[i] - x) * t) : a + ((b as number) - a) * t;
export function blend(a: Pose, b: Pose, t: number): Pose {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]) as Set<keyof Pose>;
  return Object.fromEntries([...keys].map((k) => [k, mix(a[k] as Blend, b[k] as Blend, t)])) as unknown as Pose;
}

const HOLD = 0.3;
/** Seconds for each change of pose, and which one time `s` falls in. Two frames go there and back. */
export function poseAt(move: Move, s: number): Pose {
  const n = move.frames.length;
  const lengths = move.frames.map((_, i) => (move.still ? 1 : move.quick ? 0.55 : n > 2 ? 1 : (i === 0) === Boolean(move.lowerFirst) ? 1.7 : 1));
  let left = s % (lengths.reduce((x, y) => x + y, 0) + n * HOLD);
  for (let i = 0; i < n; i++) {
    if (left < HOLD) return move.frames[i];
    left -= HOLD;
    if (left < lengths[i]) { const t = left / lengths[i]; return blend(move.frames[i], move.frames[(i + 1) % n], t * t * (3 - 2 * t)); }
    left -= lengths[i];
  }
  return move.frames[0];
}

export interface Limb { root: Pt; joint: Pt; end: Pt; tip?: Pt }
export interface Body { hip: Pt; neck: Pt; head: Pt; near: { arm: Limb; leg: Limb }; far: { arm: Limb; leg: Limb } }

export function bodyOf(move: Move, p: Pose): Body {
  const [st, su, sl, sg] = p.short ?? [1, 1, 1, 1];
  const S = { ...SIZE, torso: SIZE.torso * st, upper: SIZE.upper * su, lower: SIZE.lower * sl, thigh: SIZE.thigh * sg, shin: SIZE.shin * sg };
  const { hip } = p;
  const neck = go(hip, p.torso, S.torso);
  const head = move.view === "above" || move.view === "end" ? neck : go(neck, p.neck ?? p.torso, 17);
  const side = move.view === "side";
  const limb = (root: Pt, angles: Pair | undefined, target: Pt | undefined, l1: number, l2: number, bend: number, flip: boolean): Limb => {
    if (target) { const t: Pt = flip ? [2 * hip[0] - target[0], target[1]] : target; const [joint, end] = reach(root, t, l1, l2, flip ? -bend : bend); return { root, joint, end }; }
    const [a, b] = (angles ?? [-90, -90]).map((x) => (flip ? 180 - x : x));
    const joint = go(root, a, l1);
    return { root, joint, end: go(joint, b, l2) };
  };
  const across = (at: Pt, d: number): Pt => (side ? at : go(at, p.torso - 90, d));
  const lift = p.lift ?? 0;
  const shoulder = (d: number): Pt => { const [x, y] = across(neck, d); return [x, y - lift + (side ? 4 : 5)]; };
  const mirrorArm = !side && !p.arm2 && !p.hand2;
  const mirrorLeg = !side && !p.leg2 && !p.foot2;
  const legs = (leg: Pair | undefined, foot: Pt | undefined, toe: Pt | undefined, d: number, flip: boolean) => {
    const l = limb(across(hip, d), leg, foot, S.thigh, S.shin, 1, flip);
    const along = angleTo(l.joint, l.end);
    l.tip = toe ?? (side ? go(l.end, foot ? 0 : along + 80, 13) : [l.end[0] + (flip ? -4 : 4), l.end[1] + 5]);
    return l;
  };
  const wide = move.view === "above" || move.view === "end" ? 18 : 17;
  return {
    hip, neck, head,
    near: { arm: limb(shoulder(wide), p.arm, p.hand, S.upper, S.lower, p.bend ?? -1, false), leg: legs(p.leg, p.foot, p.toe, 8, false) },
    far: {
      arm: limb(shoulder(-wide), p.arm2 ?? (p.hand2 ? undefined : p.arm), p.hand2 ?? (p.arm2 ? undefined : p.hand), S.upper, S.lower, p.bend ?? -1, mirrorArm),
      leg: legs(p.leg2 ?? (p.foot2 ? undefined : p.leg), p.foot2 ?? (p.leg2 ? undefined : p.foot), p.toe2 ?? p.toe, -8, mirrorLeg),
    },
  };
}
