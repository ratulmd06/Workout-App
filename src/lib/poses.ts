import type { Gym } from "./gym";
import type { Arm, Leg, Pose, V3 } from "./mannequin";

/** What the movements in patterns.ts and mobility.ts are made of. Everything is in meters, for the left side; the person faces +z. */
export interface Scene {
  frames: Pose[];
  /** Seconds from each frame to the next (the last one leads back to the first). */
  seconds?: number[];
  /** The first part lowers the weight, so it is the slow one. */
  lowerFirst?: boolean;
  /** Degrees the person is turned: 0 faces you, 90 faces right, -90 left, 180 away. */
  view: number;
  build?: (g: Gym) => void;
  /** Rolls the whole person onto one side. */
  roll?: { degrees: number; at: V3 };
}
export type Options = { has: (word: string) => boolean; number: (otherwise: number) => number };
export type Pattern = (o: Options) => Scene;

export const rad = Math.PI / 180;
/** A direction seen from the side: 0 is forward, 90 up, 180 back, -90 down. `out` spreads it to the side. */
export const sag = (deg: number, out = 0): V3 => [out, Math.sin(deg * rad), Math.cos(deg * rad)];
export const DOWN: V3 = [0, -1, 0], UP: V3 = [0, 1, 0], AHEAD: V3 = [0, 0, 1], BACK: V3 = [0, 0, -1], IN: V3 = [-1, 0, 0], OUT: V3 = [1, 0, 0];
/** A place on or near the back or chest: `y` along the spine from the hips, `z` to the front. */
export function spot(p: Pose, x: number, y: number, z: number): V3 {
  const [a, b] = [p.lean, p.chest ?? p.lean];
  const pitch = (h: number) => (a + (b - a) * Math.min(1, Math.max(0, h / 0.5))) * rad;
  let [, py, pz] = p.hips;
  const n = 12;
  for (let i = 0; i < n; i++) { const at = pitch(((i + 0.5) / n) * y); py += (Math.cos(at) * y) / n; pz += (Math.sin(at) * y) / n; }
  const at = pitch(y);
  return [p.hips[0] + x, py - Math.sin(at) * z, pz + Math.cos(at) * z];
}
export const shoulder = (p: Pose) => spot(p, 0.18, 0.46, -0.006);
export const plus = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
/** A hand at arm's length from the shoulder, in some direction, at some distance to the side. */
export function reach(p: Pose, dir: V3, x: number, far = 0.62): V3 {
  const s = shoulder(p), dx = x - s[0], l = Math.hypot(dir[1], dir[2]) || 1, flat = Math.sqrt(Math.max(0, far * far - dx * dx));
  return [x, s[1] + (dir[1] / l) * flat, s[2] + (dir[2] / l) * flat];
}
/** Ankle and angle of a foot whose ball rests on a point. `sole` is where the toes point, seen from the side. */
export const onBall = (ball: V3, sole: number, out = 0): Leg => { const n = sole - 90, x = Math.sin(out * rad); return { at: [ball[0] - x * 0.12, ball[1] - Math.sin(sole * rad) * 0.12 - Math.sin(n * rad) * 0.086, ball[2] - Math.cos(sole * rad) * 0.12 - Math.cos(n * rad) * 0.086], toe: sag(sole, x) }; };

export type Base = Omit<Pose, "arm">;
export const REST: Arm = { up: [0.14, -1, 0], fore: [0.05, -1, 0.12], roll: 90, curl: 0.35 };
export const STAND: Base = { hips: [0, 0.99, -0.015], lean: 2, chest: 1, leg: { at: [0.115, 0.093, -0.01], out: 9 } };
/** One foot ahead of the other. */
export const STAGGER: Base = { ...STAND, hips: [0, 0.965, 0], leg: { at: [0.11, 0.093, 0.2], out: 5 }, legR: { at: [0.11, 0.115, -0.24], out: 10, pitch: 14 } };
export const SEAT = 0.45;
export const SIT: Base = { hips: [0, SEAT + 0.12, 0], lean: 0, chest: 0, leg: { at: [0.16, 0.093, 0.43], out: 12 } };
export const hinge = (slope: number, back = 0.2): Base => ({ hips: [0, 0.99 - back * 0.26, -back], lean: 90 - slope, chest: 92 - slope, look: 62 - slope / 2, leg: { at: [0.13, 0.093, 0], out: 9 } });
export const pose = (base: Base, arm: Arm, more: Partial<Pose> = {}): Pose => ({ ...base, arm, ...more });
export const mirrorAll = (p: Pose): Pose => ({ ...p, turn: -(p.turn ?? 0), tip: -(p.tip ?? 0), arm: p.armR ?? p.arm, armR: p.arm, leg: p.legR ?? p.leg, legR: p.leg });

/** Lying face up on a bench tilted by some degrees, head toward the back. */
export function lying(tilt: number) {
  const high = tilt > 20 ? 0.5 : tilt < 0 ? 0.56 : 0.45;
  const base: Base = { hips: [0, high + 0.12, 0], lean: tilt - 90, look: tilt - 86, leg: tilt < 0 ? { at: [0.13, high - 0.22, 0.62], toe: sag(45, 0.1), knee: UP } : { at: [0.27, 0.093, tilt > 20 ? 0.42 : 0.4], out: 22 } };
  const under = (y: number): [number, number] => { const [, a, b] = spot({ ...base, arm: REST }, 0, y, -0.155); return [a, b]; };
  return {
    base,
    bench(g: Gym) {
      if (tilt < 0) {
        g.bench(under(-0.12), under(0.82));
        g.pad(under(-0.12), [high - 0.02, 0.36], 0.28);
        g.rod([0, 0.03, 0.62], [0, high - 0.1, 0.62], 0.028); g.rod([0, high - 0.02, 0.36], [0, high - 0.1, 0.62], 0.024);
        g.roller([0, high - 0.14, 0.68], 0.5); g.roller([0, high - 0.02, 0.38], 0.5, 0.05);
      } else if (tilt > 8) g.bench(under(0.02), under(0.84), [[high - 0.05, -0.1], [high - 0.02, 0.22]]);
      else g.bench(under(-0.14), under(0.84));
    },
    rack(g: Gym, at: V3, drop = 0) { g.rack(at[2] - 0.17, at[1] - drop, { tall: Math.max(1.3, at[1] + 0.15) }); },
  };
}
/** Chest down on a bench tilted by some degrees, balls of the feet on the floor. */
export function prone(tilt: number) {
  const hips: V3 = [0, 0.66 + tilt * 0.0035, -0.3];
  const drop = hips[1] - 0.2, away = Math.sqrt(0.865 ** 2 - drop ** 2);
  const base: Base = { hips, lean: 90 - tilt, look: 72 - tilt, leg: { at: [0.15, 0.17, hips[2] - away], pitch: 50, out: 4, knee: [0, -1, 0.4] } };
  const under = (y: number): [number, number] => { const [, a, b] = spot({ ...base, arm: REST }, 0, y, 0.163); return [a, b]; };
  return { base, bench(g: Gym) { g.bench(under(-0.02), under(0.5), undefined, 0.24); } };
}
/** An open hand on something, or in the air: where the wrist is, where the fingers point and the palm faces. */
export const hand = (grip: V3, fingers: V3, palm: V3, pole: V3 = [0.6, -1, -0.3], curl = 0.15): Arm => ({ grip, fingers, palm, pole, curl });
/** A foot by its ankle, where the toes point and where the knee goes. */
export const foot = (at: V3, toe: V3 = AHEAD, knee: V3 = AHEAD): Leg => ({ at, toe, knee });
