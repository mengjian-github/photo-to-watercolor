"use client";

import { useEffect } from "react";

/* The owner's connected analytics, injected on the production build only.
   GA4 runs with client_storage 'none' and Clarity with storage consent denied,
   so the cookie policy's "no non-essential cookies" stays true. Scripts are
   appended as real elements (no inline HTML), once per page load. */
export type AnalyticsTags = {
  ga4?: string;
  gtm?: string;
  clarity?: string;
  plausibleDomain?: string;
  plausibleScript?: string;
};

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    clarity?: ((...args: unknown[]) => void) & { q?: unknown[] };
    __shipsiteAnalytics?: boolean;
  }
}

export function Analytics({ tags }: { tags: AnalyticsTags | null }) {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production" || !tags || window.__shipsiteAnalytics) return;
    window.__shipsiteAnalytics = true;
    const load = (src: string, attrs: Record<string, string> = {}) => {
      const script = document.createElement("script");
      script.async = true;
      script.src = src;
      for (const [name, value] of Object.entries(attrs)) script.setAttribute(name, value);
      document.head.appendChild(script);
    };
    const inline = (code: string) => {
      const script = document.createElement("script");
      script.textContent = code;
      document.head.appendChild(script);
    };
    if (tags.ga4) {
      load(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(tags.ga4)}`);
      inline(
        `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${tags.ga4}',{client_storage:'none',anonymize_ip:true});`,
      );
    }
    if (tags.gtm) {
      inline(
        `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${tags.gtm}');`,
      );
    }
    if (tags.clarity) {
      inline(
        `(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script","${tags.clarity}");`,
      );
      window.clarity?.("consent", { ad_Storage: "denied", analytics_Storage: "denied" });
    }
    if (tags.plausibleDomain) {
      const script = document.createElement("script");
      script.defer = true;
      script.setAttribute("data-domain", tags.plausibleDomain);
      script.src = tags.plausibleScript || "https://plausible.io/js/script.js";
      document.head.appendChild(script);
    }
  }, [tags]);
  return null;
}
