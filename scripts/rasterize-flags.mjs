// Rasterises the official-proportion flag SVGs (Wikimedia Commons, public domain) to WebP textures.
// Run: node scripts/rasterize-flags.mjs
import { Resvg } from "@resvg/resvg-js";
import sharp from "sharp";
import fs from "node:fs";
import path from "node:path";
const src = "assets-src/flags", out = "public/assets/flags";
const meta = {};
for (const f of fs.readdirSync(src).filter((f) => f.endsWith(".svg"))) {
  const code = path.basename(f, ".svg");
  const resvg = new Resvg(fs.readFileSync(path.join(src, f)), { fitTo: { mode: "height", value: 512 }, background: "white" });
  const img = resvg.render();
  const png = img.asPng();
  await sharp(png).webp({ quality: 90 }).toFile(path.join(out, `${code}.webp`));
  meta[code] = +(img.width / img.height).toFixed(4);
}
fs.writeFileSync(path.join(out, "ratios.json"), JSON.stringify(meta, null, 1));
console.log(meta);
