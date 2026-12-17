// One document-level delegate for the site's selling-funnel marks.
export const eventAliases = Object.freeze({ paywall: "paywall_shown", paywall_view: "paywall_shown", cta: "cta_click", click: "cta_click", checkout: "cta_click", checkout_click: "cta_click" });
const MOMENTS = new Set(["wait", "result", "export", "limit", "page", "header", "tool", "pricing", "home"]);
let installed = false;
export function installShipsiteFunnel(track, mayReport = () => true) {
  if (installed || typeof document === "undefined") return;
  installed = true;
  const shown = new WeakSet();
  const allowed = (moment) => typeof moment === "string" && MOMENTS.has(moment);
  const clean = (el) => {
    const props = {};
    for (const key of ["moment", "offer", "variant", "experiment", "tier", "product"]) {
      const value = el.dataset[key === "tier" ? "shipsiteTier" : key === "product" ? "product" : key === "offer" ? "shipsiteOffer" : key === "moment" ? "shipsiteMoment" : key];
      if (value) props[key] = value;
    }
    if (el.dataset.shipsiteFunnel) props.funnel = el.dataset.shipsiteFunnel;
    return props;
  };
  const paywalls = () => document.querySelectorAll("[data-shipsite-paywall]");
  const showVisible = () => {
    if (!mayReport()) return;
    for (const el of paywalls()) {
      if (shown.has(el)) continue;
      const style = getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      if (style.display === "none" || style.visibility === "hidden" || rect.width === 0 || rect.height === 0) continue;
      if (rect.bottom < 0 || rect.top > innerHeight) continue;
      const moment = el.dataset.shipsiteMoment || "page";
      if (!allowed(moment)) continue;
      shown.add(el);
      track("paywall_shown", { ...clean(el), where: moment });
    }
  };
  document.addEventListener("click", (event) => {
    if (!mayReport()) return;
    const target = event.target instanceof Element ? event.target.closest("[data-shipsite-cta]") : null;
    if (!target) return;
    const moment = target.dataset.shipsiteMoment || "page";
    if (!allowed(moment)) return;
    track("cta_click", { ...clean(target), where: moment });
  }, true);
  const observer = new IntersectionObserver((entries) => { if (entries.some((entry) => entry.isIntersecting)) showVisible(); }, { threshold: 0.01 });
  const observeAll = () => { for (const el of paywalls()) observer.observe(el); showVisible(); };
  const mutations = new MutationObserver(observeAll);
  mutations.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["style", "class", "hidden"] });
  addEventListener("scroll", showVisible, { passive: true });
  addEventListener("resize", showVisible, { passive: true });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", observeAll, { once: true });
  else observeAll();
}
