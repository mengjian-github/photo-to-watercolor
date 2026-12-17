/* Generates the bundled lake sample and the home page's before/after figure
   from the site's own painter (public/paint.js), so the example is the real
   engine's output, not a mock. Run: node scripts/make-examples.mjs */
import sharp from "sharp";
import fs from "node:fs";
import vm from "node:vm";

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000" viewBox="0 0 1600 1000">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9dfe8"/><stop offset="1" stop-color="#f0e8d6"/></linearGradient>
<linearGradient id="water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b6cdd4"/><stop offset="1" stop-color="#7ba2ac"/></linearGradient>
<radialGradient id="sun" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#f9edcb"/><stop offset="1" stop-color="#f9edcb" stop-opacity="0"/></radialGradient>
</defs>
<rect width="1600" height="580" fill="url(#sky)"/>
<circle cx="1180" cy="190" r="200" fill="url(#sun)"/>
<circle cx="1180" cy="190" r="58" fill="#f7e9c8"/>
<path d="M0 500 Q 240 420 480 480 T 960 470 T 1600 490 V580 H0 Z" fill="#8aa6a0" opacity="0.75"/>
<path d="M0 540 Q 300 480 620 530 T 1240 520 T 1600 545 V580 H0 Z" fill="#5d7f78"/>
<g fill="#41625a">
<ellipse cx="150" cy="540" rx="90" ry="34"/><ellipse cx="330" cy="548" rx="70" ry="26"/><ellipse cx="1450" cy="540" rx="110" ry="36"/>
</g>
<rect y="580" width="1600" height="420" fill="url(#water)"/>
<path d="M0 580 H1600 V600 Q 800 620 0 600 Z" fill="#d8e4e2" opacity="0.5"/>
<g stroke="#e8f0ee" stroke-width="3" opacity="0.5" stroke-linecap="round">
<path d="M120 660 h180"/><path d="M420 700 h240"/><path d="M900 680 h200"/><path d="M1250 740 h220"/><path d="M200 800 h260"/><path d="M700 850 h300"/><path d="M1100 900 h260"/><path d="M360 930 h220"/>
</g>
<path d="M980 580 Q 1120 560 1280 575 T 1600 570 V640 Q 1300 660 1040 630 T 980 580 Z" fill="#6f825c"/>
<g>
<rect x="1060" y="440" width="230" height="140" fill="#efe6d4"/>
<polygon points="1040,445 1175,360 1310,445" fill="#5b4a3f"/>
<rect x="1245" y="380" width="26" height="50" fill="#7a6a5c"/>
<rect x="1090" y="480" width="42" height="46" fill="#e8b96a"/>
<rect x="1160" y="480" width="42" height="46" fill="#e8b96a"/>
<rect x="1230" y="490" width="36" height="90" fill="#8a6f52"/>
<line x1="1111" y1="480" x2="1111" y2="526" stroke="#efe6d4" stroke-width="4"/>
<line x1="1181" y1="480" x2="1181" y2="526" stroke="#efe6d4" stroke-width="4"/>
</g>
<g opacity="0.35" transform="translate(0,1160) scale(1,-0.6)">
<rect x="1060" y="440" width="230" height="140" fill="#c9bda6"/>
<polygon points="1040,445 1175,360 1310,445" fill="#4a3c33"/>
</g>
<g>
<rect x="1010" y="580" width="120" height="14" fill="#8a7355"/>
<rect x="1016" y="594" width="10" height="34" fill="#6f5b43"/><rect x="1112" y="594" width="10" height="34" fill="#6f5b43"/>
</g>
<g>
<rect x="120" y="470" width="22" height="110" fill="#5c4a38"/>
<ellipse cx="131" cy="430" rx="86" ry="70" fill="#3f6152"/>
<ellipse cx="90" cy="470" rx="52" ry="40" fill="#52796a"/>
<ellipse cx="178" cy="468" rx="48" ry="38" fill="#4a6f5f"/>
<rect x="300" y="500" width="16" height="80" fill="#5c4a38"/>
<ellipse cx="308" cy="470" rx="60" ry="48" fill="#46685a"/>
</g>
<g fill="#55684f">
<ellipse cx="620" cy="590" rx="60" ry="16"/><ellipse cx="760" cy="600" rx="44" ry="12"/>
</g>
<g stroke="#3c5a50" stroke-width="4" stroke-linecap="round" opacity="0.8">
<path d="M560 600 q 4 -40 -6 -60"/><path d="M575 602 q 8 -36 2 -58"/><path d="M820 606 q 4 -34 -4 -52"/>
</g>
<g stroke="#4a5a5e" stroke-width="3" fill="none" stroke-linecap="round">
<path d="M420 180 q 12 -12 24 0 q 12 -12 24 0"/><path d="M520 220 q 10 -10 20 0 q 10 -10 20 0"/>
</g>
</svg>`;

const scene = await sharp(Buffer.from(svg)).jpeg({ quality: 84 }).toBuffer();
fs.writeFileSync("public/sample-lake.jpg", scene);

const { data, info } = await sharp(scene).resize(900).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
fs.writeFileSync("public/example-before.jpg", await sharp(scene).resize(900).jpeg({ quality: 84 }).toBuffer());

const code = fs.readFileSync("public/paint.js", "utf8");
let result = null;
const sandbox = {
  console,
  Math,
  Date,
  Uint8ClampedArray,
  Float32Array,
  Uint32Array,
  ImageData: class {
    constructor(data, width, height) { this.data = data; this.width = width; this.height = height; }
  },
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
const painted = await sharp(Buffer.from(result.image.data), { raw: { width: result.image.width, height: result.image.height, channels: 4 } })
  .jpeg({ quality: 84 }).toBuffer();
fs.writeFileSync("public/example-after.jpg", painted);
console.log("sample", scene.length, "before/after", info.width, "x", info.height, "painted", painted.length);
