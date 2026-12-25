import * as THREE from "three";
import { buildGym } from "./gym";
import { between, type Body, buildMannequin, type Pose } from "./mannequin";
import { sceneOf } from "./patterns";
import type { Scene } from "./poses";

/** Seconds to stay in each position before moving on. */
const HOLD = 0.3;
const ease = (t: number) => t * t * (3 - 2 * t);

/** When each part of the loop starts and how long it takes. */
export function timing({ frames, seconds, lowerFirst }: Scene): { each: number[]; hold: number; length: number } {
  const each = seconds ?? (frames.length === 2 ? (lowerFirst ? [2.3, 1.3] : [1.3, 2.3]) : frames.map(() => 1));
  const hold = seconds ? 0 : HOLD;
  return { each, hold, length: each.reduce((a, b) => a + b + hold, 0) };
}
export function poseAt(scene: Scene, time: number): Pose {
  const { each, hold, length } = timing(scene), { frames } = scene;
  let t = ((time % length) + length) % length;
  for (let i = 0; i < frames.length; i++) {
    if (t < hold) return frames[i];
    t -= hold;
    if (t < each[i]) return between(frames[i], frames[(i + 1) % frames.length], ease(t / each[i]));
    t -= each[i];
  }
  return frames[0];
}

/** The room, the person and the equipment for one exercise. */
export function buildStage(code: string, muscle: string) {
  const scene = sceneOf(code);
  if (!scene) return undefined;
  const world = new THREE.Scene();
  world.background = new THREE.Color("#15130f");
  world.add(new THREE.HemisphereLight("#e6ecff", "#3a2c20", 1.6));
  const key = new THREE.DirectionalLight("#fff1dd", 3);
  key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 5; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.014;
  Object.assign(key.shadow.camera, { left: -1.7, right: 1.7, top: 1.8, bottom: -1.7, near: 0.5, far: 9 });
  const rim = new THREE.DirectionalLight("#8fb4ff", 1.7);
  world.add(key, key.target, rim, rim.target);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(12, 48), new THREE.MeshStandardMaterial({ color: "#2b2823", roughness: 0.95 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; world.add(floor);

  const person = buildMannequin(muscle), gym = buildGym();
  const group = new THREE.Group(); group.add(person.root, gym.root); world.add(group);
  if (scene.roll) { group.rotation.z = THREE.MathUtils.degToRad(scene.roll.degrees); group.position.set(...scene.roll.at); }
  group.updateMatrixWorld();
  scene.build?.(gym);

  // The camera looks from the same side as a good demonstration would, close enough to fill the picture.
  const turn = THREE.MathUtils.degToRad(scene.view);
  const away = new THREE.Vector3(-Math.sin(turn), 0, Math.cos(turn)), right = new THREE.Vector3(Math.cos(turn), 0, Math.sin(turn));
  const { length } = timing(scene);
  const box = { left: Infinity, right: -Infinity, low: 0, high: -Infinity, deep: 0 }; let count = 0;
  const seen = (b: Body) => { for (const p of [b.head.clone().add(new THREE.Vector3(0, 0.13, 0)), b.head, ...[b.left, b.right].flatMap((s) => [s.grip, s.elbow, s.knee, s.ankle, s.shoulder]), ...gym.edges.map((e) => gym.at(e, b))]) { const q = p.clone().applyMatrix4(group.matrixWorld); const x = q.dot(right); box.left = Math.min(box.left, x); box.right = Math.max(box.right, x); box.high = Math.max(box.high, q.y); box.deep += q.dot(away); count++; } };
  for (let i = 0; i < 12; i++) seen(person.set(poseAt(scene, (i / 12) * length)));
  const centre = right.clone().multiplyScalar((box.left + box.right) / 2).addScaledVector(away, box.deep / count).setY(box.high / 2 - 0.02);
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 40);
  key.position.copy(centre).addScaledVector(away, 2.4).addScaledVector(right, -1.9).setY(3.5); key.target.position.copy(centre).setY(0.8);
  rim.position.copy(centre).addScaledVector(away, -2.6).addScaledVector(right, 2.2).setY(2.4); rim.target.position.copy(centre);

  /** Moves everything to a moment in the loop, for a picture of some shape. */
  function show(time: number, aspect: number) {
    gym.move(person.set(poseAt(scene!, time)));
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const tall = Math.max(box.high + 0.3, 1.15), across = box.right - box.left + 0.55;
    const far = Math.max(tall / 2 / half, across / 2 / (half * aspect)) + 0.35;
    camera.aspect = aspect; camera.updateProjectionMatrix();
    camera.position.copy(centre).addScaledVector(away, far).add(new THREE.Vector3(0, 0.12 + far * 0.1, 0));
    camera.lookAt(centre);
    world.fog = new THREE.Fog("#15130f", far + 1, far + 7);
  }
  function dispose() { world.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } }); key.shadow.map?.dispose(); }
  return { world, camera, show, dispose, length };
}

export function buildRenderer(canvas: HTMLCanvasElement): THREE.WebGLRenderer {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true });
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.15;
  return r;
}
