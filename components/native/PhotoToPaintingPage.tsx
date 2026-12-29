import { Cards, Faq, HeroTool, Section } from "@/components/Layout";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { renderCopy } from "@/lib/render-copy";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";
import { WatercolorTool } from "./WatercolorTool";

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
  const beforePrinting = content.beforePrinting;
  const whichPhotos = content.whichPhotos;
  const faqExtra = content.faqExtra?.items ?? [];
  const first = sections[0];
  const gallery = sections.find((section) => section.id === "painted-examples");
  const last = sections.at(-1);

  return (
    <>
      <SiteHeader config={config} currentPath="/photo-to-painting/" />
      <main id="main" className="photo-to-painting-page">
        <HeroTool id="painting-hero" title={content.h1} intro={renderCopy(content.heroText)}>
          <WatercolorTool
            strings={ui}
            chooseLabel={ui.choosePhoto}
            sampleLabel={ui.exampleChoose}
          />
        </HeroTool>

        {first ? (
          <Section id={first.id} title={first.title} lead={first.body}>
            <div className="ss-points ss-full">
              {first.items?.map((item) => (
                <article key={item.title}>
                  <h3>{item.title}</h3>
                  <p>{renderCopy(item.body)}</p>
                </article>
              ))}
            </div>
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
            {section.id === "painters-vocabulary" ? (
              <figure className="ss-full wc-figure">
                <div className="wc-graded-scale" aria-hidden="true" />
                <figcaption>
                  From dark to pale: a graded wash travels through one continuous range of tone, a glaze thins that tone into a transparent layer, and scumbling breaks it into dry, dragged strokes.
                </figcaption>
              </figure>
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

        {beforePrinting ? (
          <Section id={beforePrinting.id ?? "before-printing"} title={beforePrinting.title} lead={beforePrinting.lead ?? beforePrinting.body} band>
            <ol className="ss-points ss-full">
              {(beforePrinting.items ?? []).map((item) => (
                <li key={item.title}>
                  <div className="ss-sidebar">
                    <h3>{item.title}</h3>
                    <p>{renderCopy(item.body)}</p>
                  </div>
                </li>
              ))}
            </ol>
            <table className="ss-full wc-print-sizes">
              <caption>What a full-resolution export prints, at 300 DPI</caption>
              <thead>
                <tr><th scope="col">Print</th><th scope="col">Size</th><th scope="col">Pixels needed</th></tr>
              </thead>
              <tbody>
                <tr><td>Postcard</td><td>4 × 6 in</td><td>1200 × 1800 px</td></tr>
                <tr><td>A4 sheet</td><td>8.3 × 11.7 in</td><td>2480 × 3508 px</td></tr>
                <tr><td>A3 sheet</td><td>11.7 × 16.5 in</td><td>3508 × 4961 px</td></tr>
                <tr><td>Phone photo, long edge</td><td>—</td><td>about 4000 px</td></tr>
              </tbody>
            </table>
            {beforePrinting.sources?.length ? (
              <div className="ss-flow ss-full">
                <h3>References (external sources)</h3>
                <ul className="wc-items">
                  {beforePrinting.sources.map((source) => (
                    <li key={source.url}>
                      <a href={source.url} target="_blank" rel="noopener noreferrer">{source.label}</a>
                      {source.note ? <span> — {renderCopy(source.note)}</span> : null}
                    </li>
                  ))}
                </ul>
                {beforePrinting.sourcesNote ? <p>{renderCopy(beforePrinting.sourcesNote)}</p> : null}
              </div>
            ) : null}
          </Section>
        ) : null}

        {whichPhotos ? (
          <Section id={whichPhotos.id ?? "which-photos"} title={whichPhotos.title} lead={whichPhotos.lead ?? whichPhotos.body}>
            <div className="ss-points ss-full">
              {(whichPhotos.items ?? []).map((item) => (
                <article key={item.title}>
                  <h3>{item.title}</h3>
                  <p>{renderCopy(item.body)}</p>
                </article>
              ))}
            </div>
            {whichPhotos.guideLink ? <p className="ss-full">{renderCopy(whichPhotos.guideLink)}</p> : null}
            {whichPhotos.examples?.length ? (
              <div className="ss-full">
                <div className="ss-cards">
                  {whichPhotos.examples.map((example) => (
                    <article className="ss-card" key={example.title}>
                      <div className="wc-example-pair">
                        <figure className="wc-example">
                          <img src={example.before} alt={example.beforeAlt} width="900" height="563" loading="lazy" decoding="async" />
                          <figcaption>{ui.exampleOriginal}</figcaption>
                        </figure>
                        <figure className="wc-example">
                          <img src={example.after} alt={example.afterAlt} width="900" height="563" loading="lazy" decoding="async" />
                          <figcaption>{ui.examplePainted}</figcaption>
                        </figure>
                      </div>
                      <h3>{example.title}</h3>
                    </article>
                  ))}
                </div>
              </div>
            ) : null}
          </Section>
        ) : null}

        {last && last.id !== content.backToEditor?.id ? (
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
            <p className="ss-full">
              Working from a face rather than a scene? The{" "}
              <a className="ss-text-link" href="/photo-to-watercolor-portrait/">
                photo to watercolor portrait
              </a>{" "}
              page starts this same editor at the portrait preset.
            </p>
            <p className="ss-full">
              Want ink outlines first with a light wash on top? The{" "}
              <a className="ss-text-link" href="/photo-to-pen-and-wash/">
                pen and wash
              </a>{" "}
              page starts this same editor at the pen-and-wash preset.
            </p>
          </Section>
        ) : null}

        {content.faq?.length ? (
          <Section id="faq" title={content.faqTitle || ui.faqTitle}>
            <Faq items={content.faq.map((entry) => ({ question: entry.question, answer: entry.answer }))} />
          </Section>
        ) : null}

        {faqExtra.length ? (
          <Section id="faq-extra" title={content.faqExtra?.title}>
            <Faq items={content.faqExtra?.items.map((entry) => ({ question: entry.q, answer: entry.a })) ?? []} />
          </Section>
        ) : null}

        {content.backToEditor ? (
          <Section id={content.backToEditor.id ?? "back-to-the-editor"} title={content.backToEditor.title} lead={renderCopy(content.backToEditor.body)} band>
            <p className="ss-full">
              <a className="ss-text-link" href="#editor">{ui.backToEditor}</a>
            </p>
          </Section>
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default PhotoToPaintingPage;
