import type { NativeRouteProps } from "./registry";
import { Cards, Closing, Faq, HeroTool, Points, Section } from "@/components/Layout";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { WatercolorTool } from "./WatercolorTool";
import { uiStringsFor } from "@/lib/ui-strings";
import { renderCopy } from "@/lib/render-copy";

export function HomePage({ content, config }: NativeRouteProps) {
  const ui = uiStringsFor(config.language);
  const sections = content.sections;
  const last = sections.at(-1);

  return (
    <>
      <SiteHeader config={config} currentPath="/" />
      <main id="main">
        <HeroTool title={content.h1} intro={content.heroText}>
          <WatercolorTool
            strings={ui}
            chooseLabel={ui.choosePhoto}
            sampleLabel={ui.exampleChoose}
          />
        </HeroTool>

        {sections.slice(0, -1).map((section, index) => {
          // The two photography-composition guides are depth, not a decision the
          // visitor makes here. Keep every word and item, but fold them behind a
          // labeled disclosure so the home reads at a glance; the full guide opens
          // in place (the kit's FAQ pattern) rather than lengthening the page.
          if (section.id === "scene-adjustments" || section.id === "choose-a-frame" || section.id === "paper-and-color") {
            return (
              <Section key={section.id} id={section.id} className="ss-depth">
                <details className="ss-faq-item">
                  <summary>{section.title}</summary>
                  <div className="ss-faq-answer">
                    <p>{renderCopy(section.body)}</p>
                    {section.id === "scene-adjustments" && section.items ? (
                      <Cards>
                        {section.items.map((item) => (
                          <article className="wc-card" key={item.title}>
                            <h3>{item.title}</h3>
                            <p>{renderCopy(item.body)}</p>
                          </article>
                        ))}
                      </Cards>
                    ) : null}
                    {section.id !== "scene-adjustments" && section.items ? (
                      <div className="ss-points">
                        {section.items.map((item) => (
                          <article key={item.title}>
                            <h3>{item.title}</h3>
                            <p>{renderCopy(item.body)}</p>
                          </article>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </details>
              </Section>
            );
          }
          return (
          <Section
            key={section.id}
            id={section.id}
            title={section.title}
            lead={section.body}
          >
            {index === 0 ? (
              <div className="wc-example" data-product-demo="public-sample">
                <div className="wc-example-head ss-full">
                  <h3>{ui.exampleTitle}</h3>
                  <a href="#editor">{ui.exampleChoose}</a>
                </div>
                <div className="wc-example-pair ss-full">
                  <figure>
                    <img src="/example-before.jpg" alt={ui.exampleOriginalAlt} width="900" height="563" loading="lazy" />
                    <figcaption>{ui.exampleOriginal}</figcaption>
                  </figure>
                  <figure>
                    <img src="/example-after.jpg" alt={ui.examplePaintedAlt} width="900" height="563" loading="lazy" />
                    <figcaption>{ui.examplePainted}</figcaption>
                  </figure>
                </div>
              </div>
            ) : null}
            {section.id === "scene-adjustments" && section.items ? (
              <Cards>
                {section.items.map((item) => (
                  <article className="wc-card" key={item.title}>
                    <h3>{item.title}</h3>
                    <p>{renderCopy(item.body)}</p>
                  </article>
                ))}
              </Cards>
            ) : null}
            {section.id !== "scene-adjustments" && section.items ? (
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
            {section.id === "studio" ? (
              <a className="ss-text-link" href="/pricing/">{ui.studioPricing}</a>
            ) : null}
          </Section>
          );
        })}

        {content.faq?.length ? (
          <Section id="faq" title={ui.faqTitle}>
            <Faq items={content.faq.map((entry) => ({ question: entry.question, answer: entry.answer }))} />
          </Section>
        ) : null}
        {last ? (
          <Closing
            id={last.id}
            title={last.title}
            line={last.body}
            action={<a className="ss-button ss-primary" href="#editor">{ui.paintPhoto}</a>}
          />
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default HomePage;
