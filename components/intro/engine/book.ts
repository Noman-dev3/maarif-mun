import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { brassMaterial, type PbrSet } from "./materials";
import { TITLE, TONES } from "@/lib/titleLayout";

export const BOOK = { W: 2.0, H: 2.8, coverT: 0.07, blockT: 0.42 };
const ZT = BOOK.blockT / 2; // block top (0.21)
const LEAF_W = 1.9, LEAF_H = 2.72, LEAF_SEG = 28;

export const FONTS = {
  display: '"Libre Caslon Display", "Times New Roman", serif',
  text: '"Libre Caslon Text", "Times New Roman", serif',
  sans: '"Instrument Sans Variable", "Helvetica Neue", Arial, sans-serif',
};
const INK = "#10203d";
const BRONZE = "#8a6a44";
export const PAPER = "#f1eee6";

// ------------------------------------------------------------------ canvas helpers
function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!] as const;
}

function paper(g: CanvasRenderingContext2D, w: number, h: number, tone = PAPER) {
  g.fillStyle = tone;
  g.fillRect(0, 0, w, h);
  const img = g.getImageData(0, 0, w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const n = (Math.random() - 0.5) * 9;
      const ex = Math.min(x, w - x) / w, ey = Math.min(y, h - y) / h;
      const edge = Math.max(0, 0.06 - Math.min(ex, ey)) * 160; // subtle foxing toward edges
      d[i] += n - edge;
      d[i + 1] += n - edge * 1.05;
      d[i + 2] += n * 0.8 - edge * 1.3;
    }
  }
  g.putImageData(img, 0, 0);
  // faint fibres
  g.globalAlpha = 0.05;
  g.strokeStyle = "#6b5a45";
  for (let i = 0; i < 260; i++) {
    const x = Math.random() * w, y = Math.random() * h, l = 6 + Math.random() * 18, a = Math.random() * Math.PI;
    g.lineWidth = 0.6;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  g.globalAlpha = 1;
}

function spaced(g: CanvasRenderingContext2D, text: string, x: number, y: number, spacing: number) {
  // centred letter-spaced text
  const chars = [...text];
  const widths = chars.map((c) => g.measureText(c).width);
  const total = widths.reduce((a, b) => a + b, 0) + spacing * (chars.length - 1);
  let cx = x - total / 2;
  const align = g.textAlign;
  g.textAlign = "left";
  chars.forEach((c, i) => {
    g.fillText(c, cx, y);
    cx += widths[i] + spacing;
  });
  g.textAlign = align;
}

/** Draws the Maarif knot (extracted from the official logo) tinted to a colour. */
export function drawKnot(g: CanvasRenderingContext2D, img: CanvasImageSource, cx: number, cy: number, size: number, color: string) {
  const [c, cg] = canvas(Math.ceil(size), Math.ceil(size));
  cg.drawImage(img, 0, 0, size, size);
  cg.globalCompositeOperation = "source-in";
  cg.fillStyle = color;
  cg.fillRect(0, 0, size, size);
  g.drawImage(c, cx - size / 2, cy - size / 2);
}

function rule(g: CanvasRenderingContext2D, cx: number, y: number, w: number, color: string, lw: number) {
  g.save();
  g.strokeStyle = color; g.fillStyle = color; g.lineWidth = lw;
  g.beginPath(); g.moveTo(cx - w / 2, y); g.lineTo(cx - 14, y); g.moveTo(cx + 14, y); g.lineTo(cx + w / 2, y); g.stroke();
  g.beginPath(); g.moveTo(cx, y - 7); g.lineTo(cx + 7, y); g.lineTo(cx, y + 7); g.lineTo(cx - 7, y); g.closePath(); g.fill();
  g.restore();
}

/** Converts a greyscale height canvas into a tangent-space normal map. */
function heightToNormal(src: HTMLCanvasElement, strength: number) {
  const w = src.width, h = src.height;
  const sd = src.getContext("2d")!.getImageData(0, 0, w, h).data;
  const [c, g] = canvas(w, h);
  const out = g.createImageData(w, h);
  const H = (x: number, y: number) => sd[((Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))) * 4) + 3] / 255;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (H(x + 1, y) - H(x - 1, y)) * strength;
      const dy = (H(x, y + 1) - H(x, y - 1)) * strength;
      const l = Math.hypot(dx, dy, 1);
      const i = (y * w + x) * 4;
      out.data[i] = ((-dx / l) * 0.5 + 0.5) * 255;
      out.data[i + 1] = ((dy / l) * 0.5 + 0.5) * 255;
      out.data[i + 2] = ((1 / l) * 0.5 + 0.5) * 255;
      out.data[i + 3] = 255;
    }
  }
  g.putImageData(out, 0, 0);
  return c;
}

function blur(src: HTMLCanvasElement, px: number) {
  const [c, g] = canvas(src.width, src.height);
  g.filter = `blur(${px}px)`;
  g.drawImage(src, 0, 0);
  return c;
}

function tex(c: HTMLCanvasElement, srgb: boolean, aniso = 8) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = aniso;
  return t;
}

// ------------------------------------------------------------------ page designs
function titlePage(w: number, h: number, knot: CanvasImageSource) {
  const [c, g] = canvas(w, h);
  paper(g, w, h);
  const u = w / 1000;
  g.strokeStyle = TONES.bronze;
  for (const f of TITLE.frames) { g.lineWidth = f.width * u; g.strokeRect(f.inset * u, f.inset * u, w - 2 * f.inset * u, h - 2 * f.inset * u); }
  drawKnot(g, knot, w / 2, TITLE.knot.cy * u, TITLE.knot.size * u, TONES.bronze);
  rule(g, w / 2, TITLE.rule.y * u, TITLE.rule.half * 2 * u, TONES.bronze, 1.2 * u);
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  for (const l of TITLE.lines) {
    g.fillStyle = TONES[l.tone];
    g.font = l.font === "display" ? `400 ${l.size * u}px ${FONTS.display}` : l.font === "italic" ? `italic 400 ${l.size * u}px ${FONTS.text}` : `600 ${l.size * u}px ${FONTS.sans}`;
    if (l.track) spaced(g, l.text, w / 2, l.y * u, l.track * u); else g.fillText(l.text, w / 2, l.y * u);
  }
  return c;
}

function contentsPage(w: number, h: number) {
  const [c, g] = canvas(w, h);
  paper(g, w, h);
  const u = w / 1000;
  g.textAlign = "center";
  g.fillStyle = INK;
  g.font = `italic 400 ${54 * u}px ${FONTS.text}`;
  g.fillText("Contents", w / 2, 300 * u);
  rule(g, w / 2, 350 * u, 160 * u, BRONZE, 1.2 * u);
  const items = ["About the Conference", "Committees", "Schedule", "Secretariat", "Registration"];
  const roman = ["I", "II", "III", "IV", "V"];
  items.forEach((t, i) => {
    const y = (480 + i * 92) * u;
    g.textAlign = "left";
    g.fillStyle = BRONZE;
    g.font = `600 ${16 * u}px ${FONTS.sans}`;
    g.fillText(roman[i], 160 * u, y);
    g.fillStyle = INK;
    g.font = `400 ${32 * u}px ${FONTS.text}`;
    g.fillText(t, 230 * u, y);
    const tw = g.measureText(t).width;
    g.fillStyle = "#b5a58c";
    for (let x = 230 * u + tw + 20 * u; x < 800 * u; x += 14 * u) g.fillRect(x, y - 3 * u, 2.5 * u, 2.5 * u);
    g.textAlign = "right";
    g.fillStyle = INK;
    g.font = `400 ${26 * u}px ${FONTS.text}`;
    g.fillText(String(i + 1), 840 * u, y);
  });
  g.textAlign = "center";
  g.fillStyle = BRONZE;
  g.font = `400 ${22 * u}px ${FONTS.text}`;
  g.fillText("— ii —", w / 2, h - 120 * u);
  return c;
}

function simplePage(w: number, h: number, draw: (g: CanvasRenderingContext2D, u: number) => void) {
  const [c, g] = canvas(w, h);
  paper(g, w, h);
  draw(g, w / 1000);
  return c;
}

function endpaper(w: number, h: number) {
  const [c, g] = canvas(w, h);
  g.fillStyle = "#e3d8c3";
  g.fillRect(0, 0, w, h);
  const step = w / 7;
  g.strokeStyle = "rgba(120,88,52,0.55)";
  g.lineWidth = w / 900;
  for (let y = -step; y < h + step; y += step) {
    for (let x = -step; x < w + step; x += step) {
      const cx = x + ((Math.round(y / step) % 2) * step) / 2;
      const s = step * 0.34;
      for (const rot of [0, Math.PI / 4]) {
        g.beginPath();
        for (let k = 0; k < 4; k++) {
          const a = rot + (k / 4) * Math.PI * 2 + Math.PI / 4;
          const px = cx + Math.cos(a) * s, py = y + Math.sin(a) * s;
          if (k === 0) g.moveTo(px, py); else g.lineTo(px, py);
        }
        g.closePath(); g.stroke();
      }
    }
  }
  paperNoiseOnly(g, w, h);
  return c;
}

function paperNoiseOnly(g: CanvasRenderingContext2D, w: number, h: number) {
  const img = g.getImageData(0, 0, w, h);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 8;
    img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
}

function edgeStripes(w: number, h: number, vertical: boolean) {
  const [c, g] = canvas(w, h);
  g.fillStyle = "#e6dcc6";
  g.fillRect(0, 0, w, h);
  const n = vertical ? w : h;
  for (let i = 0; i < n; i += 1) {
    if (Math.random() < 0.55) continue;
    const v = 150 + Math.random() * 70;
    g.fillStyle = `rgba(${v},${v - 14},${v - 34},${0.2 + Math.random() * 0.35})`;
    if (vertical) g.fillRect(i, 0, 1, h); else g.fillRect(0, i, w, 1);
  }
  // slight soiling toward the outer surfaces
  const gr = vertical ? g.createLinearGradient(0, 0, w, 0) : g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, "rgba(90,70,40,0.18)");
  gr.addColorStop(0.15, "rgba(90,70,40,0)");
  gr.addColorStop(0.85, "rgba(90,70,40,0)");
  gr.addColorStop(1, "rgba(90,70,40,0.18)");
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
  return c;
}

/** Cover tooling: blind-debossed frames, stitching, and a separate gold-foil layer. */
function coverArt(w: number, h: number, front: boolean, knot?: CanvasImageSource) {
  const u = w / 1000;
  // height/alpha masks: alpha channel = depth of deboss (1 = pressed)
  const [deb, dg] = canvas(w, h);
  const [col, cg] = canvas(w, h);
  const [foil, fg] = canvas(w, h);
  dg.strokeStyle = "rgba(0,0,0,1)";
  const frame = (inset: number, lw: number) => { dg.lineWidth = lw * u; dg.strokeRect(inset * u, inset * u, w - inset * 2 * u, h - inset * 2 * u); };
  frame(62, 6); frame(84, 2.5);
  // corner fleurons
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const cx = sx > 0 ? 84 * u : w - 84 * u, cy = sy > 0 ? 84 * u : h - 84 * u;
    dg.lineWidth = 2.5 * u;
    dg.beginPath(); dg.arc(cx, cy, 46 * u, sy > 0 ? (sx > 0 ? 0 : Math.PI / 2) : (sx > 0 ? -Math.PI / 2 : Math.PI), sy > 0 ? (sx > 0 ? Math.PI / 2 : Math.PI) : (sx > 0 ? 0 : -Math.PI / 2)); dg.stroke();
    dg.beginPath(); dg.arc(cx + sx * 22 * u, cy + sy * 22 * u, 7 * u, 0, Math.PI * 2); dg.fill();
  }
  if (front) {
    dg.lineWidth = 3 * u;
    dg.beginPath(); dg.arc(w / 2, h * 0.36, 205 * u, 0, Math.PI * 2); dg.stroke();
    dg.lineWidth = 1.5 * u;
    dg.beginPath(); dg.arc(w / 2, h * 0.36, 222 * u, 0, Math.PI * 2); dg.stroke();
  }
  // stitching: short dashes just inside the edge
  cg.fillStyle = "rgba(0,0,0,0)";
  cg.clearRect(0, 0, w, h);
  const st = 24 * u;
  cg.lineCap = "round";
  const stitchLine = (x0: number, y0: number, x1: number, y1: number) => {
    const len = Math.hypot(x1 - x0, y1 - y0); const n = Math.floor(len / (st * 1.6));
    for (let i = 0; i < n; i++) {
      const t0 = (i * st * 1.6) / len, t1 = t0 + st / len;
      cg.strokeStyle = "rgba(176,138,92,1)"; cg.lineWidth = 4.2 * u;
      cg.beginPath(); cg.moveTo(x0 + (x1 - x0) * t0, y0 + (y1 - y0) * t0); cg.lineTo(x0 + (x1 - x0) * t1, y0 + (y1 - y0) * t1); cg.stroke();
    }
  };
  const si = 30 * u;
  stitchLine(si, si, w - si, si); stitchLine(w - si, si, w - si, h - si); stitchLine(w - si, h - si, si, h - si); stitchLine(si, h - si, si, si);
  // colour layer: debossed lines darkened, stitches on top
  const [ov, og] = canvas(w, h);
  og.drawImage(deb, 0, 0);
  og.globalCompositeOperation = "source-in";
  og.fillStyle = "rgba(28,16,9,0.85)";
  og.fillRect(0, 0, w, h);
  og.globalCompositeOperation = "source-over";
  og.drawImage(col, 0, 0);
  // relief height: deboss pressed down (inverse), stitches raised
  const [hgt, hg] = canvas(w, h);
  hg.drawImage(blur(deb, 2.2 * u), 0, 0);
  const hn = heightToNormal(hgt, -5);
  const [sh, shg] = canvas(w, h);
  shg.drawImage(blur(col, 1.2 * u), 0, 0);
  const sn = heightToNormal(sh, 6);
  // combine both normal maps (stitches override)
  const [nm, ng] = canvas(w, h);
  ng.drawImage(hn, 0, 0);
  const smask = document.createElement("canvas"); smask.width = w; smask.height = h;
  const smg = smask.getContext("2d")!;
  smg.drawImage(col, 0, 0); smg.globalCompositeOperation = "source-in"; smg.drawImage(sn, 0, 0);
  ng.drawImage(smask, 0, 0);

  if (front) {
    fg.fillStyle = "#000";
    if (knot) drawKnot(fg, knot, w / 2, h * 0.36, 270 * u, "#000");
    fg.textAlign = "center";
    fg.font = `400 ${100 * u}px ${FONTS.display}`;
    spaced(fg, "MAARIF MUN", w / 2, h * 0.64, 6 * u);
    fg.font = `600 ${27 * u}px ${FONTS.sans}`;
    spaced(fg, "MODEL UNITED NATIONS", w / 2, h * 0.64 + 64 * u, 12 * u);
    rule(fg, w / 2, h * 0.64 + 120 * u, 260 * u, "#000", 2 * u);
    fg.font = `600 ${17 * u}px ${FONTS.sans}`;
    spaced(fg, "2ND EDITION · 2027", w / 2, h - 150 * u, 8 * u);
  }
  const foilN = heightToNormal(blur(foil, 1.4 * u), 3);
  return { ov, nm, foil, foilN };
}

// ------------------------------------------------------------------ the book
export class Book {
  readonly group = new THREE.Group(); // positioned by the engine
  readonly spread = new THREE.Group(); // recentres the spread as the book opens
  readonly coverPivot = new THREE.Group();
  readonly titleLocal = new THREE.Vector3(0.02, 0, ZT); // title page centre (spread space)
  private leaves: { geo: THREE.PlaneGeometry; mesh: THREE.Mesh; z: number }[] = [];

  constructor(leather: PbrSet, env: THREE.Texture, maxAniso: number, knot: CanvasImageSource) {
    const leatherMat = (rep: number) => {
      const v = (t: THREE.Texture) => { const c = t.clone(); c.wrapS = c.wrapT = THREE.RepeatWrapping; c.repeat.set(rep, rep * 1.4); c.needsUpdate = true; return c; };
      return new THREE.MeshPhysicalMaterial({
        map: v(leather.albedo), normalMap: v(leather.normal), roughnessMap: v(leather.rough),
        color: new THREE.Color(0.62, 0.5, 0.44), normalScale: new THREE.Vector2(1.1, 1.1),
        roughness: 0.9, sheen: 0.35, sheenRoughness: 0.5, sheenColor: new THREE.Color(0.45, 0.32, 0.24),
        clearcoat: 0.18, clearcoatRoughness: 0.55, envMap: env, envMapIntensity: 0.75,
      });
    };
    const coverMat = leatherMat(1.25);
    const W = BOOK.W, H = BOOK.H, CT = BOOK.coverT;

    // covers
    const coverGeo = new RoundedBoxGeometry(W, H, CT, 4, 0.02);
    const back = new THREE.Mesh(coverGeo, coverMat);
    back.position.set(0, 0, -ZT - CT / 2);
    const front = new THREE.Mesh(coverGeo, coverMat);
    front.position.set(W / 2, 0, CT / 2);
    this.coverPivot.position.set(-W / 2, 0, ZT);
    this.coverPivot.add(front);

    // cover tooling overlays
    const cw = 1024, ch = Math.round(1024 * (H / W));
    const fa = coverArt(cw, ch, true, knot);
    const ba = coverArt(cw, ch, false);
    const overlay = (art: ReturnType<typeof coverArt>, withFoil: boolean) => {
      const g = new THREE.Group();
      const pg = new THREE.PlaneGeometry(W - 0.035, H - 0.035);
      const ovTex = tex(art.ov, true, maxAniso);
      const tool = new THREE.Mesh(pg, new THREE.MeshPhysicalMaterial({
        map: ovTex, transparent: true, normalMap: tex(art.nm, false, maxAniso), normalScale: new THREE.Vector2(1, 1),
        roughness: 0.6, sheen: 0.3, sheenColor: new THREE.Color(0.5, 0.36, 0.25), envMap: env, envMapIntensity: 0.6,
        polygonOffset: true, polygonOffsetFactor: -1, depthWrite: false,
      }));
      // relief across the whole face so pressed lines catch light even where they are not darkened
      const relief = new THREE.Mesh(pg, new THREE.MeshPhysicalMaterial({
        color: 0x000000, transparent: true, opacity: 0.0001, normalMap: tex(art.nm, false, maxAniso),
      }));
      relief.visible = false;
      g.add(tool, relief);
      if (withFoil) {
        const foil = new THREE.Mesh(pg, new THREE.MeshPhysicalMaterial({
          color: new THREE.Color("#d2ad6b"), metalness: 1, roughness: 0.3, alphaMap: tex(art.foil, false, maxAniso), alphaTest: 0.35,
          normalMap: tex(art.foilN, false, maxAniso), normalScale: new THREE.Vector2(0.8, 0.8), envMap: env, envMapIntensity: 1.3,
          polygonOffset: true, polygonOffsetFactor: -2,
        }));
        // alphaMap reads the green channel; the foil canvas is black on transparent, so remap
        foil.material.alphaMap = tex(alphaToGreen(art.foil), false, maxAniso);
        g.add(foil);
      }
      return g;
    };
    const frontTool = overlay(fa, true);
    frontTool.position.set(W / 2, 0, CT + 0.0008);
    this.coverPivot.add(frontTool);
    const backTool = overlay(ba, false);
    backTool.rotation.y = Math.PI;
    backTool.position.set(0, 0, -ZT - CT - 0.0008);

    // endpaper (inside of front cover)
    const ep = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.06, H - 0.06), new THREE.MeshStandardMaterial({ map: tex(endpaper(900, 1260), true, maxAniso), roughness: 0.92 }));
    ep.rotation.y = Math.PI;
    ep.position.set(W / 2, 0, -0.0006);
    this.coverPivot.add(ep);

    // spine: elliptical shell with raised bands
    const spineShape = (ao: number, ro: number, ai: number, ri: number) => {
      const s = new THREE.Shape();
      const N = 40;
      for (let i = 0; i <= N; i++) { const p = -Math.PI / 2 + (i / N) * Math.PI; const x = -ao * Math.cos(p), y = ro * Math.sin(p); if (i === 0) s.moveTo(x, y); else s.lineTo(x, y); }
      for (let i = N; i >= 0; i--) { const p = -Math.PI / 2 + (i / N) * Math.PI; s.lineTo(-ai * Math.cos(p), ri * Math.sin(p)); }
      s.closePath();
      return s;
    };
    const spineGeo = new THREE.ExtrudeGeometry(spineShape(0.12, ZT + CT, 0.04, ZT), { depth: H, bevelEnabled: false, curveSegments: 40 });
    spineGeo.rotateX(-Math.PI / 2);
    spineGeo.translate(-W / 2, -H / 2, 0);
    const spine = new THREE.Mesh(spineGeo, leatherMat(0.35));
    const bandGeo = new THREE.ExtrudeGeometry(spineShape(0.138, ZT + CT + 0.012, 0.06, ZT), { depth: 0.07, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 3, curveSegments: 40 });
    bandGeo.rotateX(-Math.PI / 2);
    const bands = [-0.9, -0.3, 0.3, 0.9].map((y) => {
      const b = new THREE.Mesh(bandGeo, coverMat);
      b.position.set(-W / 2, y - 0.035, 0);
      return b;
    });
    const spineFoil = brassMaterial(env);
    const spineRules = [-1.2, 1.2].map((y) => {
      const r = new THREE.Mesh(new THREE.TorusGeometry(1, 0.004, 6, 48, Math.PI), spineFoil);
      r.scale.set(0.12, ZT + CT + 0.001, 1);
      r.rotation.set(Math.PI / 2, 0, Math.PI / 2);
      r.position.set(-W / 2, y, 0);
      return r;
    });

    // page block
    const vs = tex(edgeStripes(256, 64, false), true, maxAniso);
    const hs = tex(edgeStripes(64, 256, true), true, maxAniso);
    const vsY = tex(edgeStripes(512, 64, false), true, maxAniso);
    const titleTex = tex(titlePage(1400, Math.round(1400 * (2.74 / 1.92)), knot), true, maxAniso);
    const plain = new THREE.MeshStandardMaterial({ color: "#e8dfcc", roughness: 0.95 });
    const edge = (t: THREE.Texture) => new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 });
    const block = new THREE.Mesh(new THREE.BoxGeometry(1.92, 2.74, BOOK.blockT, 1, 1, 1), [
      edge(hs), plain, edge(vsY), edge(vsY), new THREE.MeshStandardMaterial({ map: titleTex, roughness: 0.9 }), plain,
    ]);
    block.position.set(0.02, 0, 0);
    void vs;

    // flyleaves (bendable, two-sided)
    const pw = 900, ph = Math.round(900 * (LEAF_H / LEAF_W));
    const leafArt: [HTMLCanvasElement, HTMLCanvasElement][] = [
      [
        simplePage(pw, ph, (g, u) => { g.textAlign = "center"; g.fillStyle = BRONZE; g.font = `italic 400 ${22 * u}px ${FONTS.text}`; g.fillText("International Qualifications Section", pw / 2, ph - 260 * u); g.font = `600 ${13 * u}px ${FONTS.sans}`; spaced(g, "PAK-TURK MAARIF · HAYATABAD", pw / 2, ph - 225 * u, 4 * u); }),
        simplePage(pw, ph, (g, u) => { g.textAlign = "center"; g.fillStyle = "#4a3b2c"; g.font = `italic 400 ${36 * u}px ${FONTS.text}`; g.fillText("Diplomacy,", pw / 2, ph * 0.42); g.fillText("in session.", pw / 2, ph * 0.42 + 52 * u); rule(g, pw / 2, ph * 0.42 + 170 * u, 120 * u, BRONZE, 1.2 * u); }),
      ],
      [
        simplePage(pw, ph, (g, u) => { g.textAlign = "center"; g.fillStyle = INK; g.font = `400 ${44 * u}px ${FONTS.display}`; spaced(g, "MAARIF MUN", pw / 2, ph * 0.36, 6 * u); g.font = `600 ${15 * u}px ${FONTS.sans}`; g.fillStyle = BRONZE; spaced(g, "2ND EDITION", pw / 2, ph * 0.36 + 44 * u, 6 * u); rule(g, pw / 2, ph * 0.36 + 90 * u, 120 * u, BRONZE, 1.2 * u); }),
        contentsPage(pw, ph),
      ],
    ];
    leafArt.forEach(([f, b], i) => {
      const geo = new THREE.PlaneGeometry(LEAF_W, LEAF_H, LEAF_SEG, 1);
      geo.translate(LEAF_W / 2, 0, 0);
      const count = geo.index!.count;
      geo.clearGroups();
      geo.addGroup(0, count, 0);
      geo.addGroup(0, count, 1);
      const bt = tex(b, true, maxAniso);
      bt.wrapS = THREE.RepeatWrapping; bt.repeat.x = -1; bt.offset.x = 1;
      const mesh = new THREE.Mesh(geo, [
        new THREE.MeshStandardMaterial({ map: tex(f, true, maxAniso), roughness: 0.92, side: THREE.FrontSide }),
        new THREE.MeshStandardMaterial({ map: bt, roughness: 0.92, side: THREE.BackSide }),
      ]);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const z = ZT + 0.0012 + i * 0.0012;
      mesh.position.set(-W / 2 + 0.06, 0, 0);
      this.leaves.push({ geo, mesh, z });
      this.spread.add(mesh);
    });

    this.spread.add(back, backTool, spine, ...bands, ...spineRules, block, this.coverPivot);
    this.spread.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    frontTool.traverse((o) => { o.castShadow = false; });
    backTool.traverse((o) => { o.castShadow = false; });
    this.group.add(this.spread);
    this.setOpen(0, 0, 0);
  }

  /** @param cover 0..1 cover opening, @param l1/l2 0..1 leaf turns. */
  setOpen(cover: number, l1: number, l2: number) {
    // a board lifts slowly, gathers speed past the vertical, then lays itself down softly
    this.coverPivot.rotation.y = -Math.PI * 0.995 * fall(cover);
    const shift = BOOK.W / 2 * smooth(cover);
    this.spread.position.x = shift;
    [l1, l2].forEach((p, i) => this.bendLeaf(i, p));
  }

  private bendLeaf(i: number, p: number) {
    const { geo, z } = this.leaves[i];
    const f = fall(p);
    const theta = Math.PI * 0.993 * f;
    // paper trails its spine: more curl while lifting, flattening as it lands
    const curl = (-1.55 * Math.sin(theta) * (1 - 0.3 * f)) / LEAF_W;
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const nor = geo.attributes.normal as THREE.BufferAttribute;
    const cols = LEAF_SEG + 1;
    const ds = LEAF_W / LEAF_SEG;
    let x = 0, zz = z;
    const xs: number[] = [0], zs: number[] = [z], phis: number[] = [theta];
    for (let c = 1; c < cols; c++) {
      const sMid = (c - 0.5) * ds;
      const phi = theta + curl * sMid;
      x += Math.cos(phi) * ds;
      zz += Math.sin(phi) * ds;
      xs.push(x); zs.push(zz); phis.push(theta + curl * c * ds);
    }
    for (let v = 0; v < pos.count; v++) {
      const c = v % cols;
      pos.setX(v, xs[c]);
      pos.setZ(v, zs[c]);
      nor.setXYZ(v, -Math.sin(phis[c]), 0, Math.cos(phis[c]));
    }
    pos.needsUpdate = true;
    nor.needsUpdate = true;
    geo.computeBoundingSphere();
  }
}

/** Turning-page ease: slow peel off the stack, quicker through the vertical, cushioned landing. */
function fall(x: number) {
  const t = Math.min(Math.max(x, 0), 1);
  return t < 0.5 ? 0.5 * Math.pow(2 * t, 2.2) : 1 - 0.5 * Math.pow(2 * (1 - t), 2.6);
}

function smooth(x: number) {
  const t = Math.min(Math.max(x, 0), 1);
  return t * t * (3 - 2 * t);
}

function alphaToGreen(src: HTMLCanvasElement) {
  const [c, g] = canvas(src.width, src.height);
  g.fillStyle = "#000";
  g.fillRect(0, 0, c.width, c.height);
  const s = src.getContext("2d")!.getImageData(0, 0, c.width, c.height);
  const o = g.getImageData(0, 0, c.width, c.height);
  for (let i = 0; i < s.data.length; i += 4) { const a = s.data[i + 3]; o.data[i] = o.data[i + 1] = o.data[i + 2] = a; }
  g.putImageData(o, 0, 0);
  return c;
}
