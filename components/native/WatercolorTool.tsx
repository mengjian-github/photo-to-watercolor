"use client";

/* Photo to Watercolor: one local photo in, one original-size PNG out.
   The raster work runs in /paint.js (a classic worker); this component owns
   the file, the settings, the comparison, the history and the export. */

import { useCallback, useEffect, useRef, useState } from "react";
import { Dropzone, Field, Fields, PrimaryAction, ToolFrame } from "@/components/Layout";
import type { UiStrings } from "@/lib/ui-strings";

type Ink = "off" | "on";
type Settings = { wash: number; detail: number; texture: number; ink: Ink };
const DEFAULTS: Settings = { wash: 55, detail: 60, texture: 25, ink: "off" };
const PREVIEW_MAX = 1280;
const MAX_BYTES = 48 * 1024 * 1024;
const MAX_PIXELS = 64_000_000;
const ACCEPT = ["image/jpeg", "image/png", "image/webp"];
const same = (a: Settings, b: Settings) => a.wash === b.wash && a.detail === b.detail && a.texture === b.texture && a.ink === b.ink;

type Phase = "empty" | "opening" | "painting" | "ready" | "exporting";
type Job = { id: number; kind: "preview" | "export"; settings: Settings };

export const WC_TEMPLATES = [
  { id: "default", label: "Default", preset: { wash: 55, detail: 60, texture: 25, ink: "off" as Ink } },
  { id: "wash", label: "Stronger wash", preset: { wash: 85, detail: 35, texture: 45, ink: "off" as Ink } },
  { id: "detail", label: "More detail", preset: { wash: 35, detail: 90, texture: 30, ink: "off" as Ink } },
  { id: "ink", label: "Ink outlines", preset: { wash: 45, detail: 70, texture: 35, ink: "on" as Ink } },
];

export type WatercolorTemplateId = (typeof WC_TEMPLATES)[number]["id"];

export function WatercolorTool({ strings, chooseLabel, sampleLabel, template, onTemplateChange, onTemplatePick }: {
  strings: UiStrings; chooseLabel: string; sampleLabel: string;
  /** Quiet template switch: the editor reads it, the card gallery writes it. */
  template?: WatercolorTemplateId;
  onTemplateChange?: (id: WatercolorTemplateId) => void;
  /** Fires when the visitor opens a template from the card gallery, so the page can scroll back to its editor. */
  onTemplatePick?: (id: WatercolorTemplateId) => void;
}) {
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [historyLen, setHistoryLen] = useState(0);
  const [phase, setPhase] = useState<Phase>("empty");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | undefined>(undefined);
  const [photo, setPhoto] = useState<{ name: string; width: number; height: number } | null>(null);
  const [compare, setCompare] = useState(false);
  const [split, setSplit] = useState(50);
  const [over, setOver] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const workerRef = useRef<Worker | null>(null);
  const jobRef = useRef<Job | null>(null);
  const seqRef = useRef(0);
  const settingsRef = useRef(settings);
  const stringsRef = useRef(strings);
  const photoRef = useRef(photo);
  const previewSrcRef = useRef<ImageData | null>(null);
  const previewDrawnRef = useRef(false);
  const fullRef = useRef<{ source: CanvasImageSource; width: number; height: number } | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const originalCanvasRef = useRef<HTMLCanvasElement>(null);
  const downloadCanvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const historyRef = useRef<Settings[]>([]);
  const gestureRef = useRef(false);
  const draggingRef = useRef(false);
  const repaintTimer = useRef<number | undefined>(undefined);
  stringsRef.current = strings;
  photoRef.current = photo;

  const fail = useCallback((code: string, message: string) => {
    setError(message);
    setErrorCode(code);
    setPhase(previewDrawnRef.current ? "ready" : "empty");
  }, []);

  const startPreview = useCallback(() => {
    const src = previewSrcRef.current;
    const worker = workerRef.current;
    if (!src || !worker) return;
    const copy = new Uint8ClampedArray(src.data);
    const job: Job = { id: ++seqRef.current, kind: "preview", settings: { ...settingsRef.current } };
    jobRef.current = job;
    setPhase("painting");
    setProgress(5);
    worker.postMessage({ data: copy.buffer, width: src.width, height: src.height, settings: job.settings, id: job.id }, [copy.buffer]);
  }, []);

  const finishExport = useCallback((image: ImageData) => {
    const canvas = downloadCanvasRef.current;
    if (!canvas) return;
    canvas.width = image.width;
    canvas.height = image.height;
    canvas.getContext("2d")?.putImageData(image, 0, 0);
    canvas.toBlob((blob) => {
      if (!blob) {
        fail("provider_error", stringsRef.current.wcFail);
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const base = (photoRef.current?.name || "photo").replace(/\.[^.]+$/, "");
      link.href = url;
      link.download = `${base}-watercolor.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      setPhase("ready");
      setProgress(100);
    }, "image/png");
  }, [fail]);

  useEffect(() => {
    const worker = new Worker("/paint.js");
    workerRef.current = worker;
    worker.onmessage = (event: MessageEvent) => {
      const msg = event.data as { progress?: number; image?: ImageData; id?: number; error?: boolean };
      const job = jobRef.current;
      if (!job || msg.id !== job.id) return;
      if (msg.error) {
        fail("provider_error", stringsRef.current.wcFail);
        return;
      }
      if (typeof msg.progress === "number") {
        setProgress(msg.progress);
        return;
      }
      if (msg.image) {
        if (job.kind === "preview") {
          const canvas = previewCanvasRef.current;
          if (canvas) {
            canvas.width = msg.image.width;
            canvas.height = msg.image.height;
            canvas.getContext("2d")?.putImageData(msg.image, 0, 0);
            previewDrawnRef.current = true;
          }
          setPhase("ready");
          if (!same(settingsRef.current, job.settings)) startPreview();
        } else {
          finishExport(msg.image);
        }
      }
    };
    worker.onerror = () => fail("provider_error", stringsRef.current.wcFail);
    return () => worker.terminate();
  }, [fail, finishExport, startPreview]);

  /* Repaint a moment after the visitor stops moving a control. */
  useEffect(() => {
    settingsRef.current = settings;
    if (!photo || phase === "exporting") return;
    window.clearTimeout(repaintTimer.current);
    repaintTimer.current = window.setTimeout(() => {
      if (jobRef.current?.kind !== "export") startPreview();
    }, 180);
    return () => window.clearTimeout(repaintTimer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings, photo]);

  /* The original side of the comparison, drawn once the photo is in. */
  useEffect(() => {
    const src = previewSrcRef.current;
    const canvas = originalCanvasRef.current;
    if (!src || !canvas) return;
    canvas.width = src.width;
    canvas.height = src.height;
    canvas.getContext("2d")?.putImageData(src, 0, 0);
  }, [photo, compare]);

  const loadFile = useCallback(async (file: File) => {
    setError(null);
    setErrorCode(undefined);
    const name = file.name.toLowerCase();
    const type = file.type || (name.endsWith(".png") ? "image/png" : name.endsWith(".webp") ? "image/webp" : "image/jpeg");
    if (!ACCEPT.includes(type)) {
      fail("unsupported_format", stringsRef.current.wcFail);
      return;
    }
    if (file.size > MAX_BYTES) {
      fail("too_large", stringsRef.current.wcLarge);
      return;
    }
    previewDrawnRef.current = false;
    setPhase("opening");
    setProgress(0);
    try {
      let source: CanvasImageSource;
      let width = 0;
      let height = 0;
      if (typeof createImageBitmap === "function") {
        const bitmap = await createImageBitmap(file);
        source = bitmap;
        width = bitmap.width;
        height = bitmap.height;
      } else {
        const url = URL.createObjectURL(file);
        const img = new Image();
        await new Promise((resolve, reject) => {
          img.onload = resolve;
          img.onerror = reject;
          img.src = url;
        });
        source = img;
        width = img.naturalWidth;
        height = img.naturalHeight;
      }
      if (!width || !height || width * height > MAX_PIXELS) {
        fail("too_large", stringsRef.current.wcMemory);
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
        fail("provider_error", stringsRef.current.wcFail);
        return;
      }
      ctx.drawImage(source, 0, 0, pw, ph);
      previewSrcRef.current = ctx.getImageData(0, 0, pw, ph);
      historyRef.current = [];
      setHistoryLen(0);
      settingsRef.current = DEFAULTS;
      setSettings(DEFAULTS);
      setCompare(false);
      setSplit(50);
      setPhoto({ name: file.name, width, height });
    } catch {
      fail("decode_error", stringsRef.current.wcFail);
    }
  }, [fail]);

  const takeFiles = useCallback((files: FileList | null) => {
    if (!files || !files.length) return;
    if (files.length > 1) {
      fail("multiple_files", stringsRef.current.wcOne);
      return;
    }
    void loadFile(files[0]);
  }, [fail, loadFile]);

  const loadSample = useCallback(async () => {
    try {
      const response = await fetch("/sample-lake.jpg");
      if (!response.ok) throw new Error("sample");
      const blob = await response.blob();
      await loadFile(new File([blob], "lake-cottage.jpg", { type: "image/jpeg" }));
    } catch {
      fail("provider_error", stringsRef.current.wcFail);
    }
  }, [fail, loadFile]);

  const startExport = useCallback(() => {
    const full = fullRef.current;
    const worker = workerRef.current;
    if (!full || !worker || phase === "exporting" || phase === "opening") return;
    const canvas = document.createElement("canvas");
    canvas.width = full.width;
    canvas.height = full.height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
      fail("provider_error", stringsRef.current.wcFail);
      return;
    }
    let data: ImageData;
    try {
      ctx.drawImage(full.source, 0, 0);
      data = ctx.getImageData(0, 0, full.width, full.height);
    } catch {
      fail("too_large", stringsRef.current.wcMemory);
      return;
    }
    const job: Job = { id: ++seqRef.current, kind: "export", settings: { ...settingsRef.current } };
    jobRef.current = job;
    setError(null);
    setPhase("exporting");
    setProgress(5);
    worker.postMessage({ data: data.data.buffer, width: full.width, height: full.height, settings: job.settings, id: job.id }, [data.data.buffer]);
  }, [fail, phase]);

  const pushHistory = useCallback((snapshot: Settings) => {
    historyRef.current.push(snapshot);
    if (historyRef.current.length > 60) historyRef.current.shift();
    setHistoryLen(historyRef.current.length);
  }, []);
  const beginGesture = useCallback(() => {
    if (!gestureRef.current) {
      gestureRef.current = true;
      pushHistory({ ...settingsRef.current });
    }
  }, [pushHistory]);
  const endGesture = useCallback(() => {
    gestureRef.current = false;
  }, []);
  const undo = useCallback(() => {
    const previous = historyRef.current.pop();
    if (!previous) return;
    setHistoryLen(historyRef.current.length);
    setSettings(previous);
  }, []);
  const reset = useCallback(() => {
    pushHistory({ ...settingsRef.current });
    setSettings({ ...DEFAULTS });
  }, [pushHistory]);
  const pickTemplate = useCallback((id: WatercolorTemplateId) => {
    if (id === template) return;
    onTemplateChange?.(id);
    onTemplatePick?.(id);
    const chosen = WC_TEMPLATES.find((item) => item.id === id);
    if (!chosen) return;
    /* Opening a template edits one slider: it joins the undo history, and the
       visitor's photo, preview and export all stay exactly as they were. */
    pushHistory({ ...settingsRef.current });
    setSettings({ ...chosen.preset });
  }, [template, onTemplateChange, onTemplatePick, pushHistory]);

  const setLevel = (key: "wash" | "detail" | "texture", value: number) => {
    setSettings({ ...settingsRef.current, [key]: value });
  };

  const moveSplit = useCallback((clientX: number) => {
    const frame = frameRef.current;
    if (!frame) return;
    const rect = frame.getBoundingClientRect();
    if (!rect.width) return;
    setSplit(Math.min(100, Math.max(0, ((clientX - rect.left) / rect.width) * 100)));
  }, []);

  const fileInput = (
    <input
      ref={inputRef}
      id="photo"
      data-tool-input="photo"
      type="file"
      accept="image/jpeg,image/png,image/webp"
      onClick={(event) => {
        /* Clear before the picker opens so the same file can be chosen again;
           keep the chosen file in the input afterwards. */
        event.currentTarget.value = "";
      }}
      onChange={(event) => {
        takeFiles(event.target.files);
      }}
    />
  );

  const busy = phase === "opening" || phase === "painting" || phase === "exporting";
  const stageLabel = phase === "opening" ? strings.wcOpening : phase === "exporting" ? strings.wcExport : progress < 90 ? strings.wcPaint : strings.wcPaper;
  const frameState = error && !photo ? "error" : !photo ? "idle" : phase === "ready" ? "success" : "working";
  const inkLabel = settings.ink === "on" ? strings.inkOn : strings.inkOff;

  const progressBlock = busy ? (
    <div className="wc-progress">
      <p className="wc-stage-label" role="status">{stageLabel}</p>
      <div className="wc-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)} aria-label={stageLabel}>
        <span style={{ width: `${progress}%` }} />
      </div>
    </div>
  ) : null;

  const errorLine = error ? <p className="wc-error" role="alert">{error}</p> : null;

  return (
    <div className="wc-tool-root" data-capability="watercolor" data-operation="tool-spec" data-state={frameState}>
    <ToolFrame id="editor" label={chooseLabel} state={frameState} error={errorCode} className={photo ? "ss-stack wc-has-photo" : "ss-stack"}>
      {!photo ? (
        <>
          <div
            onDragOver={(event) => { event.preventDefault(); setOver(true); }}
            onDragLeave={() => setOver(false)}
            onDrop={(event) => { event.preventDefault(); setOver(false); takeFiles(event.dataTransfer.files); }}
          >
            <Dropzone over={over} file={fileInput} choose={strings.choosePhoto}>
              <svg aria-hidden="true" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 16V4m0 0 4 4m-4-4L8 8" />
                <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
              </svg>
              <p className="wc-drop-title">{strings.wcDrop}</p>
              <p className="wc-drop-hint">{strings.wcFormats}</p>
            </Dropzone>
          </div>
          {errorLine}
          <div className="ss-action wc-start">
            <button
              type="button"
              className="ss-primary"
              onClick={() => inputRef.current?.click()}
            >
              {chooseLabel}
            </button>
            <p className="ss-hint">{strings.wcFormats}</p>
          </div>
          <p className="wc-sample-row">
            <button type="button" id="sample" className="wc-sample" onClick={() => { void loadSample(); }}>{sampleLabel}</button>
            <span className="wc-privacy">{strings.privacy}</span>
          </p>
        </>
      ) : (
        <>
          <Dropzone className="wc-loaded" file={fileInput} choose={strings.choosePhoto}>
            <span className="wc-filename">{photo.name}</span>
          </Dropzone>
          {errorLine}
          {phase !== "opening" ? (
            <div
              className="wc-stage"
              onPointerDown={(event) => {
                if (!compare) return;
                draggingRef.current = true;
                event.currentTarget.setPointerCapture(event.pointerId);
                moveSplit(event.clientX);
              }}
              onPointerMove={(event) => { if (draggingRef.current) moveSplit(event.clientX); }}
              onPointerUp={() => { draggingRef.current = false; }}
              onPointerCancel={() => { draggingRef.current = false; }}
            >
              <div className="wc-frame" ref={frameRef}>
                <canvas ref={previewCanvasRef} data-output="preview" className="wc-canvas" role="img" aria-label={strings.wcPreview} />
                {compare ? (
                  <canvas
                    ref={originalCanvasRef}
                    className="wc-canvas wc-original"
                    style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
                    aria-hidden="true"
                  />
                ) : null}
                {compare ? <span className="wc-reserve" style={{ left: `${split}%` }} aria-hidden="true" /> : null}
              </div>
            </div>
          ) : null}
          {progressBlock}
          <p className="wc-status" data-tool-output>
            {photo.width} × {photo.height}
            {phase === "ready" ? ` · ${strings.wcOriginal}` : ""}
          </p>
          {compare ? (
            <div className="wc-split">
              <label htmlFor="compare-split">{strings.beforeAfter}</label>
              <input id="compare-split" type="range" min={0} max={100} value={split} onChange={(event) => setSplit(Number(event.target.value))} />
              <output htmlFor="compare-split">{Math.round(split)}%</output>
            </div>
          ) : null}
          <Fields columns={2} className="wc-fields">
            <Field label={strings.wash} htmlFor="wash" value={settings.wash}>
              <input id="wash" data-tool-input="wash" type="range" min={0} max={100} value={settings.wash}
                onChange={(event) => setLevel("wash", Number(event.target.value))}
                onPointerDown={beginGesture} onPointerUp={endGesture} onKeyDown={beginGesture} onKeyUp={endGesture} onBlur={endGesture} />
            </Field>
            <Field label={strings.detail} htmlFor="detail" value={settings.detail}>
              <input id="detail" data-tool-input="detail" type="range" min={0} max={100} value={settings.detail}
                onChange={(event) => setLevel("detail", Number(event.target.value))}
                onPointerDown={beginGesture} onPointerUp={endGesture} onKeyDown={beginGesture} onKeyUp={endGesture} onBlur={endGesture} />
            </Field>
            <Field label={strings.texture} htmlFor="texture" value={settings.texture}>
              <input id="texture" data-tool-input="texture" type="range" min={0} max={100} value={settings.texture}
                onChange={(event) => setLevel("texture", Number(event.target.value))}
                onPointerDown={beginGesture} onPointerUp={endGesture} onKeyDown={beginGesture} onKeyUp={endGesture} onBlur={endGesture} />
            </Field>
            <Field label={strings.ink} htmlFor="ink" value={inkLabel}>
              <select id="ink" data-tool-input="ink" value={settings.ink} onChange={(event) => {
                pushHistory({ ...settingsRef.current });
                setSettings({ ...settingsRef.current, ink: event.target.value as Ink });
              }}>
                <option value="off">{strings.inkOff}</option>
                <option value="on">{strings.inkOn}</option>
              </select>
            </Field>
            <Field label="Template" htmlFor="template">
              <select id="template" data-tool-input="template" value={template} onChange={(event) => pickTemplate(event.target.value as WatercolorTemplateId)}>
                {WC_TEMPLATES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
              </select>
            </Field>
          </Fields>
          <div className="wc-actions">
            <PrimaryAction data-action="export" data-jtbd-action="export-png" data-shipsite-export onClick={startExport} disabled={phase === "exporting"} aria-busy={phase === "exporting"}>
              {strings.wcExport}
            </PrimaryAction>
            <div className="wc-quiet">
              <button type="button" className="ss-secondary" data-action="compare" aria-pressed={compare} onClick={() => setCompare((value) => !value)}>
                {strings.beforeAfter}
              </button>
              <button type="button" className="ss-secondary" data-action="undo" onClick={undo} disabled={historyLen === 0}>
                {strings.undo}
              </button>
              <button type="button" className="ss-secondary" data-action="reset" onClick={reset} disabled={same(settings, DEFAULTS)}>
                {strings.reset}
              </button>
            </div>
          </div>
          {phase === "ready" ? (
            <p className="ss-hint wc-feedback" data-shipsite-review-prompt data-shipsite-moment="success">
              {strings.feedbackPrompt} <a href="/contact/">{strings.feedbackLink}</a> {strings.feedbackNote}
            </p>
          ) : null}
        </>
      )}
      <canvas ref={downloadCanvasRef} data-output="download" className="wc-download" aria-hidden="true" />
    </ToolFrame>
    </div>
  );
}
