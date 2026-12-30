"use client";

import { useEffect } from "react";

/**
 * Load the homepage's optional webfonts after the page has loaded and the
 * browser is idle (or after the visitor's first interaction). Other pages
 * keep PageRenderer's normal stylesheet path.
 */
export function DeferredFontLinks({ hrefs }: { hrefs: string[] }) {
  useEffect(() => {
    if (!hrefs.length) return;
    let idleId: number | undefined;
    let timeoutId: ReturnType<typeof globalThis.setTimeout> | undefined;
    let done = false;

    const load = () => {
      if (done) return;
      done = true;
      window.removeEventListener("load", schedule);
      window.removeEventListener("pointerdown", load);
      window.removeEventListener("keydown", load);
      window.removeEventListener("touchstart", load);
      if (idleId !== undefined && "cancelIdleCallback" in window) window.cancelIdleCallback(idleId);
      if (timeoutId !== undefined) globalThis.clearTimeout(timeoutId);

      const preconnect = (href: string, crossOrigin?: string) => {
        const link = document.createElement("link");
        link.rel = "preconnect";
        link.href = href;
        if (crossOrigin) link.crossOrigin = crossOrigin;
        link.dataset.deferredFont = "true";
        document.head.appendChild(link);
      };
      preconnect("https://fonts.googleapis.com");
      preconnect("https://fonts.gstatic.com", "anonymous");
      for (const href of hrefs) {
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = href;
        link.dataset.deferredFont = "true";
        document.head.appendChild(link);
      }
    };

    const schedule = () => {
      if (done || idleId !== undefined || timeoutId !== undefined) return;
      if ("requestIdleCallback" in window) {
        idleId = window.requestIdleCallback(load, { timeout: 2500 });
      } else {
        timeoutId = globalThis.setTimeout(load, 1200);
      }
    };

    // Waiting for load keeps the optional font request out of the critical
    // rendering path; interaction can discover it sooner without blocking UI.
    window.addEventListener("pointerdown", load, { once: true });
    window.addEventListener("keydown", load, { once: true });
    window.addEventListener("touchstart", load, { once: true, passive: true });
    if (document.readyState === "complete") schedule();
    else window.addEventListener("load", schedule, { once: true });

    return () => {
      window.removeEventListener("load", schedule);
      window.removeEventListener("pointerdown", load);
      window.removeEventListener("keydown", load);
      window.removeEventListener("touchstart", load);
      if (idleId !== undefined && "cancelIdleCallback" in window) window.cancelIdleCallback(idleId);
      if (timeoutId !== undefined) globalThis.clearTimeout(timeoutId);
    };
  }, [hrefs]);

  return null;
}
