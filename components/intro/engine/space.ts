import * as THREE from "three";

/**
 * Deep-space backdrop: NASA SVS deep star map (very dimmed, black-crushed) for the Milky Way and
 * distant galaxies, plus a point-star layer for crisp stars with a realistic magnitude distribution.
 */
export class Space {
  readonly group = new THREE.Group();
  private stars: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private sky?: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;

  constructor(count: number, dpr: number) {
    const pos = new Float32Array(count * 3);
    const mag = new Float32Array(count);
    const col = new Float32Array(count * 3);
    const rng = mulberry32(7);
    // galactic plane tilted for composition; stars denser near it
    const plane = new THREE.Vector3(0.35, 1, 0.25).normalize();
    const v = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      for (;;) {
        v.set(rng() * 2 - 1, rng() * 2 - 1, rng() * 2 - 1);
        const l = v.length();
        if (l < 0.05 || l > 1) continue;
        v.divideScalar(l);
        const d = Math.abs(v.dot(plane));
        if (rng() < 0.35 + 0.65 * Math.exp(-d * d * 18)) break;
      }
      v.multiplyScalar(900);
      pos.set([v.x, v.y, v.z], i * 3);
      // power-law magnitudes: many faint, very few bright
      mag[i] = Math.pow(rng(), 7.0);
      const tK = rng();
      const c = tK < 0.12 ? [0.78, 0.85, 1.0] : tK < 0.75 ? [1, 0.97, 0.92] : tK < 0.93 ? [1, 0.88, 0.72] : [1, 0.76, 0.6];
      col.set(c, i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aMag", new THREE.BufferAttribute(mag, 1));
    g.setAttribute("aCol", new THREE.BufferAttribute(col, 3));
    this.stars = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uDpr: { value: dpr }, uTime: { value: 0 }, uFade: { value: 0 } },
        vertexShader: /* glsl */ `
          attribute float aMag; attribute vec3 aCol;
          uniform float uDpr, uTime; varying vec3 vCol; varying float vI;
          void main(){
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * mv;
            float tw = 0.88 + 0.12 * sin(uTime * (0.6 + aMag * 3.0) + position.x * 0.13);
            vI = (0.06 + aMag * 2.4) * tw;
            vCol = aCol;
            gl_PointSize = (1.0 + aMag * 2.6) * uDpr;
          }`,
        fragmentShader: /* glsl */ `
          uniform float uFade; varying vec3 vCol; varying float vI;
          void main(){
            float d = length(gl_PointCoord - 0.5) * 2.0;
            float a = exp(-d * d * 4.0);
            gl_FragColor = vec4(vCol * vI * a * uFade, 1.0);
          }`,
      }),
    );
    this.stars.frustumCulled = false;
    this.group.add(this.stars);
  }

  setSky(tex: THREE.Texture) {
    tex.colorSpace = THREE.SRGBColorSpace;
    this.sky = new THREE.Mesh(
      new THREE.SphereGeometry(950, 64, 32),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: { uMap: { value: tex }, uFade: { value: 0 } },
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: /* glsl */ `
          uniform sampler2D uMap; uniform float uFade; varying vec2 vUv;
          void main(){
            vec3 c = texture2D(uMap, vUv).rgb;
            c = max(c - 0.03, 0.0) * 0.055;   // crush to keep the void predominantly black
            gl_FragColor = vec4(c * uFade, 1.0);
          }`,
      }),
    );
    this.sky.rotation.set(0.5, 2.2, 1.05);
    this.sky.renderOrder = -10;
    this.stars.renderOrder = -9;
    this.group.add(this.sky);
  }

  update(t: number, fade: number, camPos: THREE.Vector3) {
    this.group.position.copy(camPos); // infinitely distant
    this.stars.material.uniforms.uTime.value = t;
    this.stars.material.uniforms.uFade.value = fade;
    if (this.sky) this.sky.material.uniforms.uFade.value = fade;
  }

  setDpr(dpr: number) {
    this.stars.material.uniforms.uDpr.value = dpr;
  }
}

export function mulberry32(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
