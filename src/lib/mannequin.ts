import * as THREE from "three";

/**
 * A person built from simple shapes, in meters. The figure faces +z, up is +y
 * and its left side is +x. Feet and hands are placed first and the knees and
 * elbows follow from them, so contact with the floor or the equipment is exact.
 */
export type V3 = [number, number, number];
export interface Hand { /** Wrist position, measured from the middle of the chest. */ at: V3; /** Where the fingers point and the palm faces. */ fingers: V3; palm: V3; /** 0 is an open hand, 1 a closed grip. */ curl: number; elbow: V3 }
export interface Foot { /** Ankle position on the floor. */ at: V3; /** Degrees the toes turn out, and how far the heel is raised. */ out: number; pitch: number }
export interface Pose3 { hips: V3; /** Degrees of forward lean of the hips, the chest and the head. */ lean: number; chest: number; look: number; hand: Hand; foot: Foot }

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
const plain = (color: THREE.ColorRepresentation, roughness = 0.7, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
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
    return hot(base, is("Quads") ? front(a) * span : is("Hamstrings") ? front(a + Math.PI) * span : 0);
  };
  const legs = [1, -1].map((s) => {
    const shoe = new THREE.Group();
    const sole = new THREE.Mesh(loft([[-0.085, 0, 0], [-0.08, 0.03, 0.02], [-0.05, 0.038, 0.034], [0.03, 0.038, 0.036], [0.1, 0.047, 0.028, 0.006], [0.16, 0.044, 0.022, 0.011], [0.2, 0.025, 0.014, 0.017], [0.206, 0, 0, 0.018]], () => SHOE), painted());
    sole.rotation.x = Math.PI / 2; sole.position.y = -0.052; shoe.add(sole);
    const base = new THREE.Mesh(loft([[-0.09, 0, 0], [-0.085, 0.032, 0.01], [-0.04, 0.04, 0.011], [0.1, 0.05, 0.011], [0.17, 0.045, 0.01], [0.21, 0.02, 0.008], [0.215, 0, 0]], () => new THREE.Color("#b9b3aa")), painted());
    base.rotation.x = Math.PI / 2; base.position.y = -0.082; shoe.add(base);
    root.add(shoe);
    return { s, thigh: add(loft(THIGH, thighPaint)), shin: add(loft(SHIN, (y, a) => hot(y > 0.345 ? SHOE : SKIN, is("Calves") ? front(a + Math.PI) : 0))), shoe };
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
    return hot(base, is("Chest") ? front(a) * smooth(y, 0.3, 0.34) * (1 - smooth(y, 0.46, 0.5)) : is("Back") ? back * smooth(y, 0.14, 0.2) * (1 - smooth(y, 0.47, 0.51)) : is("Traps") ? back * smooth(y, 0.34, 0.42) : is("Lower Back") ? back * smooth(y, 0.05, 0.09) * (1 - smooth(y, 0.2, 0.26)) : is("Core") ? front(a) * smooth(y, 0.04, 0.08) * (1 - smooth(y, 0.28, 0.32)) : is("Glutes") ? back * (1 - smooth(y, 0.02, 0.07)) : 0);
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

  /** Puts the body in a pose. Returns the frame of the chest, for things held against it. */
  function set(p: Pose3): THREE.Matrix4 {
    const hips = v(p.hips);
    // The spine bends evenly from the hips to the chest.
    const spine = (y: number): { at: THREE.Vector3; pitch: number } => {
      const top = Math.max(0, Math.min(y, LENGTH.spine));
      const at = hips.clone();
      const n = 8;
      for (let i = 0; i < n; i++) { const a = THREE.MathUtils.degToRad(lerp(p.lean, p.chest, ((i + 0.5) / n) * (top / LENGTH.spine))); at.add(new THREE.Vector3(0, Math.cos(a), Math.sin(a)).multiplyScalar(top / n)); }
      const pitch = THREE.MathUtils.degToRad(lerp(p.lean, p.chest, top / LENGTH.spine));
      at.add(new THREE.Vector3(0, Math.cos(pitch), Math.sin(pitch)).multiplyScalar(y - top));
      return { at, pitch };
    };
    const place = trunk.geometry.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < place.count; i += AROUND + 1) {
      const { at, pitch } = spine(rest[i * 3 + 1]);
      for (let j = i; j <= i + AROUND; j++) { const z = rest[j * 3 + 2]; place.setXYZ(j, rest[j * 3], at.y - Math.sin(pitch) * z, at.z + Math.cos(pitch) * z); }
    }
    place.needsUpdate = true;
    shade(trunk.geometry);
    const chest = spine(0.36);
    const frame = new THREE.Matrix4().makeRotationX(chest.pitch).setPosition(chest.at);
    const shoulders = spine(0.46);
    const base = spine(0.53);
    const look = THREE.MathUtils.degToRad(p.look);
    const top = base.at.clone().add(new THREE.Vector3(0, Math.cos((base.pitch + look) / 2), Math.sin((base.pitch + look) / 2)).multiplyScalar(0.165));
    aim(neck, base.at, top, new THREE.Vector3(0, 0, 1)); neck.position.lerp(top, 0.5);
    head.position.copy(top).add(new THREE.Vector3(0, 0.02, 0.012)); head.rotation.set(look, 0, 0);

    for (const { s, thigh, shin, shoe } of legs) {
      const out = THREE.MathUtils.degToRad(p.foot.out) * s;
      const ankle = v([p.foot.at[0] * s, p.foot.at[1], p.foot.at[2]]);
      const hip = hips.clone().add(new THREE.Vector3(s * 0.092, -0.03, 0));
      const toward = new THREE.Vector3(Math.sin(out), 0, Math.cos(out));
      const knee = joint(hip, ankle, LENGTH.thigh, LENGTH.shin, toward);
      aim(thigh, hip, knee, toward.clone().add(new THREE.Vector3(0, 0.6, 0)));
      aim(shin, knee, ankle, toward.clone().add(new THREE.Vector3(0, 0.2, 0)));
      shoe.position.copy(ankle);
      shoe.rotation.set(THREE.MathUtils.degToRad(p.foot.pitch), out, 0, "YXZ");
    }
    for (const { s, upper, lower, hand } of arms) {
      const mirror = (a: V3) => v([a[0] * s, a[1], a[2]]);
      const shoulder = shoulders.at.clone().add(new THREE.Vector3(s * 0.192, -0.022, -0.006));
      const wrist = mirror(p.hand.at).applyMatrix4(frame);
      const elbow = joint(shoulder, wrist, LENGTH.upper, LENGTH.lower, mirror(p.hand.elbow).transformDirection(frame));
      const fold = wrist.clone().sub(elbow);
      aim(upper, shoulder, elbow, fold.lengthSq() ? fold : new THREE.Vector3(0, 0, 1));
      const fingers = mirror(p.hand.fingers).transformDirection(frame), palm = mirror(p.hand.palm).transformDirection(frame);
      aim(lower, elbow, wrist, palm);
      aim(hand.group, wrist, wrist.clone().add(fingers), palm);
      hand.fingers.forEach((f) => { f.rotation.x = p.hand.curl * 1.45; });
      hand.thumb.forEach((f, i) => { f.rotation.x = p.hand.curl * (i ? 0.7 : 0.9); });
    }
    return frame;
  }
  return { root, set };
}

const mix = <T,>(a: T, b: T, t: number): T => (typeof a === "number" ? lerp(a, b as number, t) : Array.isArray(a) ? a.map((x, i) => mix(x, (b as unknown[])[i], t)) : Object.fromEntries(Object.entries(a as object).map(([k, x]) => [k, mix(x, (b as Record<string, unknown>)[k], t)]))) as T;
export const between = (a: Pose3, b: Pose3, t: number): Pose3 => mix(a, b, t);

/** A dumbbell with round heads, its handle along the y axis. */
export function buildDumbbell(): THREE.Group {
  const g = new THREE.Group();
  const steel = plain("#aab2bc", 0.3, 0.75), rubber = plain("#24282e", 0.55, 0.1);
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.0155, 0.0155, 0.16, 20), steel));
  for (const s of [1, -1]) {
    const outline = [[0, -0.036], [0.05, -0.036], [0.064, -0.026], [0.064, 0.026], [0.05, 0.036], [0, 0.036]].map(([x, y]) => new THREE.Vector2(x, y));
    const head = new THREE.Mesh(new THREE.LatheGeometry(outline, 40), rubber); head.position.y = s * 0.1; g.add(head);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.004, 32), steel); cap.position.y = s * 0.1375; g.add(cap);
  }
  g.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
  return g;
}
/** A slanted board to stand on, high at the heels. */
export function buildWedge(width: number, depth: number, height: number): THREE.Mesh {
  const shape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(depth, 0), new THREE.Vector2(0, height)]);
  const g = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2 });
  g.rotateY(-Math.PI / 2); g.translate(width / 2, 0, 0);
  const m = new THREE.Mesh(g, plain("#59616c", 0.85)); m.castShadow = m.receiveShadow = true;
  return m;
}
