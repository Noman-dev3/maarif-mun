import * as THREE from "three";
import type { Quality } from "./quality";

export const EARTH_R = 10;
export const ATMO_R = 10.62;

/** The venue: Hayatabad, Peshawar. */
export const VENUE = { lat: 34.0151, lon: 71.5249 };
/** High-resolution Sentinel-2 patch bounds (must match scripts/region.py). */
export const REGION = { lon0: 58, lon1: 86, lat0: 22, lat1: 46 };

/** Unit vector for lat/lon in the local frame of THREE.SphereGeometry's UV layout. */
export function latLonToLocal(lat: number, lon: number) {
  const phi = THREE.MathUtils.degToRad(lon + 180);
  const theta = THREE.MathUtils.degToRad(90 - lat);
  return new THREE.Vector3(-Math.cos(phi) * Math.sin(theta), Math.cos(theta), Math.sin(phi) * Math.sin(theta));
}

/** Rotation that puts (lat, lon) at +Z (facing the camera) with geographic north up. */
export function alignQuaternion(lat: number, lon: number) {
  const d = latLonToLocal(lat, lon);
  const az = Math.atan2(d.x, d.z);
  const qY = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -az);
  const qX = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), THREE.MathUtils.degToRad(lat));
  return new THREE.Quaternion().multiplyQuaternions(qX, qY);
}

const surfaceVert = /* glsl */ `
varying vec2 vUv; varying vec3 vN; varying vec3 vP;
void main(){
  vUv = uv;
  vN = normalize(mat3(modelMatrix) * normal);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vP = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const surfaceFrag = /* glsl */ `
uniform sampler2D uDay, uNight, uClouds, uBR, uDetail, uHeight;
uniform vec3 uSun, uAxis, uPak;
uniform vec4 uRegion;
uniform vec2 uTexel, uDetailTexel;
uniform float uDetailOn, uCloudOffset, uCloudAmt, uDim, uReticle, uTime, uPulse;
varying vec2 vUv; varying vec3 vN; varying vec3 vP;

float regionMask(vec2 uv){
  vec2 r = (uv - uRegion.xy) / (uRegion.zw - uRegion.xy);
  vec2 e = smoothstep(0.0, 0.14, r) * smoothstep(1.0, 0.86, r);
  return e.x * e.y;
}

void main(){
  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vP);
  vec3 L = normalize(uSun);
  vec3 T = normalize(cross(uAxis, N));
  vec3 B = cross(N, T);
  vec2 uv = vUv;

  vec3 day = texture2D(uDay, uv).rgb;
  vec4 br = texture2D(uBR, uv);
  float rough = br.g;
  float hx = texture2D(uBR, uv + vec2(uTexel.x, 0.0)).r - texture2D(uBR, uv - vec2(uTexel.x, 0.0)).r;
  float hy = texture2D(uBR, uv + vec2(0.0, uTexel.y)).r - texture2D(uBR, uv - vec2(0.0, uTexel.y)).r;
  vec2 grad = vec2(hx, hy) * 0.9;

  float m = regionMask(uv) * uDetailOn;
  if (m > 0.001) {
    vec2 ruv = (uv - uRegion.xy) / (uRegion.zw - uRegion.xy);
    vec3 d = texture2D(uDetail, ruv).rgb;
    d = pow(d, vec3(1.06)) * vec3(1.0, 0.985, 0.95);
    day = mix(day, d, m);
    float dhx = texture2D(uHeight, ruv + vec2(uDetailTexel.x, 0.0)).r - texture2D(uHeight, ruv - vec2(uDetailTexel.x, 0.0)).r;
    float dhy = texture2D(uHeight, ruv + vec2(0.0, uDetailTexel.y)).r - texture2D(uHeight, ruv - vec2(0.0, uDetailTexel.y)).r;
    grad = mix(grad, vec2(dhx, dhy) * 2.4, m);
  }

  vec3 Nb = normalize(N - (grad.x * T + grad.y * B));
  float geo = dot(N, L);
  float ndl = max(dot(Nb, L), 0.0);
  float dayMask = smoothstep(-0.10, 0.22, geo);

  // cloud shadows, cast along the sun direction
  vec2 shadowShift = -vec2(dot(L, T), dot(L, B)) * 0.0018;
  float cs = texture2D(uClouds, uv + vec2(uCloudOffset, 0.0) + shadowShift).r;
  float cloudShadow = 1.0 - 0.55 * smoothstep(0.1, 0.9, cs) * uCloudAmt;

  vec3 col = day * ndl * 1.55 * cloudShadow;
  // terminator warmth (light travelling through more atmosphere)
  col *= mix(vec3(1.0, 0.62, 0.42), vec3(1.0), smoothstep(0.0, 0.35, geo));

  // ocean sun glint
  float ocean = 1.0 - smoothstep(0.25, 0.6, rough);
  vec3 H = normalize(L + V);
  float fres = 0.04 + 0.96 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
  float spec = pow(max(dot(N, H), 0.0), 90.0) * 1.6 + pow(max(dot(N, H), 0.0), 12.0) * 0.08;
  col += vec3(1.0, 0.93, 0.82) * spec * ocean * dayMask * (0.35 + fres) * cloudShadow;

  // city lights on the night side
  vec3 night = texture2D(uNight, uv).rgb;
  col += night * night * (1.0 - smoothstep(-0.18, 0.08, geo)) * 3.0 * vec3(1.0, 0.86, 0.66);

  // geodesic marker around the venue
  if (uReticle > 0.001) {
    float ang = acos(clamp(dot(N, normalize(uPak)), -1.0, 1.0)) * ${EARTH_R.toFixed(1)};
    float w = 0.012 + 0.006 * length(cameraPosition - vP) / 6.0;
    float ring = smoothstep(w, 0.0, abs(ang - 0.62)) * 0.9;
    vec3 Pk = normalize(uPak);
    vec3 Tk = normalize(cross(uAxis, Pk)); vec3 Bk = cross(Pk, Tk);
    vec3 dlt = N - Pk;
    float px = dot(dlt, Tk) * ${EARTH_R.toFixed(1)}, py = dot(dlt, Bk) * ${EARTH_R.toFixed(1)};
    float tick = 0.0;
    tick += smoothstep(w, 0.0, abs(px)) * step(0.68, abs(py)) * step(abs(py), 0.82);
    tick += smoothstep(w, 0.0, abs(py)) * step(0.68, abs(px)) * step(abs(px), 0.82);
    float dot0 = smoothstep(0.045, 0.028, length(vec2(px, py)));
    float pulse = smoothstep(w * 2.0, 0.0, abs(ang - uPulse)) * (1.0 - smoothstep(0.0, 9.0, uPulse));
    col += vec3(0.96, 0.9, 0.78) * (ring + tick * 0.8 + dot0) * uReticle * 1.1;
    col += vec3(1.0, 0.88, 0.7) * pulse * 3.0;
  }

  gl_FragColor = vec4(col * uDim, 1.0);
}`;

const cloudFrag = /* glsl */ `
uniform sampler2D uClouds; uniform vec3 uSun; uniform float uCloudOffset, uCloudAmt, uDim;
uniform vec4 uRegion; uniform float uRegionClear;
varying vec2 vUv; varying vec3 vN; varying vec3 vP;
void main(){
  vec3 N = normalize(vN); vec3 L = normalize(uSun);
  float c = texture2D(uClouds, vUv + vec2(uCloudOffset, 0.0)).r;
  c = smoothstep(0.14, 1.0, c) * 0.92;
  vec2 r = (vUv - uRegion.xy) / (uRegion.zw - uRegion.xy);
  vec2 e = smoothstep(-0.1, 0.25, r) * smoothstep(1.1, 0.75, r);
  c *= 1.0 - uRegionClear * e.x * e.y;
  float ndl = dot(N, L);
  vec3 lit = vec3(0.92) * (max(ndl, 0.0) * 1.35 + 0.002);
  lit *= mix(vec3(1.0, 0.55, 0.36), vec3(1.0), smoothstep(-0.02, 0.32, ndl));
  gl_FragColor = vec4(lit * uDim, c * uCloudAmt);
}`;

const atmoFrag = (steps: number, lsteps: number) => /* glsl */ `
#define STEPS ${steps}
#define LSTEPS ${lsteps}
uniform vec3 uSun; uniform float uR, uRa, uHr, uHm, uSunI, uDim;
uniform vec3 uBR; uniform float uBM;
varying vec3 vP;
const float PI = 3.14159265;
vec2 sph(vec3 ro, vec3 rd, float r){
  float b = dot(ro, rd); float c = dot(ro, ro) - r*r; float h = b*b - c;
  if (h < 0.0) return vec2(1e9, -1e9);
  h = sqrt(h); return vec2(-b - h, -b + h);
}
void main(){
  vec3 L = normalize(uSun);
  vec3 ro = cameraPosition; vec3 rd = normalize(vP - ro);
  vec2 a = sph(ro, rd, uRa); vec2 p = sph(ro, rd, uR);
  float t0 = max(a.x, 0.0); float t1 = a.y;
  if (p.x > 0.0) t1 = min(t1, p.x);
  if (t1 <= t0) discard;
  float ds = (t1 - t0) / float(STEPS);
  vec3 sR = vec3(0.0), sM = vec3(0.0); float oR = 0.0, oM = 0.0;
  for (int i = 0; i < STEPS; i++) {
    vec3 x = ro + rd * (t0 + ds * (float(i) + 0.5));
    float h = length(x) - uR;
    float dR = exp(-h / uHr) * ds, dM = exp(-h / uHm) * ds;
    oR += dR; oM += dM;
    // soft planet shadow (penumbra) instead of a binary test
    float along = dot(x, L);
    float perp = length(x - L * along);
    float sh = along > 0.0 ? 1.0 : smoothstep(uR - 0.08, uR + 0.45, perp);
    if (sh < 0.001) continue;
    vec2 la = sph(x, L, uRa);
    float dl = la.y / float(LSTEPS); float lR = 0.0, lM = 0.0;
    for (int j = 0; j < LSTEPS; j++) {
      float hl = length(x + L * dl * (float(j) + 0.5)) - uR;
      lR += exp(-hl / uHr) * dl; lM += exp(-hl / uHm) * dl;
    }
    vec3 att = exp(-(uBR * (oR + lR) + uBM * 1.1 * (oM + lM)));
    sR += dR * att * sh; sM += dM * att * sh;
  }
  float mu = dot(rd, L);
  float phR = 3.0 / (16.0 * PI) * (1.0 + mu * mu);
  float g = 0.76;
  float phM = 3.0 / (8.0 * PI) * ((1.0 - g*g) * (1.0 + mu*mu)) / ((2.0 + g*g) * pow(1.0 + g*g - 2.0*g*mu, 1.5));
  vec3 col = uSunI * (sR * uBR * phR + sM * uBM * phM);
  vec3 tr = exp(-(uBR * oR + uBM * 1.1 * oM));
  float alpha = 1.0 - dot(tr, vec3(0.3333));
  gl_FragColor = vec4(col * uDim, alpha * 0.6 * uDim);
}`;

export class Earth {
  readonly group = new THREE.Group();
  readonly surface: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  readonly clouds: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  readonly atmosphere: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  readonly alignQ = alignQuaternion(VENUE.lat, VENUE.lon);
  readonly pakLocal = latLonToLocal(VENUE.lat, VENUE.lon);
  private spinQ = new THREE.Quaternion();
  private tmpV = new THREE.Vector3();

  constructor(
    tex: { day: THREE.Texture; night: THREE.Texture; clouds: THREE.Texture; br: THREE.Texture; detail: THREE.Texture; height: THREE.Texture },
    sun: THREE.Vector3,
    q: Quality,
  ) {
    const segs = q.tier === "low" ? 128 : 192;
    const geo = new THREE.SphereGeometry(EARTH_R, segs, segs / 2);
    const region = new THREE.Vector4((REGION.lon0 + 180) / 360, (REGION.lat0 + 90) / 180, (REGION.lon1 + 180) / 360, (REGION.lat1 + 90) / 180);
    const brImg = tex.br.image as { width: number; height: number };
    const hImg = tex.height.image as { width: number; height: number };
    this.surface = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({
        vertexShader: surfaceVert,
        fragmentShader: surfaceFrag,
        uniforms: {
          uDay: { value: tex.day }, uNight: { value: tex.night }, uClouds: { value: tex.clouds }, uBR: { value: tex.br },
          uDetail: { value: tex.detail }, uHeight: { value: tex.height },
          uSun: { value: sun }, uAxis: { value: new THREE.Vector3(0, 1, 0) }, uPak: { value: new THREE.Vector3(0, 0, 1) },
          uRegion: { value: region },
          uTexel: { value: new THREE.Vector2(1 / brImg.width, 1 / brImg.height) },
          uDetailTexel: { value: new THREE.Vector2(1 / hImg.width, 1 / hImg.height) },
          uDetailOn: { value: 1 }, uCloudOffset: { value: 0 }, uCloudAmt: { value: 1 }, uDim: { value: 1 },
          uReticle: { value: 0 }, uTime: { value: 0 }, uPulse: { value: 99 },
        },
      }),
    );
    this.clouds = new THREE.Mesh(
      new THREE.SphereGeometry(EARTH_R * 1.006, segs, segs / 2),
      new THREE.ShaderMaterial({
        vertexShader: surfaceVert,
        fragmentShader: cloudFrag,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uClouds: { value: tex.clouds }, uSun: { value: sun }, uCloudOffset: { value: 0 }, uCloudAmt: { value: 1 }, uDim: { value: 1 },
          uRegion: { value: region }, uRegionClear: { value: 0 },
        },
      }),
    );
    this.atmosphere = new THREE.Mesh(
      new THREE.SphereGeometry(ATMO_R, 128, 64),
      new THREE.ShaderMaterial({
        vertexShader: surfaceVert,
        fragmentShader: atmoFrag(q.atmoSteps, q.atmoLightSteps),
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        uniforms: {
          uSun: { value: sun }, uR: { value: EARTH_R }, uRa: { value: ATMO_R }, uHr: { value: 0.085 }, uHm: { value: 0.022 },
          uSunI: { value: 9 }, uBR: { value: new THREE.Vector3(0.577, 1.344, 3.29) }, uBM: { value: 0.35 }, uDim: { value: 1 },
        },
      }),
    );
    this.surface.renderOrder = 0;
    this.clouds.renderOrder = 1;
    this.atmosphere.renderOrder = 2;
    this.group.add(this.surface, this.clouds);
  }

  /** The atmosphere is world-aligned (it is a sphere), added separately so it never rotates. */
  get objects() {
    return [this.group, this.atmosphere];
  }

  update(t: number, s: { align: number; spin: number; reticle: number; dim: number; cloudAmt: number; regionClear: number; pulse: number }) {
    const tilt = 0.22 * (1 - s.align);
    this.spinQ.setFromEuler(new THREE.Euler(0, -0.9 + s.spin + t * 0.012, tilt, "ZYX"));
    this.group.quaternion.copy(this.spinQ).slerp(this.alignQ, s.align);

    const u = this.surface.material.uniforms;
    (u.uAxis.value as THREE.Vector3).set(0, 1, 0).applyQuaternion(this.group.quaternion);
    (u.uPak.value as THREE.Vector3).copy(this.pakLocal).applyQuaternion(this.group.quaternion);
    const off = t * 0.0012;
    u.uCloudOffset.value = off;
    u.uReticle.value = s.reticle;
    u.uDim.value = s.dim;
    u.uCloudAmt.value = s.cloudAmt;
    u.uTime.value = t;
    u.uPulse.value = s.pulse;
    const cu = this.clouds.material.uniforms;
    cu.uCloudOffset.value = off;
    cu.uDim.value = s.dim;
    cu.uCloudAmt.value = s.cloudAmt;
    cu.uRegionClear.value = s.regionClear;
    this.atmosphere.material.uniforms.uDim.value = s.dim;
  }

  /** World position of Pakistan's centre on the surface. */
  pakistanWorld(target = this.tmpV) {
    return target.copy(this.pakLocal).applyQuaternion(this.group.quaternion).multiplyScalar(EARTH_R);
  }
}
