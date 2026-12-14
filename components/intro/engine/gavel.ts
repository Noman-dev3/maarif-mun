import * as THREE from "three";
import { brassMaterial, woodMaterial, type PbrSet } from "./materials";

/** Turned-profile helper: points are (radius, height). */
function lathe(pts: [number, number][], segs = 96) {
  const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), segs);
  g.computeVertexNormals();
  return g;
}

export const BLOCK_TOP = 0.42;
// Scale the pivot offsets with the model so the striking face stays centred on the block.
const GAVEL_SCALE = 0.75;
const HEAD_HALF = 0.75;
export const PIVOT_X = 3.25;

/**
 * Judge's gavel and circular sound block, modelled from turned (lathe) profiles in real proportions
 * (head 1.5 : handle 3.2) with lacquered rosewood PBR and brass bands.
 */
export class GavelSet {
  readonly group = new THREE.Group();
  readonly pivot = new THREE.Group();
  readonly block = new THREE.Group();
  readonly light: THREE.PointLight;
  readonly shock: THREE.Mesh<THREE.RingGeometry, THREE.ShaderMaterial>;
  private shockT = -1;
  private pulseT = -1;

  constructor(wood: PbrSet, env: THREE.Texture) {
    const brass = brassMaterial(env);
    const headWood = woodMaterial(wood, env, [1, 1.2], Math.PI / 2);
    const handleWood = woodMaterial(wood, env, [0.6, 2.2], Math.PI / 2);
    const blockWood = woodMaterial(wood, env, [2.5, 0.35], 0);
    const topWood = woodMaterial(wood, env, [0.9, 0.9], 0.3);

    // --- Sound block ---
    const blockSide = new THREE.Mesh(
      lathe([[0.0, 0], [0.9, 0], [0.95, 0.012], [0.975, 0.04], [0.975, 0.30], [0.955, 0.335], [0.915, 0.35], [0.905, 0.37], [0.905, 0.4], [0.89, 0.418], [0.86, 0.42]], 128),
      blockWood,
    );
    const top = new THREE.Mesh(new THREE.CircleGeometry(0.862, 96), topWood);
    top.rotation.x = -Math.PI / 2;
    top.position.y = 0.4199;
    const inlay = new THREE.Mesh(lathe([[0.6, 0.0], [0.605, 0.004], [0.64, 0.004], [0.645, 0]], 128), brass);
    inlay.position.y = 0.418;
    const plate = new THREE.Mesh(lathe([[0, 0.006], [0.2, 0.006], [0.215, 0.0]], 96), brass);
    plate.position.y = 0.418;
    const groove = new THREE.Mesh(new THREE.TorusGeometry(0.977, 0.012, 12, 128), brass);
    groove.rotation.x = Math.PI / 2;
    groove.position.y = 0.17;
    this.block.add(blockSide, top, inlay, plate, groove);
    this.block.rotation.x = Math.PI / 2; // lathe Y axis -> stage up (Z)
    this.block.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });

    // --- Gavel head (axis vertical when striking) ---
    const h = HEAD_HALF;
    const prof: [number, number][] = [
      [0, -h], [0.255, -h], [0.29, -h + 0.012], [0.305, -h + 0.04], [0.31, -h + 0.08],
      [0.31, -0.56], [0.296, -0.548], [0.296, -0.522], [0.31, -0.51],
      [0.31, -0.42], [0.298, -0.33], [0.272, -0.22], [0.256, -0.11], [0.252, -0.06],
      [0.27, -0.045], [0.274, -0.02], [0.274, 0.02], [0.27, 0.045], [0.252, 0.06],
      [0.256, 0.11], [0.272, 0.22], [0.298, 0.33], [0.31, 0.42],
      [0.31, 0.51], [0.296, 0.522], [0.296, 0.548], [0.31, 0.56],
      [0.31, h - 0.08], [0.305, h - 0.04], [0.29, h - 0.012], [0.255, h], [0, h],
    ];
    const head = new THREE.Mesh(lathe(prof, 128), headWood);
    const bands = [-0.535, 0.535].map((y) => {
      const b = new THREE.Mesh(new THREE.TorusGeometry(0.299, 0.014, 12, 96), brass);
      b.rotation.x = Math.PI / 2;
      b.position.y = y;
      return b;
    });
    const headG = new THREE.Group();
    headG.add(head, ...bands);
    headG.rotation.x = Math.PI / 2;

    // --- Handle (along +X) ---
    const handle = new THREE.Mesh(
      lathe([
        [0.07, 0], [0.075, 0.25], [0.088, 0.36], [0.112, 0.41], [0.116, 0.45], [0.112, 0.49], [0.09, 0.54],
        [0.082, 0.7], [0.084, 1.4], [0.092, 1.9], [0.108, 2.35], [0.124, 2.7], [0.13, 2.86], [0.125, 2.96],
        [0.112, 3.02], [0.09, 3.06], [0.05, 3.085], [0, 3.09],
      ], 64),
      handleWood,
    );
    handle.rotation.z = -Math.PI / 2;
    handle.position.x = 0.2;
    const ferrule = new THREE.Mesh(new THREE.TorusGeometry(0.114, 0.012, 10, 48), brass);
    ferrule.rotation.y = Math.PI / 2;
    ferrule.position.x = 0.2 + 0.45;

    const body = new THREE.Group();
    body.add(headG, handle, ferrule);
    body.position.set(-PIVOT_X, 0, 0);
    body.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    this.pivot.add(body);
    // gavel materials are created transparent up-front so fading never triggers a shader recompile
    body.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (m && !this.gavelMats.includes(m)) { const c = m.clone(); c.transparent = true; (o as THREE.Mesh).material = c; this.gavelMats.push(c); }
    });
    this.pivot.scale.setScalar(GAVEL_SCALE);
    this.pivot.position.set(PIVOT_X * GAVEL_SCALE, 0, BLOCK_TOP + h * GAVEL_SCALE);

    // --- Impact light & shockwave ---
    this.light = new THREE.PointLight(0xffd9ad, 0, 6, 2);
    this.light.position.set(0, -0.4, BLOCK_TOP + 0.35);
    this.shock = new THREE.Mesh(
      new THREE.RingGeometry(0.0, 1.0, 160, 1),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: { uR: { value: 0 }, uA: { value: 0 } },
        vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: /* glsl */ `
          uniform float uR, uA; varying vec2 vP;
          float ring(float d, float r, float w){ return smoothstep(r - w, r, d) * smoothstep(r + w * 0.5, r, d); }
          void main(){
            float d = length(vP);
            float rim = smoothstep(0.075, 0.095, d);          // never draw under the block itself
            float fade = 1.0 - smoothstep(0.5, 1.0, d);        // dissolve as it travels
            float e = ring(d, uR, 0.03) + 0.5 * ring(d, uR * 0.74, 0.022) + 0.22 * ring(d, uR * 0.52, 0.018);
            float trail = smoothstep(uR * 0.45, uR, d) * step(d, uR) * 0.07;
            vec3 c = vec3(1.0, 0.8, 0.52) * (e * 0.95 + trail) * fade * rim;
            gl_FragColor = vec4(c * uA, 1.0);
          }`,
      }),
    );
    this.shock.scale.setScalar(12);
    this.shock.position.z = 0.02;
    this.shock.visible = false;

    this.group.add(this.block, this.pivot, this.light, this.shock);
  }

  private gavelMats: THREE.Material[] = [];
  private lastOpacity = 1;
  private setGavelOpacity(o: number) {
    if (Math.abs(o - this.lastOpacity) < 0.002) return;
    this.lastOpacity = o;
    for (const m of this.gavelMats) m.opacity = o;
  }

  /** Called at the moment of impact (time-based effects). */
  impact(now: number) {
    this.shockT = now;
    this.pulseT = now;
    this.hitT = now;
    this.shock.visible = true;
  }

  private hitT = -1;
  private strikeT = -1;
  private struck = false;
  private fromSw = 0;
  private cur = 0;
  private lastNow = -1;
  /** Fired the instant the head meets the block (sound, camera shake). */
  onImpact?: (now: number) => void;

  /**
   * @param windup 0..1 — the hand draws the gavel back a little further before the strike.
   * @param swing 0 = raised, 1 = head on the block. @param gavelIn / gavelOut bring it in and lift it away.
   */
  update(now: number, s: { blockIn: number; gavelIn: number; windup: number; trigger: number; gavelOut: number }) {
    const dt = this.lastNow < 0 ? 0 : Math.min(0.1, now - this.lastNow);
    this.lastNow = now;
    const bi = THREE.MathUtils.clamp(s.blockIn, 0, 1);
    this.block.visible = bi > 0.001;
    this.block.position.z = -1.6 * (1 - bi);
    const bs = 0.7 + 0.3 * bi;

    // after-strike motion is time-based, so it plays out naturally even if the visitor stops scrolling
    let bounce = 0, squash = 0;
    if (this.hitT >= 0) {
      const k = now - this.hitT;
      if (k > 1.6 || !this.struck) this.hitT = -1;
      else {
        // the head rebounds off the block twice, each hop lower (energy lost to the wood)
        bounce = THREE.MathUtils.degToRad(6.5) * Math.exp(-k * 4.2) * Math.abs(Math.sin(k * 10.5));
        squash = 0.028 * Math.exp(-k * 22) * Math.cos(k * 60);
      }
    }
    // block: tiny compression and recovery along its axis (local Y is the stage's up)
    this.block.scale.set(bs, bs * (1 - squash), bs);

    const g = THREE.MathUtils.clamp(s.gavelIn, 0, 1);
    const out = THREE.MathUtils.clamp(s.gavelOut, 0, 1);
    this.pivot.visible = g > 0.001 && out < 0.999;
    this.setGavelOpacity(1 - THREE.MathUtils.smoothstep(out, 0.45, 1));

    // The strike itself is played in real time once the scroll reaches it: a real swing accelerates
    // all the way into the wood, so the head always lands flat on the block, at any scroll speed.
    if (!this.struck && s.trigger >= 0.999 && g > 0.6 && out < 0.2) {
      this.struck = true; this.strikeT = now; this.fromSw = this.cur;
    } else if (this.struck && s.trigger < 0.5) {
      this.struck = false; this.strikeT = -1;
    }
    let sw: number;
    if (this.struck) {
      const p = this.strikeT >= 0 ? Math.min(1, (now - this.strikeT) / 0.3) : 1;
      sw = this.fromSw + (1 - this.fromSw) * p * p * p;
      if (p >= 1 && this.strikeT >= 0) { this.strikeT = -1; this.impact(now); this.onImpact?.(now); }
    } else {
      sw = this.cur * Math.exp(-dt * 5); // eases back up when scrolling backwards
    }
    this.cur = sw;
    const raised = THREE.MathUtils.degToRad(34) + THREE.MathUtils.degToRad(7) * THREE.MathUtils.clamp(s.windup, 0, 1);
    // a held gavel is never perfectly still: a slow, faint sway while it waits
    const hold = Math.sin(now * 1.35) * THREE.MathUtils.degToRad(0.7) * g * (1 - sw) * (1 - out);
    const lift = out * out * (3 - 2 * out);
    const angle = raised * (1 - sw) + hold + bounce + lift * THREE.MathUtils.degToRad(52);
    this.pivot.rotation.y = angle;
    // enters on an arc from upper right; leaves upward and back
    const e = 1 - g;
    this.pivot.position.set(
      PIVOT_X * GAVEL_SCALE + 2.2 * e * e + 0.5 * lift,
      -0.9 * e,
      BLOCK_TOP + HEAD_HALF * GAVEL_SCALE + 2.4 * e + 1.6 * lift,
    );
    this.pivot.rotation.z = -0.35 * e * e;

    if (this.shockT >= 0) {
      const t = (now - this.shockT) / 2.4;
      if (t > 1) { this.shockT = -1; this.shock.visible = false; }
      else {
        const e = 1 - Math.pow(1 - t, 3);
        this.shock.material.uniforms.uR.value = 0.085 + e * 0.9;
        this.shock.material.uniforms.uA.value = Math.min(1, t * 14) * Math.pow(1 - t, 1.6) * 1.4;
      }
    }
    if (this.pulseT >= 0) {
      const t = now - this.pulseT;
      this.light.intensity = 6 * Math.sin(Math.min(1, t / 0.14) * Math.PI * 0.5) * Math.exp(-Math.max(0, t - 0.14) * 2.6);
      if (t > 2.2) { this.pulseT = -1; this.light.intensity = 0; }
    }
  }
}
