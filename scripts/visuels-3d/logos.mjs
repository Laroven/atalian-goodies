// Rasterise les logos officiels (SVG -> PNG alpha, 4096 px) sans aucune modification.
// Usage : node scripts/visuels-3d/logos.mjs
import sharp from "sharp";
import path from "node:path";
import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url));
for (const n of ["atalian-cmjn", "atalian-blanc"]) {
  const src = path.join(here, "../../assets/logos", `${n}.svg`);
  const out = path.join(here, "logos", `${n}.png`);
  const i = await sharp(src, { density: 370 }).resize({ width: 4096 }).png().toFile(out);
  console.log(out, i.width, i.height);
}
