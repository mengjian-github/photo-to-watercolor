// Regenerates the /guide before/after pairs from the site's own sample photo
// using the site's real renderer (public/paint.js), at the editor's preview
// size (max edge 1280, same as WatercolorTool's PREVIEW_MAX), so the guide
// shows exactly what the editor shows. One variable changes per pair; every
// image in a pair shares the same crop. Run: node scripts/make-guide-comparisons.mjs
import { readFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// Load the real renderer with a minimal worker shim. paint.js receives
// {data,width,height,settings,id}, posts {progress,id} while working and
// {image: ImageData, id} when done ({error:true,id} on failure).
const messages = [];
globalThis.self = globalThis;
globalThis.postMessage = (m) => messages.push(m);
globalThis.ImageData = class {
  constructor(data, width, height) { this.data = data; this.width = width; this.height = height; }
};
new Function(readFileSync(path.join(root, "public", "paint.js"), "utf8"))();

function render(rgba, width, height, settings) {
  messages.length = 0;
  self.onmessage({ data: { id: 1, width, height, settings, data: rgba } });
  const m = messages.find((x) => x.id === 1 && (x.image || x.error));
  if (!m || m.error) throw new Error("render failed for " + JSON.stringify(settings));
  return Buffer.from(m.image.data);
}

// Editor preview size for the 1600x1000 sample: scale = 1280/1600.
const W = 1280, H = 800;
const src = await sharp(path.join(root, "public", "sample-lake.jpg"))
  .resize(W, H).removeAlpha().raw().toBuffer();

// Pick the 800x500 crop with the most edge energy (structure to judge:
// shoreline, trees, reflections), scanning on a coarse grid.
function edgeEnergy(left, top, cw, ch) {
  let e = 0;
  for (let y = top; y < top + ch - 2; y += 4) {
    for (let x = left; x < left + cw - 2; x += 4) {
      const i = (y * W + x) * 3, r = ((y + 2) * W + x + 2) * 3;
      e += Math.abs(src[i] - src[r]) + Math.abs(src[i + 1] - src[r + 1]);
    }
  }
  return e;
}
let best = { left: 0, top: 0, e: -1 };
for (let top = 0; top <= H - 500; top += 50) {
  for (let left = 0; left <= W - 800; left += 50) {
    const e = edgeEnergy(left, top, 800, 500);
    if (e > best.e) best = { left, top, e };
  }
}
const crop = { left: best.left, top: best.top, width: 800, height: 500 };
console.log("preview", W, H, "crop", crop.left, crop.top, crop.width, crop.height);

const baseline = { wash: 55, detail: 60, texture: 25, ink: "off" };
const variants = [
  ["baseline", baseline],
  ["wash", { ...baseline, wash: 85 }],
  ["detail", { ...baseline, detail: 95 }],
  ["ink", { ...baseline, ink: "on" }],
];

const outDir = path.join(root, "public", "images", "guide");
mkdirSync(outDir, { recursive: true });
const cropOf = (buf) => sharp(buf, { raw: { width: W, height: H, channels: 3 } })
  .extract(crop).jpeg({ quality: 84 }).toFile(path.join(outDir, `guide-${name}.jpg`));

let name = "source";
await cropOf(src);
const painted = {};
for (const [label, settings] of variants) {
  painted[label] = render(src, W, H, settings);
  name = label;
  await cropOf(painted[label]);
}

// Sanity: each adjustment must visibly change the baseline (same crop).
for (const label of ["wash", "detail", "ink"]) {
  let sum = 0, over10 = 0;
  const a = painted.baseline, b = painted[label];
  for (let i = 0; i < a.length; i += 3) {
    const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]));
    sum += d;
    if (d > 10) over10++;
  }
  console.log(label, "mean abs diff", (sum / (a.length / 3)).toFixed(2),
    "px>10:", (100 * over10 / (a.length / 3)).toFixed(1) + "%");
}
console.log("done");
