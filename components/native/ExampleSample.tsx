"use client";

import { useRef, useState } from "react";

/**
 * The home page's standalone example: one sample control that paints the
 * site's own sample result into a canvas beside the before/after figures,
 * so a visitor can verify the output without leaving the section. Sample
 * interactions stay separate from the real editor above.
 */
export function ExampleSample({
  label,
  result,
}: {
  label: string;
  result: string;
}) {
  const imgRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [painted, setPainted] = useState(false);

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
    canvas.getContext("2d")?.drawImage(img, 0, 0);
    setPainted(true);
  }

  return (
    <div className="wc-example-demo ss-full">
      <p className="wc-example-action">
        <button type="button" className="wc-sample" data-demo-sample onClick={() => { void paint(); }}>
          {label}
        </button>
      </p>
      <img ref={imgRef} src="/example-after.jpg" alt="" aria-hidden="true" className="wc-example-source" loading="lazy" />
      <canvas
        ref={canvasRef}
        className="wc-example-canvas"
        role="img"
        aria-label={result}
        hidden={!painted}
      />
      <p className="wc-example-result" data-demo-result hidden={!painted}>{result}</p>
    </div>
  );
}
