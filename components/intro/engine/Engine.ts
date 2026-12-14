import * as THREE from "three";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { AssetLoader, BASE, disposeObject } from "./assets";
import { Earth } from "./earth";
import { Space } from "./space";
import { GavelSet } from "./gavel";
import { FlagRing, FLAG_CODES } from "./flagRing";
import { Book, BOOK } from "./book";
import { ImpactAudio } from "./audio";
import { brushedTexture } from "./materials";
import type { Quality } from "./quality";
import { T } from "./timeline";

gsap.registerPlugin(ScrollTrigger);

/** Everything the scroll timeline animates. The render loop only reads from this. */
export function initialState() {
  return {
    fade: 1, cam: 0, upMix: 0, align: 0, spin: 0, reticle: 0, cloudAmt: 1, regionClear: 0,
    blockIn: 0, gavelIn: 0, windup: 0, swing: 0, gavelOut: 0,
    ringIn: 0, ringSpin: 0, ringOut: 0, earthDim: 1,
    bookIn: 0, bookTurn: 0, cover: 0, leaf1: 0, leaf2: 0, push: 0, exit: 0,
  };
}
export type State = ReturnType<typeof initialState>;

export { T };
type Key = keyof State;
/** Per-frame critically-damped follow rate (1/s) applied on top of the scroll scrub. */
const FOLLOW = 7.5;

const S_POS = new THREE.Vector3(0, 0, 11.2); // the diplomatic stage, hovering above Pakistan
const SUN_OPEN = new THREE.Vector3(-0.9, 0.26, 0.28).normalize(); // half-lit planet for the opening
const SUN_PAK = new THREE.Vector3(-0.82, 0.3, 0.48).normalize(); // raking light over Pakistan's relief
const SUN = SUN_PAK.clone(); // shared by every shader uniform; updated each frame

export interface EngineCallbacks {
  onLoadProgress?: (p: number) => void;
  onReady?: () => void;
  onSecondaryReady?: () => void;
  onError?: (e: Error) => void;
  onProgress?: (time: number) => void;
}

export class Engine {
  readonly state = initialState();
  private renderer: THREE.WebGLRenderer;
  private composer!: EffectComposer;
  private grade!: ShaderPass;
  private bloom?: UnrealBloomPass;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(30, 1, 0.02, 2000);
  private loader: AssetLoader;
  private space: Space;
  private earth?: Earth;
  private stage = new THREE.Group();
  private gavel?: GavelSet;
  private ring?: FlagRing;
  private book?: Book;
  private key: THREE.DirectionalLight;
  private rim: THREE.DirectionalLight;
  readonly audio = new ImpactAudio();
  private t0 = performance.now();
  private now() { return (performance.now() - this.t0) / 1000; }
  private tl?: gsap.core.Timeline;
  private prevSwing = 0;
  private vis = initialState(); // smoothed copy of `state` that the frame actually renders
  private vel = initialState(); // velocities for the critically damped follow
  private lastFrame = -1;
  private bornT = -1; // first visible frame, for the opening fade-in
  private shakeT = -1;
  private flashT = -1;
  private width = 1;
  private height = 1;
  private running = false;
  private disposed = false;
  private posCurve!: THREE.CatmullRomCurve3;
  private tgtCurve!: THREE.CatmullRomCurve3;
  private bookFrame = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), dir: new THREE.Vector3(), up: new THREE.Vector3() };
  private tmp = { a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3(), q: new THREE.Quaternion(), m: new THREE.Matrix4() };

  constructor(
    private canvas: HTMLCanvasElement,
    private q: Quality,
    private cb: EngineCallbacks,
    private reduced: boolean,
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "high-performance", stencil: false });
    this.renderer.setClearColor(0x000000, 1);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.loader = new AssetLoader(this.renderer, (l, t) => this.cb.onLoadProgress?.(Math.min(1, l / Math.max(t, 1))));

    this.space = new Space(q.stars, Math.min(window.devicePixelRatio, q.maxDpr));
    this.scene.add(this.space.group);
    this.stage.position.copy(S_POS);
    this.scene.add(this.stage);

    this.key = new THREE.DirectionalLight(0xfff3e4, 3.2);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(q.shadowMap, q.shadowMap);
    this.key.shadow.bias = -0.0004;
    this.key.shadow.normalBias = 0.02;
    const sc = this.key.shadow.camera;
    sc.left = sc.bottom = -6.5; sc.right = sc.top = 6.5; sc.near = 1; sc.far = 60;
    this.rim = new THREE.DirectionalLight(0xdfe6ff, 1.1);
    this.scene.add(this.key, this.key.target, this.rim, this.rim.target);

    this.setupComposer();
    this.buildCameraPath();
    this.resize();
  }

  // ------------------------------------------------------------------ setup
  private setupComposer() {
    const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: this.q.msaa });
    this.composer = new EffectComposer(this.renderer, rt);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    if (this.q.bloom) {
      this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.16, 0.4, 1.8);
      this.composer.addPass(this.bloom);
    }
    this.grade = new ShaderPass({
      uniforms: { tDiffuse: { value: null }, uFade: { value: 0 }, uFlash: { value: 0 }, uTime: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse; uniform float uFade, uFlash, uTime; uniform vec2 uRes; varying vec2 vUv;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main(){
          vec3 c = texture2D(tDiffuse, vUv).rgb;
          c *= uFade * (1.0 + uFlash);
          vec2 q = (vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
          c *= mix(1.0, smoothstep(1.15, 0.25, length(q)), 0.55);
          float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
          c += (hash(vUv * uRes + fract(uTime) * 91.0) - 0.5) * 0.018 * (0.15 + sqrt(l));
          gl_FragColor = vec4(max(c, 0.0), 1.0);
        }`,
    });
    this.composer.addPass(this.grade);
    this.composer.addPass(new OutputPass());
  }

  private buildCameraPath() {
    const S = S_POS;
    const P = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    const portrait = this.width / this.height < 0.9;
    // Opening: the planet already fills the lower half of the frame, its limb across the middle
    this.posCurve = new THREE.CatmullRomCurve3([
      P(0, -2, portrait ? 30 : 26),
      P(-3.2, 1.2, portrait ? 34 : 29.5),
      P(0, 2.4, portrait ? 30 : 25),
      P(0, -1.3, portrait ? 19.5 : 17.2),
      S.clone().add(P(0, portrait ? -11.5 : -7.6, portrait ? 4.4 : 3.1)),
      S.clone().add(P(0, portrait ? -21 : -14.2, portrait ? 3.6 : 2.7)),
      S.clone().add(P(0, -9.5, 7.6)),
    ], false, "centripetal");
    this.tgtCurve = new THREE.CatmullRomCurve3([
      P(0, portrait ? 9.6 : 10.2, 0), P(0, 4.6, 3.5), P(0, 0.8, 10), P(0, 0.35, 10),
      S.clone().add(P(1.2, 0, 1.25)), S.clone().add(P(0, 0, 1.75)), S.clone().add(P(0, 2, 8.1)),
    ], false, "centripetal");

    // fixed frame in which the book presents itself (camera pose at the last key)
    const camPos = this.posCurve.points[6], tgt = this.tgtCurve.points[6];
    const dir = this.tmp.a.copy(tgt).sub(camPos).normalize();
    const m = this.tmp.m.lookAt(camPos, tgt, new THREE.Vector3(0, 0, 1));
    this.bookFrame.quat.setFromRotationMatrix(m);
    this.bookFrame.dir.copy(dir);
    this.bookFrame.up.set(0, 1, 0).applyQuaternion(this.bookFrame.quat);
    const tanH = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const aspect = this.width / this.height;
    const d = Math.max((BOOK.H * 1.3) / (2 * tanH), (BOOK.W * 2.25) / (2 * tanH * aspect));
    this.bookFrame.pos.copy(camPos).addScaledVector(dir, d);
  }

  // ------------------------------------------------------------------ loading
  async load() {
    const L = this.loader, q = this.q;
    try {
      const [day, night, clouds, br, detail, height, sky] = await Promise.all([
        L.texture(`earth/day-${q.tex}.webp`, { srgb: true, aniso: 16 }),
        L.texture(`earth/night-${q.tex}.webp`, { srgb: true }),
        L.texture(`earth/clouds-${q.tex}.jpg`),
        L.texture(`earth/bump-rough-2k.jpg`),
        L.texture(`earth/pak-detail-${q.detail}.webp`, { srgb: true, aniso: 16 }),
        L.texture(`earth/pak-height.jpg`),
        L.texture(q.tier === "high" ? "env/milkyway-4k.webp" : "env/milkyway-2k.webp", { srgb: true }),
      ]);
      if (this.disposed) return;
      this.earth = new Earth({ day, night, clouds, br, detail, height }, SUN, q);
      for (const o of this.earth.objects) this.scene.add(o);
      this.space.setSky(sky);
      // upload textures before the first visible frame to avoid a hitch
      this.renderer.compile(this.scene, this.camera);
      this.cb.onReady?.();
      this.start();
      void this.loadSecondary();
    } catch (e) {
      this.cb.onError?.(e as Error);
    }
  }

  /** Heavier scene assets, fetched after the Earth is on screen. */
  private async loadSecondary() {
    const L = this.loader, r = this.q.matRes;
    try {
      const fontsReady = Promise.all([
        document.fonts.load('400 100px "Libre Caslon Display"'),
        document.fonts.load('italic 400 40px "Libre Caslon Text"'),
        document.fonts.load('400 40px "Libre Caslon Text"'),
        document.fonts.load('600 30px "Instrument Sans Variable"'),
      ]).catch(() => undefined);
      const [env, wA, wN, wR, lA, lN, lR, linen, ratios] = await Promise.all([
        L.hdrEnv("env/studio.hdr.json", this.renderer),
        L.texture(`materials/wood-albedo-${r}.jpg`, { srgb: true }),
        L.texture(`materials/wood-normal-${r}.jpg`),
        L.texture(`materials/wood-rough-${r}.jpg`),
        L.texture(`materials/leather-albedo-${r}.jpg`, { srgb: true }),
        L.texture(`materials/leather-normal-${r}.jpg`),
        L.texture(`materials/leather-rough-${r}.jpg`),
        L.texture("materials/linen-normal-1k.jpg"),
        L.json<Record<string, number>>("flags/ratios.json"),
      ]);
      const flagTex: Record<string, THREE.Texture> = {};
      await Promise.all(FLAG_CODES.map(async (c) => { flagTex[c] = await L.texture(`flags/${c}.webp`, { srgb: true, aniso: 8 }); }));
      await fontsReady;
      const knot = await new Promise<HTMLImageElement>((res, rej) => {
        const im = new Image();
        im.onload = () => res(im);
        im.onerror = () => rej(new Error("Failed to load brand/knot.png"));
        im.src = `${BASE}/brand/knot.png`;
      });
      if (this.disposed) return;

      this.gavel = new GavelSet({ albedo: wA, normal: wN, rough: wR }, env);
      this.stage.add(this.gavel.group);
      this.ring = new FlagRing(flagTex, ratios, linen, env, brushedTexture());
      this.stage.add(this.ring.group);
      this.book = new Book({ albedo: lA, normal: lN, rough: lR }, env, this.loader.maxAniso, knot);
      this.book.group.traverse((o) => {
        const m = (o as THREE.Mesh).material;
        for (const mm of Array.isArray(m) ? m : m ? [m] : []) {
          const sm = mm as THREE.MeshStandardMaterial;
          if (sm.isMeshStandardMaterial && !sm.envMap) { sm.envMap = env; sm.envMapIntensity = 0.6; }
        }
      });
      this.scene.add(this.book.group);
      this.renderer.compile(this.scene, this.camera);
      this.cb.onSecondaryReady?.();
      if (this.reduced) this.renderOnce();
    } catch (e) {
      this.cb.onError?.(e as Error);
    }
  }

  // ------------------------------------------------------------------ scroll choreography
  bindScroll(section: HTMLElement) {
    if (this.reduced) {
      // a single composed still: Pakistan in view, no motion
      Object.assign(this.state, { fade: 1, cam: 3, align: 1, reticle: 0.8, cloudAmt: 0.45, regionClear: 0.7 });
      this.renderOnce();
      return;
    }
    const s = this.state;
    const I = T.impact;
    const tl = gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: { trigger: section, start: "top top", end: "bottom bottom", scrub: 0.8 },
      onUpdate: () => {
        this.cb.onProgress?.(tl.time());
      },
    });
    tl.set(s, {}, 0)
      // Scene 01 — the planet is already there: one continuous spin, turn and dive to Pakistan
      .to(s, { cam: 3, duration: 20, ease: "power1.inOut" }, 0)
      .to(s, { spin: 0.9, duration: 18, ease: "power1.inOut" }, 0)
      .to(s, { align: 1, duration: 16, ease: "power2.inOut" }, 3)
      .to(s, { cloudAmt: 0.4, regionClear: 0.88, duration: 9, ease: "sine.inOut" }, 10)
      .to(s, { reticle: 1, duration: 3, ease: "power1.out" }, 18)
      .to(s, { reticle: 0, duration: 3, ease: "power1.in" }, 27)
      // Scene 02 — the gavel: block rises, gavel settles, a held breath, then the strike
      .to(s, { cam: 4, upMix: 1, duration: 7, ease: "sine.inOut" }, 23)
      .to(s, { blockIn: 1, duration: 5, ease: "power3.out" }, 24)
      .to(s, { gavelIn: 1, duration: 4.5, ease: "power2.out" }, 26)
      .to(s, { windup: 1, duration: 2, ease: "sine.inOut" }, 30.2)
      .to(s, { swing: 1, duration: I - 32.2, ease: "power3.in" }, 32.2)
      .to(s, { gavelOut: 1, duration: 5.5, ease: "power2.inOut" }, I + 1.4)
      // Scene 03 — the flags unfold out of the strike in one continuous dolly
      .to(s, { cam: 5, duration: 11, ease: "sine.inOut" }, I + 0.3)
      .to(s, { ringIn: 1, duration: 11, ease: "sine.inOut" }, I + 0.6)
      .to(s, { ringSpin: 1.2, duration: 26, ease: "sine.inOut" }, I + 0.6)
      // Scene 04 — the book rises, turns to the reader and opens
      .to(s, { cam: 6, duration: 8, ease: "sine.inOut" }, 46)
      .to(s, { bookIn: 1, duration: 10, ease: "power2.inOut" }, 46)
      .to(s, { ringOut: 1, duration: 8, ease: "power2.in" }, 48)
      .to(s, { earthDim: 0.3, duration: 9, ease: "sine.inOut" }, 49)
      .to(s, { bookTurn: 1, duration: 8, ease: "power2.inOut" }, 50)
      .to(s, { cover: 1, duration: 7, ease: "none" }, 57.5)
      .to(s, { leaf1: 1, duration: 5, ease: "none" }, 61)
      .to(s, { leaf2: 1, duration: 5, ease: "none" }, 63)
      // Scene 05 — the book becomes the website
      .to(s, { push: 1, duration: T.exit - T.push + 2, ease: "power2.inOut" }, T.push)
      .to(s, { exit: 1, duration: T.end - T.exit, ease: "power1.in" }, T.exit)
      .set({}, {}, T.end);
    this.tl = tl;
  }

  /** Jump the scroll timeline (used when the visitor skips ahead). */
  get timeline() {
    return this.tl;
  }

  impact() {
    const now = this.now();
    this.gavel?.impact(now);
    this.shakeT = now;
    this.flashT = now;
    this.audio.strike(1);
  }

  // ------------------------------------------------------------------ frame
  start() {
    if (this.running || this.disposed) return;
    this.running = true;
    if (this.reduced) { this.renderOnce(); return; }
    this.renderer.setAnimationLoop(() => this.frame());
  }

  stop() {
    this.running = false;
    this.renderer.setAnimationLoop(null);
  }

  renderOnce() {
    if (this.disposed) return;
    this.frame(true);
  }

  private frame(still = false) {
    const t = still ? 0 : this.now();
    const s = this.follow(t, still);
    // the strike lands when the *rendered* gavel meets the block, so sound, shake and shockwave are in sync
    if (!still) {
      if (this.prevSwing < 0.985 && s.swing >= 0.985 && s.gavelIn > 0.5 && s.gavelOut < 0.2) this.impact();
      this.prevSwing = s.swing;
    }
    const cam = this.camera;
    const { a, b, c } = this.tmp;

    // camera along the spline
    const u = THREE.MathUtils.clamp(s.cam / 6, 0, 1);
    this.posCurve.getPoint(u, a);
    this.tgtCurve.getPoint(u, b);
    const up = c.set(0, 1, 0).lerp(new THREE.Vector3(0, 0, 1), s.upMix).normalize();

    // push into the title page
    if (this.book && s.push > 0) {
      const titleW = this.book.spread.localToWorld(this.book.titleLocal.clone());
      const n = new THREE.Vector3(0, 0, 1).applyQuaternion(this.book.group.quaternion);
      const tanH = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
      const aspect = this.width / this.height;
      // whole page fits the viewport exactly (contain), matching the HTML title page
      const dClose = Math.max(2.74 / (2 * tanH), 1.92 / (2 * tanH * aspect));
      const p = s.push;
      a.lerp(titleW.clone().addScaledVector(n, dClose), p);
      b.lerp(titleW, p);
      up.lerp(this.bookFrame.up, p).normalize();
    }
    cam.position.copy(a);
    cam.up.copy(up);
    cam.lookAt(b);

    // impact shake
    if (this.shakeT >= 0) {
      const k = t - this.shakeT;
      if (k > 0.7) this.shakeT = -1;
      else {
        const amp = 0.02 * Math.exp(-k * 6) * Math.sin(k * 38);
        cam.position.x += amp * 0.8;
        cam.position.z += amp * 0.6;
        cam.rotateZ(amp * 0.05);
      }
    }
    let flash = 0;
    if (this.flashT >= 0) {
      const k = t - this.flashT;
      flash = k < 0.04 ? k / 0.04 : Math.exp(-(k - 0.04) * 6);
      if (k > 1) this.flashT = -1;
    }

    SUN.copy(SUN_OPEN).lerp(SUN_PAK, THREE.MathUtils.smoothstep(s.align, 0, 0.85)).normalize();
    this.space.update(t, s.fade, cam.position);
    this.earth?.update(this.reduced ? 0 : t, {
      align: s.align, spin: s.spin, reticle: s.reticle, dim: s.earthDim, cloudAmt: s.cloudAmt, regionClear: s.regionClear,
      pulse: 99,
    });

    // lights follow the active subject
    const subject = s.bookIn > 0.5 && this.book ? this.book.group.position : S_POS;
    const bf = this.bookFrame;
    const right = new THREE.Vector3().crossVectors(bf.dir, bf.up);
    const readL = new THREE.Vector3().copy(bf.dir).multiplyScalar(-1).addScaledVector(bf.up, 0.9).addScaledVector(right, -0.75).normalize();
    const kb = THREE.MathUtils.smoothstep(s.bookIn, 0.35, 0.9);
    const keyDir = SUN.clone().lerp(readL, kb).normalize();
    this.key.intensity = 3.2 - 0.6 * kb;
    this.key.target.position.copy(subject);
    this.key.position.copy(subject).addScaledVector(keyDir, 25);
    this.rim.target.position.copy(subject);
    this.rim.position.copy(subject).add(new THREE.Vector3(6, 14, -4));

    this.gavel?.update(t, { blockIn: s.blockIn, gavelIn: s.gavelIn, windup: s.windup, swing: s.swing, gavelOut: s.gavelOut });
    if (this.gavel) this.gavel.block.visible = s.blockIn > 0.001 && s.bookTurn < 0.99;
    this.ring?.update(t, { ringIn: s.ringIn, ringSpin: s.ringSpin, dim: s.earthDim });
    if (this.ring) {
      this.ring.group.position.z -= 5 * s.ringOut * s.ringOut;
      this.ring.group.visible = s.ringIn > 0.001 && s.ringOut < 0.999;
    }

    if (this.book) {
      const bk = this.book;
      const k = THREE.MathUtils.clamp(s.bookIn, 0, 1);
      bk.group.visible = k > 0.001;
      if (bk.group.visible) {
        const start = S_POS.clone().add(new THREE.Vector3(0, 0, 0.9));
        const ctrl = S_POS.clone().add(new THREE.Vector3(0, 0.5, 6.5));
        const end = this.bookFrame.pos;
        // quadratic bezier rise out of the ring
        const p0 = start.clone().lerp(ctrl, k), p1 = ctrl.clone().lerp(end, k);
        bk.group.position.copy(p0.lerp(p1, k));
        // a faint float while it is held up to the reader, gone before the camera pushes in
        const held = THREE.MathUtils.smoothstep(k, 0.8, 1) * (1 - THREE.MathUtils.smoothstep(s.cover, 0, 0.4));
        bk.group.position.addScaledVector(this.bookFrame.up, Math.sin(t * 0.9) * 0.035 * held);
        const ks = k * k * (3 - 2 * k);
        bk.group.scale.setScalar(0.18 + 0.82 * ks);
        // orientation: from lying on the block to facing the reader, turning as it comes
        const turn = THREE.MathUtils.clamp(s.bookTurn, 0, 1);
        const flat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI * 0.35));
        const spinQ = new THREE.Quaternion().setFromAxisAngle(this.bookFrame.up, (1 - turn) * Math.PI * 0.85);
        const face = this.bookFrame.quat.clone().premultiply(spinQ);
        const tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0).applyQuaternion(this.bookFrame.quat), (1 - turn) * -0.35 + Math.sin(t * 0.7) * 0.012 * held);
        face.premultiply(tilt);
        const m = Math.min(1, turn * 0.6 + ks * 0.4);
        bk.group.quaternion.copy(flat).slerp(face, m * m * (3 - 2 * m));
        bk.setOpen(s.cover, s.leaf1, s.leaf2);
      }
    }

    if (!still && this.bornT < 0) this.bornT = t;
    const born = still ? 1 : THREE.MathUtils.smootherstep(t - this.bornT, 0, 1.8);
    this.grade.uniforms.uFade.value = s.fade * born;
    this.grade.uniforms.uFlash.value = 0; // no full-frame flash on impact
    void flash;
    this.grade.uniforms.uTime.value = t;
    this.composer.render();
  }

  /**
   * Critically damped follow of the scrubbed state. Wheel and trackpad input arrive in uneven
   * steps; this removes the residual jerk so camera, gavel and pages always move with continuous
   * velocity, and lets a fast skip glide instead of jumping.
   */
  private follow(t: number, still: boolean): State {
    const src = this.state, x = this.vis, v = this.vel;
    const keys = Object.keys(src) as Key[];
    if (still || this.reduced || this.lastFrame < 0) {
      for (const k of keys) { x[k] = src[k]; v[k] = 0; }
      this.lastFrame = t;
      return x;
    }
    const dt = Math.min(0.1, Math.max(0, t - this.lastFrame));
    this.lastFrame = t;
    const w = FOLLOW, e = Math.exp(-w * dt);
    for (const k of keys) {
      const change = x[k] - src[k];
      if (Math.abs(change) < 1e-5 && Math.abs(v[k]) < 1e-5) { x[k] = src[k]; v[k] = 0; continue; }
      const tmp = (v[k] + w * change) * dt;
      v[k] = (v[k] - w * tmp) * e;
      x[k] = src[k] + (change + tmp) * e;
    }
    return x;
  }

  // ------------------------------------------------------------------ housekeeping
  resize() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.width = w;
    this.height = h;
    const dpr = Math.min(window.devicePixelRatio || 1, this.q.maxDpr);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(w, h);
    this.bloom?.setSize(Math.floor((w * dpr) / 2), Math.floor((h * dpr) / 2));
    this.grade.uniforms.uRes.value.set(w * dpr, h * dpr);
    const aspect = w / h;
    this.camera.aspect = aspect;
    this.camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(15)) * Math.max(1, 0.8 / aspect)));
    this.camera.updateProjectionMatrix();
    this.space.setDpr(dpr);
    this.buildCameraPath();
    if (this.reduced || !this.running) this.renderOnce();
  }

  dispose() {
    this.disposed = true;
    this.stop();
    this.tl?.scrollTrigger?.kill();
    this.tl?.kill();
    disposeObject(this.scene);
    this.composer.dispose();
    this.renderer.dispose();
    this.audio.dispose();
  }
}
