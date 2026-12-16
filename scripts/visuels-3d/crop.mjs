// Recadrage 1:1 : node crop.mjs <sortie> <x> <y> <l> <h> <images...>
import sharp from "sharp";
const [o, x, y, w, h, ...f] = process.argv.slice(2);
const b = await Promise.all(f.map(p => sharp(p).extract({ left: +x, top: +y, width: +w, height: +h }).toBuffer()));
await sharp({ create: { width: f.length * (+w + 6), height: +h, channels: 3, background: "#fff" } }).composite(b.map((i, k) => ({ input: i, left: k * (+w + 6), top: 0 }))).png().toFile(o);
