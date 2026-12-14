import * as THREE from "three";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";

export const BASE = (process.env.NEXT_PUBLIC_ASSET_BASE ?? process.env.NEXT_PUBLIC_BASE_PATH ?? "") + "/assets";

/** Loads textures through a shared LoadingManager so the UI can show real progress. */
export class AssetLoader {
  readonly manager: THREE.LoadingManager;
  private tex: THREE.TextureLoader;
  private hdr: HDRLoader;
  readonly maxAniso: number;

  constructor(renderer: THREE.WebGLRenderer, onProgress?: (loaded: number, total: number) => void) {
    this.manager = new THREE.LoadingManager();
    if (onProgress) this.manager.onProgress = (_u, l, t) => onProgress(l, t);
    this.tex = new THREE.TextureLoader(this.manager);
    this.hdr = new HDRLoader(this.manager);
    this.maxAniso = renderer.capabilities.getMaxAnisotropy();
  }

  texture(path: string, opts: { srgb?: boolean; repeat?: number; aniso?: number } = {}): Promise<THREE.Texture> {
    return new Promise((resolve, reject) => {
      this.tex.load(
        `${BASE}/${path}`,
        (t) => {
          t.colorSpace = opts.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
          t.anisotropy = Math.min(opts.aniso ?? 8, this.maxAniso);
          if (opts.repeat) {
            t.wrapS = t.wrapT = THREE.RepeatWrapping;
            t.repeat.set(opts.repeat, opts.repeat);
          }
          resolve(t);
        },
        undefined,
        () => reject(new Error(`Failed to load ${path}`)),
      );
    });
  }

  /**
   * Radiance .hdr environment, shipped base64-encoded inside JSON so it is served by any static host
   * (some hosts refuse unknown binary types). Decoded with three.js' HDR parser, then prefiltered.
   */
  async hdrEnv(path: string, renderer: THREE.WebGLRenderer): Promise<THREE.Texture> {
    this.manager.itemStart(path);
    try {
      const { data } = await this.json<{ data: string }>(path);
      const bin = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
      const parsed = this.hdr.parse(bin.buffer) as { data: Uint16Array | Float32Array; width: number; height: number; type: THREE.TextureDataType };
      const t = new THREE.DataTexture(parsed.data, parsed.width, parsed.height, THREE.RGBAFormat, parsed.type);
      t.colorSpace = THREE.LinearSRGBColorSpace;
      t.minFilter = t.magFilter = THREE.LinearFilter;
      t.generateMipmaps = false;
      t.flipY = true;
      t.mapping = THREE.EquirectangularReflectionMapping;
      t.needsUpdate = true;
      const pmrem = new THREE.PMREMGenerator(renderer);
      const env = pmrem.fromEquirectangular(t).texture;
      t.dispose();
      pmrem.dispose();
      return env;
    } finally {
      this.manager.itemEnd(path);
    }
  }

  json<T>(path: string): Promise<T> {
    return fetch(`${BASE}/${path}`).then((r) => {
      if (!r.ok) throw new Error(`Failed to load ${path}`);
      return r.json() as Promise<T>;
    });
  }
}

/** Recursively disposes geometries, materials and their textures. */
export function disposeObject(root: THREE.Object3D) {
  const seen = new Set<unknown>();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.geometry && !seen.has(mesh.geometry)) {
      seen.add(mesh.geometry);
      mesh.geometry.dispose();
    }
    const mats = mesh.material ? (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) : [];
    for (const m of mats) {
      if (seen.has(m)) continue;
      seen.add(m);
      for (const v of Object.values(m)) {
        if (v instanceof THREE.Texture && !seen.has(v)) {
          seen.add(v);
          v.dispose();
        }
      }
      const um = (m as THREE.ShaderMaterial).uniforms;
      if (um) for (const u of Object.values(um)) if (u.value instanceof THREE.Texture && !seen.has(u.value)) { seen.add(u.value); u.value.dispose(); }
      m.dispose();
    }
  });
}
