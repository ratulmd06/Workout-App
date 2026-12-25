import * as THREE from "three";

/**
 * A person built from simple shapes, in meters. The figure faces +z, up is +y
 * and its left side is +x. A pose describes the left side; the right side
 * mirrors it unless it has its own. Hands and feet that touch something are
 * placed first and the elbows and knees follow, so the contact is exact.
 */
export type V3 = [number, number, number];
export interface Arm {
  /** Either where the middle of the closed hand is (measured from the chest when `onChest`)... */
  grip?: V3; onChest?: boolean; /** and where the elbow points... */ pole?: V3;
  /** ...or the directions of the upper arm and the forearm. */
  up?: V3; fore?: V3;
  /** Where the thumb side points, or how far the forearm is turned: 0 palms up, 90 palms in, 180 palms down. */
  thumb?: V3; roll?: number;
  /** For hands that don't close around a handle: where the fingers point and the palm faces. `grip` is then the wrist. */
  fingers?: V3; palm?: V3;
  /** 0 is an open hand, 1 a closed grip. Degrees the wrist bends toward the palm. */
  curl?: number; bend?: number;
}
export interface Leg {
  /** Either where the ankle is and where the knee points... */
  at?: V3; knee?: V3;
  /** ...or the directions of the thigh and the shin. */
  thigh?: V3; shin?: V3;
  /** Degrees the toes turn out and the heel is raised, or where the toes point when the foot is not on the floor. */
  out?: number; pitch?: number; toe?: V3;
}
export interface Pose {
  hips: V3;
  /** Degrees of forward lean of the hips, the chest and the head. -90 is lying on the back, 90 is face down. */
  lean: number; chest?: number; look?: number;
  /** Degrees the chest turns to the left, the body tips to the right, and meters the shoulders are raised. */
  turn?: number; tip?: number; shrug?: number;
  arm: Arm; armR?: Arm; leg: Leg; legR?: Leg;
}
/** Where things are once the body is in a pose, for the equipment to follow. */
export interface Side { grip: THREE.Vector3; /** Toward the thumb side, the fingers and out of the palm. */ thumb: THREE.Vector3; fingers: THREE.Vector3; palm: THREE.Vector3; wrist: THREE.Vector3; elbow: THREE.Vector3; shoulder: THREE.Vector3; hip: THREE.Vector3; knee: THREE.Vector3; ankle: THREE.Vector3; toe: THREE.Vector3; sole: THREE.Vector3 }
export interface Body { left: Side; right: Side; /** The frame of the spine at a height above the hips: x left, y toward the head, z to the front. */ spine: (height: number) => THREE.Matrix4; head: THREE.Vector3 }

const LENGTH = { thigh: 0.45, shin: 0.43, upper: 0.3, lower: 0.27, spine: 0.5 };
const SKIN = new THREE.Color("#c99b78"), SHIRT = new THREE.Color("#3a4557"), SHORTS = new THREE.Color("#1f2630"), SHOE = new THREE.Color("#e9e5df"), HAIR = new THREE.Color("#2c1e16"), HOT = new THREE.Color("#ff9d1f");
const v = (a: V3) => new THREE.Vector3(...a);
const lerp = THREE.MathUtils.lerp;
const smooth = THREE.MathUtils.smoothstep;

type Ring = [y: number, x: number, z: number, shift?: number];
type Paint = (y: number, angle: number) => THREE.Color;
const AROUND = 36;

/** A closed, rounded body around the y axis through a list of rings. */
function loft(rings: Ring[], paint: Paint, steps = 40): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(rings.map(([y, x, z]) => new THREE.Vector3(x, y, z)), false, "centripetal");
  const shifts = new THREE.CatmullRomCurve3(rings.map(([y, , , s = 0]) => new THREE.Vector3(s, y, 0)), false, "centripetal");
  const position: number[] = [], color: number[] = [], index: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const p = curve.getPoint(i / steps), s = shifts.getPoint(i / steps).x;
    for (let j = 0; j <= AROUND; j++) {
      const a = (j / AROUND) * Math.PI * 2;
      position.push(Math.sin(a) * Math.max(p.x, 0), p.y, Math.cos(a) * Math.max(p.z, 0) + s);
      const c = paint(p.y, a > Math.PI ? a - 2 * Math.PI : a);
      color.push(c.r, c.g, c.b);
      if (i < steps && j < AROUND) { const n = i * (AROUND + 1) + j; index.push(n, n + 1, n + AROUND + 1, n + 1, n + AROUND + 2, n + AROUND + 1); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(color, 3));
  g.setIndex(index);
  shade(g);
  return g;
}
/** Smooth shading, also across the seam where the first and last column meet. */
function shade(g: THREE.BufferGeometry) {
  g.computeVertexNormals();
  const n = g.getAttribute("normal") as THREE.BufferAttribute;
  for (let i = 0; i < n.count; i += AROUND + 1) {
    const j = i + AROUND;
    const sum = new THREE.Vector3(n.getX(i) + n.getX(j), n.getY(i) + n.getY(j), n.getZ(i) + n.getZ(j)).normalize();
    n.setXYZ(i, sum.x, sum.y, sum.z); n.setXYZ(j, sum.x, sum.y, sum.z);
  }
}

const painted = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, side: THREE.DoubleSide });
export const plain = (color: THREE.ColorRepresentation, roughness = 0.7, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const hot = (base: THREE.Color, amount: number) => base.clone().lerp(HOT, THREE.MathUtils.clamp(amount, 0, 1));

/** Points an object from one place to another, with its front (z) toward `front`. */
function aim(o: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3, front: THREE.Vector3) {
  const y = to.clone().sub(from).normalize();
  const z = front.clone().addScaledVector(y, -front.dot(y)).normalize();
  o.position.copy(from);
  o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z));
}
/** The middle joint of a two-part limb, bent toward `pole`. */
function joint(root: THREE.Vector3, end: THREE.Vector3, a: number, b: number, pole: THREE.Vector3): THREE.Vector3 {
  const line = end.clone().sub(root);
  const d = Math.min(line.length(), a + b - 1e-4);
  line.normalize();
  const along = (a * a - b * b + d * d) / (2 * d);
  const side = pole.clone().addScaledVector(line, -pole.dot(line)).normalize();
  return root.clone().addScaledVector(line, along).addScaledVector(side, Math.sqrt(Math.max(0, a * a - along * along)));
}

/** A hand with fingers that close around what it holds. Fingers point to +y and the palm faces +z. */
function buildHand(side: number) {
  const group = new THREE.Group();
  const skin = plain(SKIN, 0.7);
  const palm = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), skin);
  palm.scale.set(0.04, 0.05, 0.017); palm.position.y = 0.045;
  group.add(palm);
  const joints: THREE.Group[] = [];
  const finger = (x: number, y: number, r: number, lengths: number[], turn = 0) => {
    let parent: THREE.Object3D = group;
    lengths.forEach((l, i) => {
      const g = new THREE.Group();
      g.position.set(i ? 0 : x, i ? lengths[i - 1] : y, 0);
      if (!i) g.rotation.z = turn;
      const m = new THREE.Mesh(new THREE.CapsuleGeometry(r * (1 - i * 0.08), l, 4, 10), skin);
      m.position.y = l / 2;
      g.add(m); parent.add(g); parent = g; joints.push(g);
    });
  };
  [-0.029, -0.01, 0.01, 0.029].forEach((x, i) => finger(x, 0.082, 0.0094, [[0.034, 0.024, 0.016], [0.04, 0.028, 0.018], [0.038, 0.026, 0.018], [0.03, 0.02, 0.014]][side > 0 ? i : 3 - i]));
  const fingers = joints.splice(0);
  finger(-side * 0.032, 0.028, 0.0112, [0.036, 0.028], side * 0.55);
  return { group, fingers, thumb: joints };
}

const THIGH: Ring[] = [[-0.03, 0, 0], [-0.02, 0.06, 0.066], [0.03, 0.088, 0.096], [0.13, 0.089, 0.098, 0.006], [0.25, 0.076, 0.085, 0.009], [0.36, 0.06, 0.066, 0.006], [0.43, 0.054, 0.06, 0.004], [0.48, 0.045, 0.05, 0.004], [0.505, 0, 0]];
const SHIN: Ring[] = [[-0.04, 0, 0], [-0.025, 0.04, 0.044], [0.03, 0.052, 0.055, -0.004], [0.11, 0.058, 0.064, -0.017], [0.18, 0.054, 0.058, -0.016], [0.28, 0.041, 0.044, -0.008], [0.37, 0.035, 0.039, -0.002], [0.43, 0.036, 0.041], [0.47, 0, 0]];
const UPPER: Ring[] = [[-0.055, 0, 0], [-0.045, 0.04, 0.045], [0, 0.062, 0.066], [0.06, 0.057, 0.062], [0.14, 0.047, 0.057, 0.004], [0.2, 0.044, 0.052, 0.004], [0.27, 0.037, 0.04], [0.31, 0.034, 0.036], [0.335, 0, 0]];
const LOWER: Ring[] = [[-0.035, 0, 0], [-0.02, 0.034, 0.034], [0.04, 0.046, 0.042], [0.09, 0.045, 0.04], [0.17, 0.034, 0.03], [0.24, 0.026, 0.021], [0.275, 0.025, 0.019], [0.29, 0, 0]];
const TRUNK: Ring[] = [[-0.12, 0, 0], [-0.11, 0.07, 0.06, -0.005], [-0.06, 0.15, 0.115, -0.018], [0, 0.168, 0.122, -0.016], [0.08, 0.156, 0.104, -0.002], [0.17, 0.15, 0.097, 0.004], [0.28, 0.176, 0.111, 0.006], [0.37, 0.2, 0.124, 0.008], [0.43, 0.212, 0.113, 0], [0.475, 0.198, 0.092, -0.008], [0.51, 0.142, 0.077, -0.014], [0.54, 0.088, 0.07, -0.014], [0.565, 0.064, 0.062, -0.01], [0.6, 0, 0, -0.01]];

const front = (a: number) => smooth(Math.cos(a), 0.05, 0.6);

export function buildMannequin(muscle: string) {
  const root = new THREE.Group();
  const add = (g: THREE.BufferGeometry) => { const m = new THREE.Mesh(g, painted()); root.add(m); return m; };
  const is = (...names: string[]) => names.includes(muscle);
  const thighPaint: Paint = (y, a) => {
    const base = y < 0.27 ? SHORTS : SKIN;
    const span = smooth(y, 0.05, 0.12) * (1 - smooth(y, 0.37, 0.43));
    return hot(base, is("Quads") ? front(a) * span : is("Hamstrings") ? front(a + Math.PI) * span : is("Adductors") ? front(Math.abs(a) - Math.PI / 2) * span * 0.8 : 0);
  };
  const legs = [1, -1].map((s) => {
    const shoe = new THREE.Group();
    const sole = new THREE.Mesh(loft([[-0.085, 0, 0], [-0.08, 0.03, 0.02], [-0.05, 0.038, 0.034], [0.03, 0.038, 0.036], [0.1, 0.047, 0.028, 0.006], [0.16, 0.044, 0.022, 0.011], [0.2, 0.025, 0.014, 0.017], [0.206, 0, 0, 0.018]], () => SHOE), painted());
    sole.rotation.x = Math.PI / 2; sole.position.y = -0.052; shoe.add(sole);
    const base = new THREE.Mesh(loft([[-0.09, 0, 0], [-0.085, 0.032, 0.01], [-0.04, 0.04, 0.011], [0.1, 0.05, 0.011], [0.17, 0.045, 0.01], [0.21, 0.02, 0.008], [0.215, 0, 0]], () => new THREE.Color("#b9b3aa")), painted());
    base.rotation.x = Math.PI / 2; base.position.y = -0.082; shoe.add(base);
    root.add(shoe);
    return { s, thigh: add(loft(THIGH, thighPaint)), shin: add(loft(SHIN, (y, a) => hot(y > 0.345 ? SHOE : SKIN, is("Calves") ? front(a + Math.PI) : is("Anterior Tibialis") ? front(a) : 0))), shoe };
  });
  const arms = [1, -1].map((s) => {
    const hand = buildHand(s);
    root.add(hand.group);
    return { s, hand,
      upper: add(loft(UPPER, (y, a) => hot(y < 0.13 ? SHIRT : SKIN, is("Shoulders", "Rear Delts") ? 1 - smooth(y, 0.05, 0.1) : is("Biceps") ? front(a) * smooth(y, 0.05, 0.1) : is("Triceps") ? front(a + Math.PI) * smooth(y, 0.05, 0.1) : 0))),
      lower: add(loft(LOWER, () => hot(SKIN, is("Forearms") ? 1 : 0))) };
  });
  const trunkPaint: Paint = (y, a) => {
    const base = y < 0.03 ? SHORTS : y > 0.537 ? SKIN : SHIRT;
    const back = front(a + Math.PI);
    return hot(base, is("Chest") ? front(a) * smooth(y, 0.3, 0.34) * (1 - smooth(y, 0.46, 0.5)) : is("Back") ? back * smooth(y, 0.14, 0.2) * (1 - smooth(y, 0.47, 0.51)) : is("Traps") ? back * smooth(y, 0.34, 0.42) : is("Lower Back") ? back * smooth(y, 0.05, 0.09) * (1 - smooth(y, 0.2, 0.26)) : is("Core") ? front(a) * smooth(y, 0.04, 0.08) * (1 - smooth(y, 0.28, 0.32)) : is("Glutes", "Abductors", "Hips") ? back * (1 - smooth(y, 0.02, 0.07)) : 0);
  };
  const trunk = add(loft(TRUNK, trunkPaint, 60));
  const rest = Float32Array.from(trunk.geometry.getAttribute("position").array);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.062, 0.13, 24), plain(SKIN)); root.add(neck);
  const head = new THREE.Group();
  const skull = new THREE.Mesh(loft([[-0.125, 0, 0], [-0.118, 0.03, 0.03, 0.038], [-0.085, 0.056, 0.066, 0.02], [-0.03, 0.07, 0.088, 0.006], [0.03, 0.075, 0.096], [0.08, 0.066, 0.084, -0.003], [0.112, 0.036, 0.046, -0.006], [0.12, 0, 0, -0.006]], () => SKIN), painted());
  const hair = new THREE.Mesh(loft([[-0.05, 0.05, 0.05, -0.036], [-0.02, 0.066, 0.072, -0.024], [0.03, 0.078, 0.092, -0.012], [0.05, 0.079, 0.1, -0.003], [0.085, 0.071, 0.091, -0.003], [0.119, 0.038, 0.05, -0.006], [0.128, 0, 0, -0.006]], () => HAIR), painted());
  const nose = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), plain(SKIN)); nose.scale.set(0.012, 0.02, 0.016); nose.position.set(0, -0.022, 0.095);
  head.add(skull, hair, nose);
  for (const s of [1, -1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), plain(SKIN)); ear.scale.set(0.01, 0.024, 0.015); ear.position.set(s * 0.075, -0.015, -0.005);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0075, 10, 8), plain("#1b1410", 0.3)); eye.position.set(s * 0.029, 0.004, 0.088);
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.004, 0.022, 4, 8), plain(HAIR)); brow.rotation.z = Math.PI / 2 + s * 0.06; brow.position.set(s * 0.03, 0.024, 0.09);
    head.add(ear, eye, brow);
  }
  root.add(head);
  root.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });

  /** Puts the body in a pose and tells the equipment where the hands, feet and back are. */
  function set(p: Pose): Body {
    const chest = p.chest ?? p.lean;
    const about = new THREE.Matrix4().makeTranslation(...p.hips).multiply(new THREE.Matrix4().makeRotationZ(rad(p.tip ?? 0)));
    // The spine bends evenly from the hips to the chest.
    const spine = (y: number): THREE.Matrix4 => {
      const part = THREE.MathUtils.clamp(y / LENGTH.spine, 0, 1), n = 8;
      const at = new THREE.Vector3();
      for (let i = 0; i < n; i++) at.addScaledVector(sagittal(lerp(p.lean, chest, ((i + 0.5) / n) * part)), (part * LENGTH.spine) / n);
      const pitch = lerp(p.lean, chest, part);
      at.addScaledVector(sagittal(pitch), y - part * LENGTH.spine);
      return about.clone().multiply(new THREE.Matrix4().makeTranslation(at)).multiply(new THREE.Matrix4().makeRotationX(rad(pitch))).multiply(new THREE.Matrix4().makeRotationY(rad((p.turn ?? 0) * part)));
    };
    const place = trunk.geometry.getAttribute("position") as THREE.BufferAttribute;
    const q = new THREE.Vector3();
    for (let i = 0; i < place.count; i += AROUND + 1) {
      const m = spine(rest[i * 3 + 1]);
      const raise = (p.shrug ?? 0) * smooth(rest[i * 3 + 1], 0.36, 0.46) * (1 - smooth(rest[i * 3 + 1], 0.5, 0.56));
      for (let j = i; j <= i + AROUND; j++) { q.set(rest[j * 3], raise * smooth(Math.abs(rest[j * 3]), 0.02, 0.12), rest[j * 3 + 2]).applyMatrix4(m); place.setXYZ(j, q.x, q.y, q.z); }
    }
    place.needsUpdate = true;
    shade(trunk.geometry);
    const frame = spine(0.36), shoulders = spine(0.46);
    const base = new THREE.Vector3().setFromMatrixPosition(spine(0.53));
    const look = p.look ?? chest;
    const top = base.clone().addScaledVector(sagittal((chest + look) / 2).applyAxisAngle(Z, rad(p.tip ?? 0)), 0.165);
    const forward = new THREE.Vector3(0, 0, 1).transformDirection(shoulders);
    aim(neck, base, top, forward); neck.position.lerp(top, 0.5);
    head.rotation.set(rad(look), 0, rad(p.tip ?? 0), "ZXY");
    head.rotateY(rad((p.turn ?? 0) * 0.5));
    head.position.copy(top).add(new THREE.Vector3(0, 0.02, 0.012).applyQuaternion(head.quaternion));

    const sides = [1, -1].map((s, i) => {
      const { thigh, shin, shoe } = legs[i], { upper, lower, hand } = arms[i];
      const mirror = (a: V3) => v([a[0] * s, a[1], a[2]]);
      // The leg.
      const leg = (s < 0 && p.legR) || p.leg;
      const hip = new THREE.Vector3(s * 0.092, -0.03, 0).applyMatrix4(spine(0));
      const out = rad(leg.out ?? 0) * s, pitch = rad(leg.pitch ?? 0);
      const toe = leg.toe ? mirror(leg.toe).normalize() : new THREE.Vector3(Math.sin(out) * Math.cos(pitch), -Math.sin(pitch), Math.cos(out) * Math.cos(pitch));
      const pole = leg.knee ? mirror(leg.knee) : leg.toe ? toe.clone() : new THREE.Vector3(Math.sin(out), 0, Math.cos(out));
      let knee: THREE.Vector3, ankle: THREE.Vector3;
      if (leg.at) { ankle = mirror(leg.at); knee = joint(hip, ankle, LENGTH.thigh, LENGTH.shin, pole); }
      else { knee = hip.clone().addScaledVector(mirror(leg.thigh!).normalize(), LENGTH.thigh); ankle = knee.clone().addScaledVector(mirror(leg.shin!).normalize(), LENGTH.shin); }
      const bow = knee.clone().sub(hip.clone().lerp(ankle, 0.5)).addScaledVector(pole.normalize(), 0.12);
      aim(thigh, hip, knee, bow);
      aim(shin, knee, ankle, bow);
      const rise = leg.toe ? knee.clone().sub(ankle) : new THREE.Vector3(0, 1, 0);
      rise.addScaledVector(toe, -rise.dot(toe)).normalize();
      shoe.position.copy(ankle);
      shoe.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(rise.clone().cross(toe), rise, toe));
      // The arm. The shoulder rises with the elbow, as a real one does.
      const arm = (s < 0 && p.armR) || p.arm;
      const socket = (lift: number) => new THREE.Vector3(s * (0.192 - lift * 0.35), -0.022 + lift + (p.shrug ?? 0), -0.006).applyMatrix4(shoulders);
      const up = new THREE.Vector3(0, 1, 0).transformDirection(shoulders);
      const raised = (dir: THREE.Vector3) => 0.05 * smooth(dir.normalize().dot(up), -0.1, 1);
      const curl = arm.curl ?? 0.93;
      let shoulder: THREE.Vector3, elbow: THREE.Vector3, wrist: THREE.Vector3, turn: Turn;
      if (arm.grip) {
        const goal = mirror(arm.grip); if (arm.onChest) goal.applyMatrix4(frame);
        const bend = mirror(arm.pole ?? [0.5, -1, -0.4]);
        shoulder = socket(raised(goal.clone().sub(socket(0))));
        wrist = goal.clone(); elbow = shoulder; turn = turned(goal.clone().sub(shoulder), arm, s);
        for (let n = 0; n < 5; n++) {
          if (!arm.palm) wrist = goal.clone().addScaledVector(turn.fingers, -GRIP.y).addScaledVector(turn.palm, -GRIP.z);
          elbow = joint(shoulder, wrist, LENGTH.upper, LENGTH.lower, bend);
          const reach = wrist.clone().sub(elbow);
          if (reach.length() > LENGTH.lower + 1e-3) wrist = elbow.clone().addScaledVector(reach.normalize(), LENGTH.lower);
          turn = turned(wrist.clone().sub(elbow), arm, s);
        }
      } else {
        const dir = mirror(arm.up!).normalize();
        shoulder = socket(raised(dir.clone()));
        elbow = shoulder.clone().addScaledVector(dir, LENGTH.upper);
        wrist = elbow.clone().addScaledVector(mirror(arm.fore!).normalize(), LENGTH.lower);
        turn = turned(wrist.clone().sub(elbow), arm, s);
      }
      const { fingers, palm } = turn;
      const fold = wrist.clone().sub(elbow).normalize().addScaledVector(elbow.clone().sub(shoulder).normalize(), -1);
      aim(upper, shoulder, elbow, fold.addScaledVector(new THREE.Vector3(s * 0.2, 0, 1).transformDirection(shoulders), 0.15));
      aim(lower, elbow, wrist, palm);
      aim(hand.group, wrist, wrist.clone().add(fingers), palm);
      hand.fingers.forEach((f) => { f.rotation.x = curl * 1.45; });
      hand.thumb.forEach((f, n) => { f.rotation.x = curl * (n ? 0.7 : 0.9); });
      return { grip: wrist.clone().addScaledVector(fingers, GRIP.y).addScaledVector(palm, GRIP.z), thumb: palm.clone().cross(fingers).multiplyScalar(s), fingers, palm, wrist, elbow, shoulder, hip, knee, ankle, toe, sole: rise.negate() } satisfies Side;
    });
    return { left: sides[0], right: sides[1], spine, head: head.position.clone() };
  }
  return { root, set };
}

const Z = new THREE.Vector3(0, 0, 1);
const rad = THREE.MathUtils.degToRad;
/** Up along a spine that leans forward by some degrees. */
const sagittal = (lean: number) => new THREE.Vector3(0, Math.cos(rad(lean)), Math.sin(rad(lean)));
/** The middle of what a closed hand holds, from the wrist: along the fingers and out of the palm. */
const GRIP = { y: 0.066, z: 0.03 };

interface Turn { fingers: THREE.Vector3; palm: THREE.Vector3 }
/** How the hand sits on a forearm that points along `fore`. */
function turned(fore: THREE.Vector3, arm: Arm, s: number): Turn {
  const mirror = (a: V3) => v([a[0] * s, a[1], a[2]]).normalize();
  if (arm.palm) { const palm = mirror(arm.palm), f = mirror(arm.fingers!); return { palm, fingers: f.addScaledVector(palm, -f.dot(palm)).normalize() }; }
  fore = fore.clone().normalize();
  const x = new THREE.Vector3(1, 0, 0);
  const turn = rad(arm.roll ?? 90);
  const thumb = arm.thumb ? mirror(arm.thumb) : x.clone().multiplyScalar(s * Math.cos(turn)).addScaledVector(fore.clone().cross(x).normalize(), Math.sin(turn));
  const fingers = fore.addScaledVector(thumb, -fore.dot(thumb)).normalize();
  if (arm.bend) fingers.applyAxisAngle(thumb, -s * rad(arm.bend));
  return { fingers, palm: fingers.clone().cross(thumb).multiplyScalar(s) };
}

const DIRECTIONS = new Set(["up", "fore", "thumb", "thigh", "shin", "toe", "fingers", "palm"]);
/** Turns one direction into another at an even speed. */
function swing(a: V3, b: V3, t: number): V3 {
  const from = v(a).normalize(), to = v(b).normalize();
  const angle = from.angleTo(to);
  if (angle < 1e-4) return a;
  return from.multiplyScalar(Math.sin((1 - t) * angle)).addScaledVector(to, Math.sin(t * angle)).multiplyScalar(1 / Math.sin(angle)).toArray();
}
function mix(a: unknown, b: unknown, t: number, key = ""): unknown {
  if (typeof a === "number") return lerp(a, (b as number) ?? a, t);
  if (Array.isArray(a) && b) return DIRECTIONS.has(key) ? swing(a as V3, b as V3, t) : a.map((x, i) => lerp(x, (b as V3)[i], t));
  if (a && b && typeof a === "object") return Object.fromEntries(Object.entries(a).map(([k, x]) => [k, mix(x, (b as Record<string, unknown>)[k], t, k)]));
  return a;
}
/** The pose part of the way between two others. */
export const between = (a: Pose, b: Pose, t: number): Pose => {
  const whole = (p: Pose, o: Pose): Pose => ({ ...p, chest: p.chest ?? p.lean, look: p.look ?? p.chest ?? p.lean, turn: p.turn ?? 0, tip: p.tip ?? 0, shrug: p.shrug ?? 0, armR: p.armR ?? (o.armR && p.arm), legR: p.legR ?? (o.legR && p.leg) });
  return mix(whole(a, b), whole(b, a), t) as Pose;
};
