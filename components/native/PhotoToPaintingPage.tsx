import { Cards, Faq, Section } from "@/components/Layout";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { renderCopy } from "@/lib/render-copy";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";

// Equal-width gallery cards: the site's own before/after pair (the same two
// images the editor and the home example show) at every card's top, so each
// card reads as a finished painting and the pair stays inside one card slot.
const GALLERY: { id: string; alt: string }[] = [
  { id: "same-photo", alt: "The sample lake photo and the same photo as a watercolor." },
  { id: "wash", alt: "The sample lake photo and a wash-first watercolor of it." },
  { id: "detail", alt: "The sample lake photo and a detail-first watercolor of it." },
  { id: "ink", alt: "The sample lake photo and an inked watercolor of it." },
];

export function PhotoToPaintingPage({ content, config }: NativeRouteProps) {
  const ui = uiStringsFor(config.language);
  const sections = content.sections;
  const first = sections[0];
  const gallery = sections.find((section) => section.id === "painted-examples");
  const last = sections.at(-1);

  return (
    <>
      <SiteHeader config={config} currentPath="/photo-to-painting/" />
      <main id="main" className="photo-to-painting-page">
        <header className="page-intro ss-container">
          <h1>{content.h1}</h1>
          <p>{renderCopy(content.heroText)}</p>
        </header>

        {first ? (
          <Section id={first.id} title={first.title} lead={first.body} band>
            <div className="ss-points ss-full">
              {first.items?.map((item) => (
                <article key={item.title}>
                  <h3>{item.title}</h3>
                  <p>{renderCopy(item.body)}</p>
                </article>
              ))}
            </div>
            <p className="ss-full">
              <a className="ss-button ss-primary" href="/#editor">
                {ui.openFreeEditor}
              </a>
            </p>
          </Section>
        ) : null}

        {gallery ? (
          <Section id={gallery.id} title={gallery.title} lead={gallery.body}>
            <Cards>
              {GALLERY.map((entry) => (
                <article className="ss-card" key={entry.id}>
                  <div className="wc-example-pair">
                    <figure className="wc-example">
                      <img
                        src="/example-before.jpg"
                        alt={`${entry.alt} Original photograph.`}
                        width="900"
                        height="563"
                        loading="lazy"
                        decoding="async"
                      />
                      <figcaption>{ui.exampleOriginal}</figcaption>
                    </figure>
                    <figure className="wc-example">
                      <img
                        src="/example-after.jpg"
                        alt={`${entry.alt} Watercolor painting.`}
                        width="900"
                        height="563"
                        loading="lazy"
                        decoding="async"
                      />
                      <figcaption>{ui.examplePainted}</figcaption>
                    </figure>
                  </div>
                  <h3>{gallery.items?.find((item) => item.title.toLowerCase().includes(entry.id === "same-photo" ? "same" : entry.id))?.title ?? ui.exampleTitle}</h3>
                  <p>{renderCopy(gallery.items?.find((item) => item.title.toLowerCase().includes(entry.id === "same-photo" ? "same" : entry.id))?.body ?? "")}</p>
                </article>
              ))}
            </Cards>
          </Section>
        ) : null}

        {sections.slice(1, -1).map((section) => (
          <Section key={section.id} id={section.id} title={section.title} lead={section.body}>
            {section.items ? (
              <div className="ss-points ss-full">
                {section.items.map((item) => (
                  <article key={item.title}>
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
        ))}

        {content.faq?.length ? (
          <Section id="faq" title={ui.faqTitle}>
            <Faq items={content.faq.map((entry) => ({ question: entry.question, answer: entry.answer }))} />
          </Section>
        ) : null}

        {last ? (
          <Section id={last.id} title={last.title} lead={last.body} band>
            <p className="ss-full">
              <a className="ss-button ss-primary" href="/#editor">
                {ui.openFreeEditor}
              </a>
            </p>
            <p className="ss-full">
              <a className="ss-text-link" href="/guide/">
                {ui.guideLink}
              </a>
            </p>
          </Section>
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default PhotoToPaintingPage;
