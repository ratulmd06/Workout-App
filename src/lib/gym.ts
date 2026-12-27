import * as THREE from "three";
import { type Body, plain, type Side, type V3 } from "./mannequin";

/** Gym equipment built from simple shapes, in meters. Parts that move follow the body's hands, feet or back. */
type Point = V3 | ((b: Body) => THREE.Vector3);
type Frame = (b: Body) => THREE.Matrix4;
export type Gym = ReturnType<typeof buildGym>;

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
const v = (a: V3) => new THREE.Vector3(...a);
export const middle = (b: Body) => b.left.grip.clone().lerp(b.right.grip, 0.5);
const basis = (x: THREE.Vector3, y: THREE.Vector3, at: THREE.Vector3) => { const z = x.clone().cross(y).normalize(); return new THREE.Matrix4().makeBasis(x, z.clone().cross(x).normalize(), z).setPosition(at); };
/** A frame at a point whose y axis runs along a direction. */
export const along = (dir: THREE.Vector3, at: THREE.Vector3) => new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromUnitVectors(Y, dir.clone().normalize()), new THREE.Vector3(1, 1, 1));

export function buildGym() {
  const root = new THREE.Group();
  const steel = plain("#aab2bc", 0.3, 0.75), frame = plain("#4a515b", 0.5, 0.4), rubber = plain("#24282e", 0.6, 0.1), leather = plain("#31363e", 0.62), wood = plain("#8a6a48", 0.8), band = plain("#c8453a", 0.6), accent = plain("#8b939e", 0.5, 0.3);
  const updates: ((b: Body) => void)[] = [];
  const put = <T extends THREE.Object3D>(o: T, parent: THREE.Object3D = root): T => { o.traverse((m) => { m.castShadow = true; m.receiveShadow = true; }); parent.add(o); return o; };
  const tube = (r: number, length: number, material: THREE.Material, sides = 18) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, length, sides), material);
  const follow = <T extends THREE.Object3D>(o: T, where: Frame): T => { put(o); o.matrixAutoUpdate = false; updates.push((b) => { o.matrix.copy(where(b)); o.matrixWorldNeedsUpdate = true; }); return o; };
  const point = (p: Point, b: Body) => (typeof p === "function" ? p(b) : v(p));

  /** A straight tube between two places, which may move. */
  function rod(from: Point, to: Point, r = 0.03, material: THREE.Material = frame) {
    const m = put(tube(r, 1, material));
    m.matrixAutoUpdate = false;
    const set = (a: THREE.Vector3, b: THREE.Vector3) => { const d = b.clone().sub(a), l = Math.max(d.length(), 1e-4); m.matrix.compose(a.clone().lerp(b, 0.5), new THREE.Quaternion().setFromUnitVectors(Y, d.divideScalar(l)), new THREE.Vector3(1, l, 1)); m.matrixWorldNeedsUpdate = true; };
    if (typeof from === "function" || typeof to === "function") updates.push((b) => set(point(from, b), point(to, b)));
    else set(v(from), v(to));
  }
  function box(size: V3, at: V3, material: THREE.Material = frame, lean = 0) {
    const m = put(new THREE.Mesh(new THREE.BoxGeometry(...size), material));
    m.position.set(...at); m.rotation.x = THREE.MathUtils.degToRad(lean);
    return m;
  }
  /** A cushion with soft edges, `width` across, between two points seen from the side ([y, z]). */
  const cushion = (width: number, length: number, thick: number) => {
    const r = Math.min(thick * 0.45, 0.03);
    const s = new THREE.Shape(); const w = width / 2 - r, l = length / 2 - r, c = 0.03;
    s.moveTo(-w + c, -l); s.lineTo(w - c, -l); s.quadraticCurveTo(w, -l, w, -l + c); s.lineTo(w, l - c); s.quadraticCurveTo(w, l, w - c, l); s.lineTo(-w + c, l); s.quadraticCurveTo(-w, l, -w, l - c); s.lineTo(-w, -l + c); s.quadraticCurveTo(-w, -l, -w + c, -l);
    const g = new THREE.ExtrudeGeometry(s, { depth: thick - 2 * r, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: 4 });
    g.translate(0, 0, -(thick - 2 * r) / 2);
    return new THREE.Mesh(g, leather);
  };
  function pad(from: [number, number], to: [number, number], width = 0.28, thick = 0.07) {
    const m = put(cushion(width, Math.hypot(to[0] - from[0], to[1] - from[1]), thick));
    m.position.set(0, (from[0] + to[0]) / 2, (from[1] + to[1]) / 2);
    m.rotation.x = Math.atan2(to[1] - from[1], to[0] - from[0]);
    return m;
  }
  /** A cushion behind (or in front of) the back, moving with it. */
  const backPad = (from: number, to: number, offset: number, width = 0.34, thick = 0.07) => follow(cushion(width, to - from, thick), (b) => b.spine((from + to) / 2).multiply(new THREE.Matrix4().makeTranslation(0, 0, offset)));
  const roller = (at: Point, length = 0.44, r = 0.055, axis: THREE.Vector3 = X) => {
    const g = new THREE.Group(); g.add(tube(r, length, leather, 24));
    if (typeof at === "function") follow(g, (b) => along(axis, at(b))); else { put(g); g.applyMatrix4(along(axis, v(at))); }
  };
  const both = (f: (s: 1 | -1) => void) => { f(1); f(-1); };
  const side = (b: Body, s: 1 | -1): Side => (s > 0 ? b.left : b.right);

  // Weights
  const plates = (g: THREE.Group, x: number, r: number, count = 1) => {
    for (let i = 0; i < count; i++) {
      const outline = [[0.025, -0.02], [r * 0.9, -0.02], [r, -0.012], [r, 0.012], [r * 0.9, 0.02], [0.025, 0.02]].map(([a, b]) => new THREE.Vector2(a, b));
      const p = new THREE.Mesh(new THREE.LatheGeometry(outline, 48), rubber); p.rotation.z = Math.PI / 2; p.position.x = x + Math.sign(x) * i * 0.044; g.add(p);
      const hub = tube(r * 0.42, 0.043, accent, 32); hub.rotation.z = Math.PI / 2; hub.position.x = p.position.x; g.add(hub);
    }
  };
  /** A bar with plates along x. */
  function bar({ r = 0.225, length = 2.05, plate = 0.74, count = 1 } = {}): THREE.Group {
    const g = new THREE.Group();
    const shaft = tube(0.0145, length, steel); shaft.rotation.z = Math.PI / 2; g.add(shaft);
    both((s) => {
      const sleeve = tube(0.025, (length / 2 - plate) + 0.03, steel); sleeve.rotation.z = Math.PI / 2; sleeve.position.x = s * (plate + length / 2) / 2; g.add(sleeve);
      if (r) plates(g, s * plate, r, count);
    });
    return g;
  }
  function zigzag(weights: boolean, flip: boolean): THREE.Group {
    const g = new THREE.Group();
    const half: [number, number][] = [[0, 0], [0.045, 0], [0.105, -0.028], [0.225, 0.016], [0.275, 0], [weights ? 0.62 : 0.3, 0]];
    const pts = [...half.slice(1).reverse().map(([x, y]) => new THREE.Vector3(-x, flip ? -y : y, 0)), ...half.map(([x, y]) => new THREE.Vector3(x, flip ? -y : y, 0))];
    const path = new THREE.CurvePath<THREE.Vector3>();
    for (let i = 1; i < pts.length; i++) path.add(new THREE.LineCurve3(pts[i - 1], pts[i]));
    g.add(new THREE.Mesh(new THREE.TubeGeometry(path as unknown as THREE.Curve<THREE.Vector3>, 160, 0.014, 12), steel));
    if (weights) both((s) => plates(g, s * 0.42, 0.15));
    return g;
  }
  /** The frame of a bar held in both hands. */
  const held: Frame = (b) => {
    const x = b.left.grip.clone().sub(b.right.grip).normalize();
    const n = b.left.thumb.clone().add(b.right.thumb); n.addScaledVector(x, -n.dot(x));
    if (n.length() < 0.1) n.copy(b.left.fingers).add(b.right.fingers).addScaledVector(x, -b.left.fingers.clone().add(b.right.fingers).dot(x));
    return basis(x, n.normalize(), middle(b));
  };
  /** Places at the edge of the equipment that the picture should not cut off. */
  const edges: Point[] = [];
  const barbell = (o: Parameters<typeof bar>[0] = {}) => { both((s) => edges.push((b) => new THREE.Vector3(s * 0.8, 0, 0).applyMatrix4(held(b)))); return follow(bar(o), held); };
  const ezBar = (flip = false, weights = true) => follow(zigzag(weights, flip), held);
  function dumbbell(scale = 1): THREE.Group {
    const g = new THREE.Group();
    g.add(tube(0.0155, 0.16, steel));
    both((s) => {
      const outline = [[0, -0.036], [0.05, -0.036], [0.064, -0.026], [0.064, 0.026], [0.05, 0.036], [0, 0.036]].map(([a, b]) => new THREE.Vector2(a * scale, b * scale));
      const head = new THREE.Mesh(new THREE.LatheGeometry(outline, 40), rubber); head.position.y = s * (0.064 + 0.036 * scale); g.add(head);
      const cap = tube(0.036 * scale, 0.004, steel, 32); cap.position.y = s * (0.0645 + 0.072 * scale); g.add(cap);
    });
    return g;
  }
  const inHand = (s: 1 | -1): Frame => (b) => along(side(b, s).thumb, side(b, s).grip);
  const dumbbells = (which: "both" | "left" = "both") => { follow(dumbbell(), inHand(1)); if (which === "both") follow(dumbbell(), inHand(-1)); };
  /** One dumbbell held upright under its top head by both open hands. */
  const cupped = (away: number) => follow(dumbbell(1.15), (b) => { const palm = b.left.palm.clone().add(b.right.palm).normalize(); return along(palm, b.left.wrist.clone().add(b.left.fingers.clone().multiplyScalar(0.075)).lerp(b.right.wrist.clone().add(b.right.fingers.clone().multiplyScalar(0.075)), 0.5).addScaledVector(palm, away)); });

  // Cables and handles
  function tower(x: number, z: number, y: number, tall = 2.3) {
    const dx = x ? Math.sign(x) * 0.1 : 0, dz = x ? 0 : Math.sign(z) * 0.1;
    rod([x + dx, 0, z + dz], [x + dx, tall, z + dz], 0.035); box([0.34, 0.05, 0.34], [x + dx, 0.025, z + dz]);
    const wheel = put(tube(0.05, 0.022, accent, 28)); wheel.position.set(x + dx * 0.4, y, z + dz * 0.4); wheel.rotation.z = Math.PI / 2; if (x) wheel.rotation.set(Math.PI / 2, 0, 0);
    box([x ? 0.1 : 0.05, 0.12, x ? 0.05 : 0.1], [x + dx * 0.7, y, z + dz * 0.7]);
  }
  const cable = (from: Point, to: Point) => rod(from, to, 0.0045, steel);
  const handleAt = (s: 1 | -1, length = 0.13) => { const h = tube(0.016, length, rubber); const g = new THREE.Group(); g.add(h); follow(g, inHand(s)); };
  /** A rope with a knob at each end, from the end of the cable to both hands. */
  function rope(from: V3) {
    const knot = (b: Body) => { const m = middle(b), d = v(from).sub(m); return m.addScaledVector(d.clone().normalize(), Math.min(0.17, d.length() * 0.6)); };
    cable(from, knot);
    both((s) => {
      const end = (b: Body, o: number) => { const h = side(b, s); const flip = h.thumb.dot(knot(b).sub(h.grip)) < 0 ? -1 : 1; return h.grip.clone().addScaledVector(h.thumb, o * flip); };
      rod(knot, (b) => end(b, 0.055), 0.013, accent);
      rod((b) => end(b, 0.06), (b) => end(b, -0.065), 0.014, accent);
      const ball = new THREE.Group(); ball.add(new THREE.Mesh(new THREE.SphereGeometry(0.025, 18, 14), rubber)); follow(ball, (b) => new THREE.Matrix4().setPosition(end(b, -0.075)));
    });
  }
  /** Two single handles, joined to the cable. */
  function handles(from: V3, which: "both" | "left" | "right" = "both") {
    const one = (s: 1 | -1) => { handleAt(s); const h = (b: Body) => side(b, s); const tip = (b: Body) => h(b).grip.clone().addScaledVector(v(from).sub(h(b).grip).normalize(), 0.12); both((e) => rod((b) => h(b).grip.clone().addScaledVector(h(b).thumb, e * 0.06), tip, 0.007, rubber)); cable(from, tip); };
    if (which !== "right") one(1);
    if (which !== "left") one(-1);
  }
  /** A pair of parallel grips close together. */
  function vGrip(from: V3) {
    both((s) => { handleAt(s, 0.12); });
    const tip = (b: Body) => { const m = middle(b); return m.addScaledVector(v(from).sub(m).normalize(), 0.13); };
    both((s) => both((e) => rod((b) => side(b, s).grip.clone().addScaledVector(side(b, s).thumb, e * 0.055), tip, 0.008, steel)));
    cable(from, tip);
  }
  /** A bar on a cable: straight or cambered, no plates. */
  function cableBar(from: V3, half: number, ez?: "ez" | "flipped") {
    const g = ez ? zigzag(false, ez === "flipped") : new THREE.Group();
    if (!ez) { const m = tube(0.0145, half * 2, steel); m.rotation.z = Math.PI / 2; g.add(m); }
    follow(g, held); cable(from, middle);
  }

  // Benches and stands
  /** A bench whose top passes along a line seen from the side, on two legs. */
  function bench(from: [number, number], to: [number, number], seat?: [[number, number], [number, number]], width = 0.28) {
    pad(from, to, width);
    if (seat) pad(...seat, 0.3);
    const base = seat ? seat[1] : from;
    const feet: [number, number][] = [[base[0] - 0.05, base[1] + (from[1] - base[1]) * 0.35], [to[0] - 0.06, to[1] + (from[1] - to[1]) * 0.18]];
    for (const [y, z] of feet) { rod([0, y, z], [0, 0.03, z], 0.028); box([0.44, 0.04, 0.06], [0, 0.02, z]); }
    rod([0, 0.05, feet[0][1]], [0, 0.05, feet[1][1]], 0.022);
  }
  function stool(z: number, y: number, depth = 0.38, width = 0.36) { pad([y - 0.035, z - depth / 2], [y - 0.035, z + depth / 2], width); rod([0, y - 0.07, z], [0, 0.03, z], 0.035); box([0.4, 0.04, 0.4], [0, 0.02, z]); }
  /** Two uprights with hooks or safety bars at a height. */
  function rack(z: number, hooks?: number, { tall = 2.2, half = 0.6, arm = 0.12, pins = false } = {}) {
    both((s) => { rod([s * half, 0, z], [s * half, tall, z], 0.032); box([0.07, 0.04, 0.5], [s * half, 0.02, z]); if (hooks !== undefined) rod([s * half, hooks - 0.03, z], [s * half, hooks - 0.03, z + arm], pins ? 0.026 : 0.016, pins ? accent : steel); });
    if (tall > 2) rod([-half, tall - 0.03, z], [half, tall - 0.03, z], 0.028);
  }
  function rails(z: number, tall = 2.2) { both((s) => { rod([s * 0.66, 0, z], [s * 0.66, tall, z], 0.02, steel); box([0.1, 0.05, 0.6], [s * 0.66, 0.025, z]); }); rod([-0.66, tall, z], [0.66, tall, z], 0.03); }
  const block = (width: number, high: number, depth: number, z: number, x = 0) => box([width, high, depth], [x, high / 2, z], wood);
  /** A slanted board to stand on, high at the heels. */
  function wedge(width: number, depth: number, high: number, z: number) {
    const shape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(depth, 0), new THREE.Vector2(0, high)]);
    const g = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2 });
    g.rotateY(-Math.PI / 2); g.translate(width / 2, 0, 0);
    put(new THREE.Mesh(g, accent)).position.z = z;
  }
  return { root, edges, at: point, steel, frame, rubber, leather, accent, band, wood, updates, put, follow, rod, box, pad, cushion, backPad, roller, both, side, tube, bar, plates, barbell, ezBar, dumbbell, dumbbells, inHand, cupped, held, tower, cable, handleAt, rope, handles, vGrip, cableBar, bench, stool, rack, rails, block, wedge, move: (b: Body) => updates.forEach((u) => u(b)) };
}
