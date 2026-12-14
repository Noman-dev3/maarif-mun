import * as THREE from "three";
import { brassMaterial, gunmetalMaterial } from "./materials";

export const FLAG_CODES = ["pk", "tr", "cn", "us", "gb", "fr", "ru", "de", "jp", "sa", "br", "ca", "id", "eg", "za", "az", "kr", "it"] as const;
export const FLAG_NAMES: Record<string, string> = {
  pk: "Pakistan", tr: "Türkiye", cn: "China", us: "United States", gb: "United Kingdom", fr: "France", ru: "Russia",
  de: "Germany", jp: "Japan", sa: "Saudi Arabia", br: "Brazil", ca: "Canada", id: "Indonesia", eg: "Egypt",
  za: "South Africa", az: "Azerbaijan", kr: "Republic of Korea", it: "Italy",
};

const RING_R = 3.9;
const POLE_H = 2.75;
const FLAG_H = 0.6;

type ClothUniforms = { uTime: { value: number }; uPhase: { value: number }; uW: { value: number }; uWind: { value: number } };

function clothMaterial(map: THREE.Texture, linen: THREE.Texture, env: THREE.Texture, w: number, phase: number, shared: { uTime: { value: number }; uWind: { value: number } }) {
  const n = linen.clone();
  n.wrapS = n.wrapT = THREE.RepeatWrapping;
  n.repeat.set(w * 2.2, FLAG_H * 2.2);
  n.needsUpdate = true;
  const m = new THREE.MeshPhysicalMaterial({
    map,
    normalMap: n,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.82,
    metalness: 0,
    sheen: 0.6,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color(0.9, 0.9, 0.9),
    side: THREE.DoubleSide,
    envMap: env,
    envMapIntensity: 0.45,
  });
  const u: ClothUniforms = { uTime: shared.uTime, uWind: shared.uWind, uPhase: { value: phase }, uW: { value: w } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float uTime, uPhase, uW, uWind;
        float clothZ(vec2 p){
          float s = clamp(p.x / uW, 0.0, 1.0);
          float a = (0.055 + 0.05 * uWind) * pow(s, 1.2);
          return a * (sin(p.x * 5.2 - uTime * 3.1 + uPhase) + 0.38 * sin(p.x * 9.0 + p.y * 3.4 - uTime * 4.6 + uPhase * 1.7) + 0.18 * sin(p.y * 7.0 - uTime * 2.2));
        }`,
      )
      .replace(
        "#include <beginnormal_vertex>",
        `vec2 cp = position.xy; float e = 0.004;
        float dzx = (clothZ(cp + vec2(e, 0.0)) - clothZ(cp - vec2(e, 0.0))) / (2.0 * e);
        float dzy = (clothZ(cp + vec2(0.0, e)) - clothZ(cp - vec2(0.0, e))) / (2.0 * e);
        vec3 objectNormal = normalize(vec3(-dzx, -dzy, 1.0));`,
      )
      .replace(
        "#include <begin_vertex>",
        `vec3 transformed = position;
        float sx = clamp(position.x / uW, 0.0, 1.0);
        transformed.z += clothZ(position.xy);
        transformed.y -= 0.035 * sx * sx;
        transformed.x -= 0.02 * sx * abs(sin(uTime * 1.3 + uPhase));`,
      );
  };
  m.customProgramCacheKey = () => "cloth-v1";
  return m;
}

/**
 * Circular diplomatic installation: polished obsidian plinth, brushed gun-metal rings, brass finials and
 * 18 national flags at their official proportions with animated fabric.
 */
export class FlagRing {
  readonly group = new THREE.Group();
  private spinner = new THREE.Group();
  private poles: THREE.Object3D[] = [];
  private flags: { mesh: THREE.Mesh; group: THREE.Group }[] = [];
  private shared = { uTime: { value: 0 }, uWind: { value: 0.6 } };

  constructor(flagTex: Record<string, THREE.Texture>, ratios: Record<string, number>, linen: THREE.Texture, env: THREE.Texture, brushed: THREE.Texture) {
    const metal = gunmetalMaterial(env, brushed);
    const brass = brassMaterial(env);
    const stone = new THREE.MeshPhysicalMaterial({ color: "#0c0c0d", roughness: 0.32, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.28, envMap: env, envMapIntensity: 0.35 });

    const plinth = new THREE.Mesh(
      new THREE.LatheGeometry(
        [[3.5, 0], [4.32, 0], [4.36, 0.03], [4.36, 0.1], [4.32, 0.13], [3.5, 0.13], [3.46, 0.1], [3.46, 0.03], [3.5, 0]].map(([r, y]) => new THREE.Vector2(r, y)),
        192,
      ),
      stone,
    );
    plinth.rotation.x = Math.PI / 2;
    plinth.position.z = -0.14;
    plinth.receiveShadow = true;

    const base = new THREE.Mesh(new THREE.TorusGeometry(RING_R, 0.075, 20, 256), metal);
    base.position.z = 0.06;
    const inlay = new THREE.Mesh(new THREE.TorusGeometry(RING_R - 0.2, 0.022, 12, 256), brass);
    inlay.position.z = 0.0;
    this.spinner.add(base, inlay);
    for (const m of [base, inlay]) { m.castShadow = true; m.receiveShadow = true; }

    const poleGeo = new THREE.CylinderGeometry(0.022, 0.03, POLE_H, 24, 1);
    poleGeo.rotateX(Math.PI / 2);
    poleGeo.translate(0, 0, POLE_H / 2);
    const finialGeo = new THREE.SphereGeometry(0.06, 24, 16);
    const collarGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.05, 24);
    collarGeo.rotateX(Math.PI / 2);

    const n = FLAG_CODES.length;
    FLAG_CODES.forEach((code, i) => {
      const a = (i / n) * Math.PI * 2 + Math.PI / 2;
      const pole = new THREE.Group();
      pole.position.set(Math.cos(a) * RING_R, Math.sin(a) * RING_R, 0);
      const shaft = new THREE.Mesh(poleGeo, metal);
      shaft.castShadow = true;
      const finial = new THREE.Mesh(finialGeo, brass);
      finial.position.z = POLE_H + 0.17;
      const collar = new THREE.Mesh(collarGeo, brass);
      collar.position.z = 0.12;
      pole.add(shaft, finial, collar);
      this.spinner.add(pole);
      this.poles.push(pole);

      const w = FLAG_H * (ratios[code] ?? 1.5);
      const geo = new THREE.PlaneGeometry(w, FLAG_H, 32, 14);
      geo.translate(w / 2 + 0.035, 0, 0);
      const map = flagTex[code];
      const mesh = new THREE.Mesh(geo, clothMaterial(map, linen, env, w, i * 1.37, this.shared));
      mesh.receiveShadow = true;
      const fg = new THREE.Group();
      fg.position.set(Math.cos(a) * RING_R, Math.sin(a) * RING_R, POLE_H - FLAG_H / 2 - 0.02);
      // local x -> tangent, local y -> up, local z -> outward
      const tx = new THREE.Vector3(-Math.sin(a), Math.cos(a), 0);
      const up = new THREE.Vector3(0, 0, 1);
      const out = new THREE.Vector3().crossVectors(tx, up);
      fg.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(tx, up, out));
      fg.add(mesh);
      this.spinner.add(fg);
      this.flags.push({ mesh, group: fg });
    });

    this.group.add(plinth, this.spinner);
  }

  update(t: number, s: { ringIn: number; ringSpin: number; dim: number }) {
    this.shared.uTime.value = t;
    const r = s.ringIn;
    this.group.visible = r > 0.001;
    if (!this.group.visible) return;
    const e = THREE.MathUtils.smootherstep(Math.min(r * 1.25, 1), 0, 1);
    this.group.position.z = -0.25 * (1 - e);
    this.group.scale.set(0.22 + 0.78 * e, 0.22 + 0.78 * e, 1);
    this.spinner.rotation.z = t * 0.06 + s.ringSpin;
    const n = this.poles.length;
    this.poles.forEach((p, i) => {
      const k = THREE.MathUtils.clamp((r - 0.08 - (i / n) * 0.25) / 0.45, 0, 1);
      p.scale.set(1, 1, Math.max(0.001, THREE.MathUtils.smootherstep(k, 0, 1)));
    });
    this.flags.forEach(({ group }, i) => {
      const k = THREE.MathUtils.clamp((r - 0.5 - (i / n) * 0.2) / 0.3, 0, 1);
      const ek = THREE.MathUtils.smootherstep(k, 0, 1);
      group.visible = k > 0.001;
      group.scale.set(Math.max(0.001, ek), 0.6 + 0.4 * ek, 1);
    });
  }
}
