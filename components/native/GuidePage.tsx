import { Closing, Section } from "@/components/Layout";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { renderCopy } from "@/lib/render-copy";
import type { NativeRouteProps } from "./registry";

// Real before/after pairs rendered from public/sample-lake.jpg by the site's
// own renderer (public/paint.js) at the editor's preview size, one shared
// 800x500 crop. Regenerate with: node scripts/make-guide-comparisons.mjs
type PairImage = { src: string; alt: string; caption: string };

const BASELINE_ALT =
  "The sample lake crop painted with the editor's starting settings.";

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
        "Baseline: the editor's starting settings, stated above.",
    },
  },
  wash: {
    before: {
      src: "/images/guide/guide-wash.jpg",
      alt: "The same crop with Wash strength raised to 85; every other setting unchanged.",
      caption: "Before: Wash strength 85",
    },
    after: {
      src: "/images/guide/guide-baseline.jpg",
      alt: BASELINE_ALT,
      caption: "After: Wash strength 55",
    },
  },
  detail: {
    before: {
      src: "/images/guide/guide-detail.jpg",
      alt: "The same crop with Detail raised to 95; every other setting unchanged.",
      caption: "Before: Detail 95",
    },
    after: {
      src: "/images/guide/guide-baseline.jpg",
      alt: BASELINE_ALT,
      caption: "After: Detail 60",
    },
  },
  ink: {
    before: {
      src: "/images/guide/guide-ink.jpg",
      alt: "The same crop with Ink outlines switched On; every other setting unchanged.",
      caption: "Before: Ink outlines On",
    },
    after: {
      src: "/images/guide/guide-baseline.jpg",
      alt: BASELINE_ALT,
      caption: "After: Ink outlines Off",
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
              <div className="ss-stack ss-full">
                {section.items.map((item) => (
                  <article className="ss-flow" key={item.title}>
                    <h3>{item.title}</h3>
                    <p>{renderCopy(item.body)}</p>
                  </article>
                ))}
              </div>
            ) : null}
            {section.steps ? (
                <ol className="ss-points ss-full">
                  {section.steps.map((step) => (
                    <li key={step.title}>
                      <div className="ss-sidebar">
                        <h3>{step.title}</h3>
                        <p>{renderCopy(step.body)}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : null}
            </Section>
          );
        })}
        <Closing
          id="photo-to-painting"
          title="More painting options"
          line={
            <>
              This guide covers one editor's settings. The{" "}
              <a href="/photo-to-painting/">photo to painting page</a> compares
              approaches and helps you pick, tune and check a print size. For
              faces, the{" "}
              <a href="/photo-to-watercolor-portrait/">
                photo to watercolor portrait
              </a>{" "}
              page starts the same editor at a portrait preset for clean skin
              tones.
            </>
          }
          action={
            <a className="ss-button ss-primary" href="/photo-to-painting/">
              Photo to painting
            </a>
          }
        />
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default GuidePage;
