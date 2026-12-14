import * as THREE from "three";

export interface PbrSet {
  albedo: THREE.Texture;
  normal: THREE.Texture;
  rough: THREE.Texture;
}

function variant(t: THREE.Texture, repeat: [number, number], rotation: number) {
  const c = t.clone();
  c.wrapS = c.wrapT = THREE.RepeatWrapping;
  c.repeat.set(repeat[0], repeat[1]);
  c.center.set(0.5, 0.5);
  c.rotation = rotation;
  c.needsUpdate = true;
  return c;
}

/** Lacquered rosewood (Poly Haven "dark_wood", CC0) with a clear coat. */
export function woodMaterial(set: PbrSet, env: THREE.Texture | null, repeat: [number, number] = [1, 1], rotation = 0) {
  return new THREE.MeshPhysicalMaterial({
    map: variant(set.albedo, repeat, rotation),
    normalMap: variant(set.normal, repeat, rotation),
    roughnessMap: variant(set.rough, repeat, rotation),
    normalScale: new THREE.Vector2(0.7, 0.7),
    color: new THREE.Color(0.86, 0.78, 0.74),
    roughness: 0.75,
    metalness: 0,
    clearcoat: 0.85,
    clearcoatRoughness: 0.16,
    envMap: env,
    envMapIntensity: 0.9,
  });
}

export function brassMaterial(env: THREE.Texture | null) {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#c39a5c"),
    metalness: 1,
    roughness: 0.34,
    envMap: env,
    envMapIntensity: 0.8,
  });
}

/** Gun-metal with directional (brushed) micro-roughness and anisotropic highlights. */
export function gunmetalMaterial(env: THREE.Texture | null, brushed: THREE.Texture) {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#2a2a2d"),
    metalness: 1,
    roughness: 0.46,
    roughnessMap: brushed,
    envMap: env,
    envMapIntensity: 0.7,
  });
}

/** Procedural brushed-metal roughness texture (streaks along U). */
export function brushedTexture(size = 512) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  g.fillStyle = "rgb(150,150,150)";
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < 2400; i++) {
    const y = Math.random() * size;
    const v = 110 + Math.random() * 90;
    g.strokeStyle = `rgba(${v},${v},${v},${0.08 + Math.random() * 0.2})`;
    g.lineWidth = Math.random() * 1.4 + 0.3;
    g.beginPath();
    const x = Math.random() * size;
    g.moveTo(x - size, y);
    g.lineTo(x + size * (0.3 + Math.random()), y + (Math.random() - 0.5) * 0.8);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(6, 1);
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

/** Fine paper fibre noise used for page surfaces. */
export function paperNoise(g: CanvasRenderingContext2D, w: number, h: number, base: [number, number, number], amount = 10) {
  const img = g.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * amount;
    d[i] = Math.max(0, Math.min(255, d[i] + n));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n * 0.9));
  }
  g.putImageData(img, 0, 0);
  void base;
}
