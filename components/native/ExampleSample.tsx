"use client";

import { useRef, useState } from "react";
import { formatMessage } from "@/lib/ui-strings";

/**
 * The home page's standalone example: one sample control that paints the
 * site's own sample result into a canvas beside the before/after figures,
 * so a visitor can verify the output without leaving the section. Sample
 * interactions stay separate from the real editor above.
 */
export function ExampleSample({
  label,
  result,
  sourceAlt,
}: {
  label: string;
  result: string;
  /** Text alternative for the sample painting this control reads. */
  sourceAlt: string;
}) {
  const imgRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [caption, setCaption] = useState("");

  async function paint() {
    const img = imgRef.current;
    const canvas = canvasRef.current;
    if (!img || !canvas) return;
    try {
      await img.decode();
    } catch {
      return;
    }
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(img, 0, 0);
    setCaption(formatMessage(result, { width: canvas.width, height: canvas.height }));
  }

  return (
    <div className="wc-example-demo ss-full">
      <p className="wc-example-action">
        <button type="button" className="wc-sample" data-demo-sample onClick={() => { void paint(); }}>
          {label}
        </button>
      </p>
      <img ref={imgRef} src="/example-after.jpg" alt={sourceAlt} className="wc-example-source" width="900" height="563" loading="lazy" decoding="async" fetchPriority="low" />
      <canvas
        ref={canvasRef}
        className="wc-example-canvas"
        role="img"
        aria-label={caption || undefined}
        hidden={!caption}
      />
      <p className="wc-example-result" data-demo-result hidden={!caption}>{caption}</p>
    </div>
  );
}
