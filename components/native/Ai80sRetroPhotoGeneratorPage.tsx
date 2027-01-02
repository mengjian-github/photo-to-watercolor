"use client";

/* AI 80s Retro Photo Generator: a browser-side retro film look (faded film
   tones, grain, neon highlights, soft vignette) applied with the same
   upload -> canvas -> export flow the watercolor tool uses. All processing
   is a local Canvas filter, not a cloud redraw, and the copy says so. */

import { useCallback, useEffect, useRef, useState } from "react";
import { Section } from "@/components/Layout";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { renderCopy } from "@/lib/render-copy";
import type { NativeRouteProps } from "./registry";

const PREVIEW_MAX = 1280;
const MAX_BYTES = 48 * 1024 * 1024;
const MAX_PIXELS = 64_000_000;
const ACCEPT = "image/jpeg,image/png,image/webp";

type RetroSettings = { intensity: number; grain: number };

const PRESETS: { id: string; label: string; intensity: number; grain: number }[] = [
  { id: "faded-film", label: "Faded Film", intensity: 60, grain: 30 },
  { id: "neon-nights", label: "Neon Nights", intensity: 80, grain: 35 },
  { id: "sun-fade", label: "Sun Fade", intensity: 45, grain: 20 },
];

const clamp255 = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);

function noise(x: number, y: number): number {
  let k = Math.imul(x, 19349663) ^ Math.imul(y, 73856093);
  k = Math.imul(k ^ (k >>> 16), 0x45d9f3b);
  k = Math.imul(k ^ (k >>> 16), 0x45d9f3b);
  return ((k ^ (k >>> 16)) >>> 0) / 4294967296 - 0.5;
}

/** One retro pass over the pixels: fade the blacks, warm the mids, push
    neon cyan/magenta into the highlights, add film grain and a vignette. */
function applyRetro(ctx: CanvasRenderingContext2D, width: number, height: number, s: RetroSettings) {
  const image = ctx.getImageData(0, 0, width, height);
  const p = image.data;
  const f = s.intensity / 100; // 0 = original photo, 1 = full retro
  const fade = 0.55 * f;
  const warm = 14 * f;
  const neon = 26 * f;
  const grainAmp = 22 * (s.grain / 100);
  const vignette = 0.35 * f;
  const cx = width / 2;
  const cy = height / 2;
  const maxR = Math.sqrt(cx * cx + cy * cy);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const k = (y * width + x) * 4;
      let r = p[k];
      let g = p[k + 1];
      let b = p[k + 2];
      const luma = (r * 3 + g * 6 + b) * 0.1;
      // Faded film: lift and compress the blacks toward a milky gray.
      const lifted = 22 + (r + g + b) / 3;
      r = r * (1 - fade) + lifted * fade * 0.9;
      g = g * (1 - fade) + lifted * fade * 0.95;
      b = b * (1 - fade) + lifted * fade;
      // Warm shift on the mids: amber cast, cooled shadows.
      const mid = 1 - Math.abs(luma - 128) / 128;
      r += warm * mid;
      g += warm * mid * 0.25;
      b -= warm * mid * 0.6 + 4 * f;
      // Neon highlights: cyan and magenta bloom into bright areas.
      if (luma > 168) {
        const hi = ((luma - 168) / 87) * f;
        r = clamp255(r + neon * hi * 0.55);
        g = clamp255(g + neon * hi * 0.15);
        b = clamp255(b + neon * hi * 0.9);
      }
      // Vignette darkens the corners gently.
      const dx = x - cx;
      const dy = y - cy;
      const v = 1 - vignette * Math.pow(Math.sqrt(dx * dx + dy * dy) / maxR, 2.4);
      // Film grain, seeded per pixel so previews and exports agree.
      const gn = noise(x, y) * grainAmp * v;
      p[k] = clamp255((r + gn) * v);
      p[k + 1] = clamp255((g + gn) * v);
      p[k + 2] = clamp255((b + gn) * v);
    }
  }
  ctx.putImageData(image, 0, 0);
}

export function Ai80sRetroPhotoGeneratorPage({ content, config }: NativeRouteProps) {
  const h1 = content.h1 || "AI 80s Retro Photo Generator";
  const intro = content.heroText || "Turn a photo into an 80s retro photo with faded film tones, film grain and neon highlights — right in your browser.";
  const sections = content.sections ?? [];

  const [photo, setPhoto] = useState<{ name: string; width: number; height: number } | null>(null);
  const [settings, setSettings] = useState<RetroSettings>({ intensity: PRESETS[0].intensity, grain: PRESETS[0].grain });
  const [presetId, setPresetId] = useState(PRESETS[0].id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const fullRef = useRef<{ source: CanvasImageSource; width: number; height: number } | null>(null);
  const previewSrcRef = useRef<ImageData | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const downloadCanvasRef = useRef<HTMLCanvasElement>(null);
  const ticketRef = useRef(0);

  const drawPreview = useCallback((s: RetroSettings) => {
    const src = previewSrcRef.current;
    const canvas = previewCanvasRef.current;
    if (!src || !canvas) return;
    canvas.width = src.width;
    canvas.height = src.height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    ctx.putImageData(src, 0, 0);
    applyRetro(ctx, src.width, src.height, s);
  }, []);

  useEffect(() => {
    if (photo) drawPreview(settings);
  }, [photo, settings, drawPreview]);

  const fail = useCallback((message: string) => {
    setBusy(false);
    setError(message);
  }, []);

  const loadFile = useCallback(
    async (file: File, ticket: number) => {
      if (ticket !== ticketRef.current) return;
      if (file.size > MAX_BYTES) {
        fail("That file is too large. Please choose a photo under 48 MB.");
        return;
      }
      try {
        let source: CanvasImageSource;
        let width: number;
        let height: number;
        if (typeof createImageBitmap === "function") {
          const bitmap = await createImageBitmap(file);
          source = bitmap;
          width = bitmap.width;
          height = bitmap.height;
        } else {
          const url = URL.createObjectURL(file);
          const img = new Image();
          try {
            await new Promise((resolve, reject) => {
              img.onload = resolve;
              img.onerror = reject;
              img.src = url;
            });
          } finally {
            URL.revokeObjectURL(url);
          }
          source = img;
          width = img.naturalWidth;
          height = img.naturalHeight;
        }
        if (ticket !== ticketRef.current) return;
        if (!width || !height || width * height > MAX_PIXELS) {
          fail("That photo is too large for this device. Try a smaller copy.");
          return;
        }
        fullRef.current = { source, width, height };
        const scale = Math.min(1, PREVIEW_MAX / Math.max(width, height));
        const pw = Math.max(1, Math.round(width * scale));
        const ph = Math.max(1, Math.round(height * scale));
        const scratch = document.createElement("canvas");
        scratch.width = pw;
        scratch.height = ph;
        const ctx = scratch.getContext("2d", { willReadFrequently: true });
        if (!ctx) {
          fail("Sorry, your browser could not process that photo.");
          return;
        }
        ctx.drawImage(source, 0, 0, pw, ph);
        previewSrcRef.current = ctx.getImageData(0, 0, pw, ph);
        setError(null);
        setPhoto({ name: file.name, width, height });
        drawPreview(settings);
        setBusy(false);
      } catch {
        if (ticket === ticketRef.current) fail("Sorry, that photo could not be opened. Try a JPEG, PNG or WebP.");
      }
    },
    [drawPreview, fail, settings],
  );

  const takeFiles = useCallback(
    (files: FileList | null) => {
      if (!files || !files.length) return;
      setError(null);
      setBusy(true);
      const ticket = ++ticketRef.current;
      if (files.length > 1) {
        setBusy(false);
        fail("Please choose one photo at a time.");
        return;
      }
      void loadFile(files[0], ticket);
    },
    [fail, loadFile],
  );

  const loadSample = useCallback(async () => {
    setError(null);
    setBusy(true);
    const ticket = ++ticketRef.current;
    try {
      const response = await fetch("/sample-lake.jpg");
      if (!response.ok) throw new Error("sample");
      const blob = await response.blob();
      await loadFile(new File([blob], "lake-cottage.jpg", { type: "image/jpeg" }), ticket);
    } catch {
      if (ticket === ticketRef.current) fail("Sorry, the sample photo could not be loaded.");
    }
  }, [fail, loadFile]);

  const applyPreset = useCallback((preset: (typeof PRESETS)[number]) => {
    setPresetId(preset.id);
    setSettings({ intensity: preset.intensity, grain: preset.grain });
  }, []);

  const startExport = useCallback(() => {
    const full = fullRef.current;
    if (!full || busy) return;
    setBusy(true);
    setError(null);
    window.setTimeout(() => {
      try {
        const canvas = downloadCanvasRef.current ?? document.createElement("canvas");
        canvas.width = full.width;
        canvas.height = full.height;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) {
          fail("Sorry, your browser could not export that photo.");
          return;
        }
        ctx.drawImage(full.source, 0, 0);
        applyRetro(ctx, full.width, full.height, settings);
        canvas.toBlob((blob) => {
          if (!blob) {
            fail("Sorry, the export could not be created. Try a smaller photo.");
            return;
          }
          const url = URL.createObjectURL(blob);
          const link = document.createElement("a");
          const base = (photo?.name || "photo").replace(/\.[^.]+$/, "");
          link.href = url;
          link.download = `${base}-80s-retro.png`;
          document.body.appendChild(link);
          link.click();
          link.remove();
          window.setTimeout(() => URL.revokeObjectURL(url), 4000);
          setBusy(false);
        }, "image/png");
      } catch {
        fail("That photo is too large to export on this device. Try a smaller copy.");
      }
    }, 30);
  }, [busy, fail, photo, settings]);

  const fileInput = (
    <input
      ref={inputRef}
      id="retro-photo"
      type="file"
      accept={ACCEPT}
      onClick={(event) => {
        event.currentTarget.value = "";
      }}
      onChange={(event) => takeFiles(event.target.files)}
    />
  );

  return (
    <>
      <SiteHeader config={config} currentPath="/ai-80s-retro-photo-generator/" />
      <main id="main" className="ai-80s-retro-page">
        <section id="retro-hero" className="wc-hero ss-tool" style={{ margin: "0 auto", maxWidth: 1080 }}>
          <h1>{h1}</h1>
          <p>{renderCopy(intro)}</p>
          <p className="ss-hint">
            This is an honest browser filter: a real-time Canvas preset that runs entirely on your device. It is not a
            cloud AI redraw, and your photo is never uploaded.
          </p>
          <div className="ss-stack">
            {!photo ? (
              <div
                onDragOver={(event) => {
                  event.preventDefault();
                  setOver(true);
                }}
                onDragLeave={() => setOver(false)}
                onDrop={(event) => {
                  event.preventDefault();
                  setOver(false);
                  takeFiles(event.dataTransfer.files);
                }}
              >
                <div className={`ss-drop ${over ? "drag-over" : ""}`} style={{ padding: "2rem 1rem", textAlign: "center" }}>
                  <svg aria-hidden="true" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 16V4m0 0 4 4m-4-4L8 8" />
                    <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
                  </svg>
                  <p className="wc-drop-title">Drop a photo here to make your 80s retro photo</p>
                  <p className="wc-drop-hint">JPEG, PNG or WebP, up to 48 MB</p>
                  {fileInput}
                </div>
                <div className="ss-action wc-start">
                  <button type="button" className="ss-primary" onClick={() => inputRef.current?.click()}>
                    Choose a photo
                  </button>
                  <p className="wc-sample-row">
                    <button type="button" className="wc-sample" onClick={() => void loadSample()}>
                      Try the sample
                    </button>
                  </p>
                </div>
              </div>
            ) : (
              <div className="ss-stack">
                <div className="ss-drop wc-loaded" style={{ padding: "0.5rem 1rem", cursor: "pointer" }} onClick={() => inputRef.current?.click()}>
                  <span className="wc-filename">{photo.name}</span>
                  {fileInput}
                </div>
                <canvas ref={previewCanvasRef} className="wc-canvas" role="img" aria-label="Your photo with the 80s retro film look" />
                <p className="wc-status">
                  {photo.width} × {photo.height} · export keeps the original size
                </p>
                <div className="wc-templates" role="group" aria-label="Retro preset">
                  {PRESETS.map((preset) => (
                    <button key={preset.id} type="button" className="wc-template" aria-pressed={presetId === preset.id} onClick={() => applyPreset(preset)}>
                      {preset.label}
                    </button>
                  ))}
                </div>
                <div className="wc-fields" style={{ display: "grid", gap: "0.75rem", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
                  <label htmlFor="retro-intensity">
                    Retro intensity: <output>{settings.intensity}%</output>
                    <input
                      id="retro-intensity"
                      type="range"
                      min={0}
                      max={100}
                      value={settings.intensity}
                      style={{ width: "100%" }}
                      onChange={(event) => {
                        setPresetId("");
                        setSettings((s) => ({ ...s, intensity: Number(event.target.value) }));
                      }}
                    />
                  </label>
                  <label htmlFor="retro-grain">
                    Film grain: <output>{settings.grain}%</output>
                    <input
                      id="retro-grain"
                      type="range"
                      min={0}
                      max={100}
                      value={settings.grain}
                      style={{ width: "100%" }}
                      onChange={(event) => setSettings((s) => ({ ...s, grain: Number(event.target.value) }))}
                    />
                  </label>
                </div>
                <div className="wc-actions">
                  <button type="button" className="ss-primary" data-shipsite-export onClick={startExport} disabled={busy} aria-busy={busy}>
                    {busy ? "Working…" : "Export PNG"}
                  </button>
                  <button
                    type="button"
                    className="ss-secondary"
                    onClick={() => {
                      applyPreset(PRESETS[0]);
                    }}
                    disabled={busy}
                  >
                    Reset
                  </button>
                </div>
              </div>
            )}
            {error ? (
              <p className="wc-error" role="alert">
                {error}
              </p>
            ) : null}
            <canvas ref={downloadCanvasRef} className="wc-download" aria-hidden="true" />
          </div>
        </section>

        {sections.map((section) => (
          <Section key={section.id} id={section.id} title={section.title} lead={section.body}>
            {section.items?.length ? (
              <div className="ss-points ss-full">
                {section.items.map((item) => (
                  <article key={item.title}>
                    <h3>{item.title}</h3>
                    <p>{renderCopy(item.body)}</p>
                  </article>
                ))}
              </div>
            ) : null}
          </Section>
        ))}

        {!sections.length ? (
          <Section id="how-it-works" title="How the retro photo generator works" lead="Upload a photo, pick a preset, adjust the grain and export — all in your browser.">
            <div className="ss-points ss-full">
              <article>
                <h3>Faded film tones</h3>
                <p>The preset lifts the shadows and softens contrast the way expired 1980s film stock does.</p>
              </article>
              <article>
                <h3>Film grain</h3>
                <p>Per-pixel grain ties the treatment together and reads as film rather than digital noise.</p>
              </article>
              <article>
                <h3>Neon highlights</h3>
                <p>Bright areas bloom with cyan and magenta for that neon-sign glow the decade is remembered for.</p>
              </article>
            </div>
          </Section>
        ) : null}

        <Section id="more-looks" title="More ways to transform a photo" lead="This page shares the same browser engine as the site's painting styles — no upload, no account.">
          <p className="ss-full">
            Want a painted look instead of a film look? The{" "}
            <a className="ss-text-link" href="/photo-to-painting/">
              photo to painting
            </a>{" "}
            editor turns the same picture into a watercolor, and the{" "}
            <a className="ss-text-link" href="/">
              homepage
            </a>{" "}
            has the full free editor.
          </p>
        </Section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default Ai80sRetroPhotoGeneratorPage;
