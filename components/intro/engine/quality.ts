/**
 * Device capability detection. The experience keeps the same art direction on every tier;
 * weaker devices get lighter textures, fewer samples and no bloom rather than a different look.
 */
export type Tier = "high" | "medium" | "low";

export interface Quality {
  tier: Tier;
  maxDpr: number;
  tex: "2k" | "4k";
  matRes: "1k" | "2k";
  detail: "lo" | "hi";
  stars: number;
  bloom: boolean;
  msaa: number;
  shadowMap: number;
  atmoSteps: number;
  atmoLightSteps: number;
}

export function detectQuality(): Quality {
  const nav = navigator as Navigator & { deviceMemory?: number };
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const small = Math.min(window.innerWidth, window.innerHeight) < 700;
  const mem = nav.deviceMemory ?? 8;
  const cores = nav.hardwareConcurrency ?? 8;

  let tier: Tier = "high";
  if (coarse || small || mem <= 4 || cores <= 4) tier = "medium";
  if (mem <= 2 || cores <= 2) tier = "low";

  const gl = document.createElement("canvas").getContext("webgl2");
  const maxTex = gl ? (gl.getParameter(gl.MAX_TEXTURE_SIZE) as number) : 2048;
  if (maxTex < 4096 && tier === "high") tier = "medium";
  gl?.getExtension("WEBGL_lose_context")?.loseContext();

  switch (tier) {
    case "high":
      return { tier, maxDpr: 1.5, tex: "4k", matRes: "1k", detail: "hi", stars: 7000, bloom: true, msaa: 2, shadowMap: 2048, atmoSteps: 12, atmoLightSteps: 5 };
    case "medium":
      return { tier, maxDpr: 1.25, tex: "2k", matRes: "1k", detail: "lo", stars: 4000, bloom: false, msaa: 0, shadowMap: 1024, atmoSteps: 8, atmoLightSteps: 4 };
    default:
      return { tier, maxDpr: 1, tex: "2k", matRes: "1k", detail: "lo", stars: 2500, bloom: false, msaa: 0, shadowMap: 1024, atmoSteps: 6, atmoLightSteps: 3 };
  }
}

export function webglAvailable(): boolean {
  try {
    const c = document.createElement("canvas");
    const ok = !!(c.getContext("webgl2") || c.getContext("webgl"));
    return ok;
  } catch {
    return false;
  }
}
