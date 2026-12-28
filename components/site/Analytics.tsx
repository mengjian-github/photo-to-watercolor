"use client";

import { useEffect } from "react";
import { siteConfig } from "@/lib/site-config";

/* The owner's connected analytics, injected on the production build only.
   Scripts are appended as real elements; every vendor bootstrap runs as
   ordinary code in this effect — never as inline script text. Once per page
   load, guarded by window.__shipsiteAnalytics. */
export type AnalyticsTags = {
  ga4?: string;
  gtm?: string;
  clarity?: string;
  cloudflare?: string;
  plausible?: { src?: string; domain?: string } | null;
};

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    clarity?: ((...args: unknown[]) => void) & { q?: unknown[] };
    __shipsiteAnalytics?: boolean;
  }
}

export function Analytics() {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production" || window.__shipsiteAnalytics) return;
    const tags = siteConfig.analyticsTags;
    if (!tags || (!tags.ga4 && !tags.gtm && !tags.clarity && !tags.cloudflare && !tags.plausible?.domain)) return;
    window.__shipsiteAnalytics = true;
    const load = (src: string, attrs: Record<string, string> = {}, defer = false) => {
      const script = document.createElement("script");
      script.src = src;
      script.async = !defer;
      script.defer = defer;
      for (const [name, value] of Object.entries(attrs)) script.setAttribute(name, value);
      document.head.appendChild(script);
    };
    if (tags.ga4) {
      window.dataLayer = window.dataLayer || [];
      window.gtag = function gtag(...args: unknown[]) {
        window.dataLayer!.push(args);
      };
      window.gtag("js", new Date());
      window.gtag("config", tags.ga4);
      load(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(tags.ga4)}`);
    }
    if (tags.gtm) {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      load(`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(tags.gtm)}`);
    }
    if (tags.clarity) {
      window.clarity =
        window.clarity ||
        function (...args: unknown[]) {
          (window.clarity!.q = window.clarity!.q || []).push(args);
        };
      load(`https://www.clarity.ms/tag/${encodeURIComponent(tags.clarity)}`);
    }
    if (tags.cloudflare) {
      load("https://static.cloudflareinsights.com/beacon.min.js", {
        "data-cf-beacon": JSON.stringify({ token: tags.cloudflare }),
      });
    }
    if (tags.plausible?.domain && tags.plausible.src) {
      try {
        const src = new URL(tags.plausible.src);
        if (src.protocol === "https:") {
          load(src.toString(), { "data-domain": tags.plausible.domain }, true);
        }
      } catch {
        // An unparseable or non-https Plausible URL is skipped.
      }
    }
  }, []);
  return null;
}
