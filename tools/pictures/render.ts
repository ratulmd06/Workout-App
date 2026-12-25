import * as THREE from "three";
import { sceneOf } from "../../src/lib/patterns";
import { buildStage, timing } from "../../src/lib/stage";

const canvas = document.createElement("canvas");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.4;
renderer.setClearColor(0, 0);

/** One exercise as a cut-out on nothing: its floor only catches the shadow, and dark equipment is lifted so it shows on a dark page. */
Object.assign(window, {
  picture(code: string, muscle: string, frame: number, size: number) {
    const stage = buildStage(code, muscle), scene = sceneOf(code);
    if (!stage || !scene) throw new Error(`Unknown movement: ${code}`);
    const { each, hold } = timing(scene), at = Math.min(Math.floor(frame), scene.frames.length - 1);
    const time = each.slice(0, at).reduce((a, b) => a + b + hold, hold / 2) + (frame % 1) * each[at];
    renderer.setSize(size, size); stage.show(time, 1);
    stage.world.background = null; stage.world.fog = null;
    const seen = new Set<THREE.Material>();
    stage.world.traverse((o) => {
      if (o instanceof THREE.DirectionalLight && !o.castShadow) { o.color.set("#ffffff"); o.intensity = 5; }
      if (!(o instanceof THREE.Mesh)) return;
      if (o.geometry instanceof THREE.CircleGeometry && o.geometry.parameters.radius === 12) { o.material = new THREE.ShadowMaterial({ opacity: 0.45 }); return; }
      const m = o.material as THREE.MeshStandardMaterial;
      if (seen.has(m) || !m.color) return;
      seen.add(m);
      const c = m.color.getHSL({ h: 0, s: 0, l: 0 });
      if (c.l < 0.15) m.color.setHSL(c.h, c.s, c.l + 0.05);
    });
    renderer.render(stage.world, stage.camera);
    stage.dispose();
    // Cut away the empty edges. Faint shadow doesn't count.
    const full = document.createElement("canvas"); full.width = full.height = size;
    const g = full.getContext("2d")!; g.drawImage(canvas, 0, 0);
    const { data } = g.getImageData(0, 0, size, size);
    let [left, top, right, bottom] = [size, size, 0, 0];
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (data[(y * size + x) * 4 + 3] > 200) { left = Math.min(left, x); right = Math.max(right, x + 1); top = Math.min(top, y); bottom = Math.max(bottom, y + 1); }
    left = Math.max(0, left - 5); top = Math.max(0, top - 5); right = Math.min(size, right + 5); bottom = Math.min(size, bottom + 5);
    const out = document.createElement("canvas"); out.width = right - left; out.height = bottom - top;
    out.getContext("2d")!.drawImage(full, -left, -top);
    return { url: out.toDataURL("image/webp", 0.78), tall: out.height > out.width * 1.5 };
  },
});
