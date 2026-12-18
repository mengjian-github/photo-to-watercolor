import { Section } from "@/components/Layout";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { renderCopy } from "@/lib/render-copy";
import type { NativeRouteProps } from "./registry";

// Real before/after pairs rendered from public/sample-lake.jpg by the site's
// own renderer (public/paint.js) at the editor's preview size, one shared
// 800x500 crop. Regenerate with: node scripts/make-guide-comparisons.mjs
type PairImage = { src: string; alt: string; caption: string };

const BASELINE_ALT =
  "The sample lake crop painted with the starting settings: Wash strength 55, Detail 60, Paper texture 25, Ink outlines Off.";

const PAIRS: Record<string, { before: PairImage; after: PairImage }> = {
  "same-photo": {
    before: {
      src: "/images/guide/guide-source.jpg",
      alt: "The bundled sample lake photo at the crop every comparison on this page uses.",
      caption: "The sample photo, cropped. Every pair below uses this exact crop.",
    },
    after: {
      src: "/images/guide/guide-baseline.jpg",
      alt: BASELINE_ALT,
      caption:
        "Baseline — the editor's starting settings: Wash strength 55, Detail 60, Paper texture 25, Ink outlines Off.",
    },
  },
  wash: {
    before: {
      src: "/images/guide/guide-baseline.jpg",
      alt: BASELINE_ALT,
      caption: "Before — Wash strength 55. Detail 60, Paper texture 25, Ink outlines Off.",
    },
    after: {
      src: "/images/guide/guide-wash.jpg",
      alt: "The same crop with Wash strength raised to 85; every other setting unchanged.",
      caption: "After — Wash strength 85. Every other control unchanged.",
    },
  },
  detail: {
    before: {
      src: "/images/guide/guide-baseline.jpg",
      alt: BASELINE_ALT,
      caption: "Before — Detail 60. Wash strength 55, Paper texture 25, Ink outlines Off.",
    },
    after: {
      src: "/images/guide/guide-detail.jpg",
      alt: "The same crop with Detail raised to 95; every other setting unchanged.",
      caption: "After — Detail 95. Every other control unchanged.",
    },
  },
  ink: {
    before: {
      src: "/images/guide/guide-baseline.jpg",
      alt: BASELINE_ALT,
      caption: "Before — Ink outlines Off. Wash strength 55, Detail 60, Paper texture 25.",
    },
    after: {
      src: "/images/guide/guide-ink.jpg",
      alt: "The same crop with Ink outlines switched On; every other setting unchanged.",
      caption: "After — Ink outlines On. Every other control unchanged.",
    },
  },
};

export function GuidePage({ content, config }: NativeRouteProps) {
  return (
    <>
      <SiteHeader config={config} currentPath="/guide/" />
      <main id="main" className="guide-page">
        <header className="page-intro ss-container">
          <h1>{content.h1}</h1>
          <p>{renderCopy(content.heroText)}</p>
        </header>
        {content.sections.map((section, index) => {
          const pair = PAIRS[section.id];
          return (
            <Section
              key={section.id}
              id={section.id}
              title={section.title}
              lead={renderCopy(section.body)}
              band={index % 2 === 1}
              className={section.id === "back-to-editor" ? "wc-back" : undefined}
            >
              {pair ? (
                <div className="wc-example-pair ss-full">
                  <figure className="wc-example">
                    <img
                      src={pair.before.src}
                      alt={pair.before.alt}
                      width="800"
                      height="500"
                      loading="lazy"
                      decoding="async"
                    />
                    <figcaption>{pair.before.caption}</figcaption>
                  </figure>
                  <figure className="wc-example">
                    <img
                      src={pair.after.src}
                      alt={pair.after.alt}
                      width="800"
                      height="500"
                      loading="lazy"
                      decoding="async"
                    />
                    <figcaption>{pair.after.caption}</figcaption>
                  </figure>
                </div>
              ) : null}
              {section.items ? (
              <div className="ss-points">
                {section.items.map((item) => (
                  <article key={item.title}>
                    <h3>{item.title}</h3>
                    <p>{renderCopy(item.body)}</p>
                  </article>
                ))}
              </div>
            ) : null}
            {section.steps ? (
                <ol className="ss-points">
                  {section.steps.map((step) => (
                    <li key={step.title}>
                      <h3>{step.title}</h3>
                      <p>{renderCopy(step.body)}</p>
                    </li>
                  ))}
                </ol>
              ) : null}
            </Section>
          );
        })}
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default GuidePage;
