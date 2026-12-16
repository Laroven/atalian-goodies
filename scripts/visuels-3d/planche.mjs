// Planche-contact : node planche.mjs <sortie.jpg> <colonnes> <largeurVignette> <images...>
import sharp from "sharp";
const [out, c, w, ...f] = process.argv.slice(2);
const C = +c, W = +w;
const m = await Promise.all(f.map(x => sharp(x).resize({ width: W }).flatten({ background: "#888" }).toBuffer({ resolveWithObject: true })));
const H = Math.max(...m.map(x => x.info.height));
await sharp({ create: { width: C * (W + 6), height: Math.ceil(f.length / C) * (H + 6), channels: 3, background: "#fff" } })
  .composite(m.map((x, i) => ({ input: x.data, left: (i % C) * (W + 6), top: Math.floor(i / C) * (H + 6) }))).jpeg({ quality: 90 }).toFile(out);
