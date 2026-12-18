// Framing study for the choose-a-frame section: two overlapping blue ridges and a
// white house standing clear of them, painted by the site's own editor (paint.js).
import sharp from "sharp";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import vm from "node:vm";

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="600" viewBox="0 0 900 600">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9f1f7"/><stop offset="1" stop-color="#f7fafc"/></linearGradient>
    <linearGradient id="ground" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eef1ea"/><stop offset="1" stop-color="#e2e7dd"/></linearGradient>
  </defs>
  <rect width="900" height="600" fill="url(#sky)"/>
  <!-- back ridge (lighter blue) -->
  <path d="M0 330 L150 200 L300 300 L470 170 L640 290 L800 210 L900 300 L900 600 L0 600 Z" fill="#a9c2d6"/>
  <!-- front ridge (deeper blue), overlapping the back one -->
  <path d="M0 420 L180 300 L360 400 L560 280 L760 400 L900 340 L900 600 L0 600 Z" fill="#7495b3"/>
  <!-- open foreground ground so the house stands clear of the ridges -->
  <path d="M0 470 L900 450 L900 600 L0 600 Z" fill="url(#ground)"/>
  <!-- white house, lower-left, separated from the ridges by open ground and sky -->
  <g>
    <rect x="120" y="470" width="150" height="95" fill="#fbfaf6"/>
    <path d="M105 472 L195 415 L285 472 Z" fill="#8a5a44"/>
    <rect x="150" y="500" width="30" height="34" fill="#c9d6df"/>
    <rect x="215" y="500" width="30" height="34" fill="#c9d6df"/>
    <rect x="183" y="522" width="26" height="43" fill="#7a6a58"/>
  </g>
  <!-- a soft path leading to the house -->
  <path d="M195 565 L230 600 L160 600 Z" fill="#d8d2c4"/>
</svg>`;

const scene = await sharp(Buffer.from(svg)).jpeg({ quality: 90 }).toBuffer();
const { data, info } = await sharp(scene).resize(900).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const code = await readFile(new URL("../public/paint.js", import.meta.url), "utf8");
let result = null;
const sandbox = {
  console, Math, Date, Uint8ClampedArray, Float32Array, Uint32Array,
  ImageData: class { constructor(data, width, height) { this.data = data; this.width = width; this.height = height; } },
  postMessage: (message) => { result = message; },
};
sandbox.self = sandbox;
vm.createContext(sandbox);
vm.runInContext(code, sandbox);
sandbox.onmessage({ data: { data: new Uint8ClampedArray(data), width: info.width, height: info.height, settings: { wash: 55, detail: 60, texture: 25, ink: "off" }, id: 1 } });
const deadline = Date.now() + 60000;
while ((!result || !result.image) && Date.now() < deadline) {
  await new Promise((resolve) => setTimeout(resolve, 50));
}
if (!result?.image) throw new Error("paint.js produced no image");
await mkdir("public/images", { recursive: true });
await sharp(Buffer.from(result.image.data), { raw: { width: result.image.width, height: result.image.height, channels: 4 } })
  .png({ compressionLevel: 9 }).toFile("public/images/ridge.png");
const meta = await sharp("public/images/ridge.png").metadata();
console.log("ridge.png", meta.width + "x" + meta.height);
