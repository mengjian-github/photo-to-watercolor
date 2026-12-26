"use client";
// Site-owned CTA click reporting: the platform selling funnel gates cta_click on
// linked measurement (session mode), which this site does not use, so the site
// reports each buy/CTA press itself at the moment it happens, via track() without
// the kit option (that is what POSTs to /api/_site/events and lands in D1).
import { useEffect } from "react";
import { mayReport, track } from "@/lib/shipsite-events";

const CONTROLS = "[data-shipsite-cta], [data-shipsite-checkout], a[href*='/api/pay/checkout']";

export function CtaTracker() {
  useEffect(() => {
    function onPress(event: MouseEvent) {
      if (!mayReport()) return;
      if (!(event.target instanceof Element)) return;
      const el = event.target.closest(CONTROLS);
      if (!el) return;
      const props: Record<string, unknown> = {
        moment: el.closest("[data-shipsite-paywall]") ? "paywall" : "page",
      };
      const product = el.closest("[data-product]")?.getAttribute("data-product");
      if (product) props.plan_id = product;
      const offer = el.closest("[data-shipsite-offer]")?.getAttribute("data-shipsite-offer");
      if (offer) props.offer_id = offer;
      track("cta_click", props);
    }
    document.addEventListener("click", onPress, true);
    return () => document.removeEventListener("click", onPress, true);
  }, []);
  return null;
}
