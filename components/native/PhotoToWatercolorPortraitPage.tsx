import { Closing, Faq, HeroTool, Section } from "@/components/Layout";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { renderCopy } from "@/lib/render-copy";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";
import { WatercolorTool } from "./WatercolorTool";

// The approved copy links /photo-to-painting/ and /guide/ in prose with
// markdown; renderCopy turns those into anchors.
export function PhotoToWatercolorPortraitPage({ content, config }: NativeRouteProps) {
  const ui = uiStringsFor(config.language);
  const sections = content.sections ?? [];

  return (
    <>
      <SiteHeader config={config} currentPath="/photo-to-watercolor-portrait/" />
      <main id="main" className="photo-to-watercolor-portrait-page">
        <HeroTool id="portrait-hero" title={content.h1} intro={renderCopy(content.heroText)}>
          <WatercolorTool
            strings={ui}
            chooseLabel={ui.choosePhoto}
            sampleLabel={ui.exampleChoose}
          />
        </HeroTool>

        {sections.map((section) => (
          <Section
            key={section.id}
            id={section.id}
            title={section.title}
            lead={section.body ? renderCopy(section.body) : undefined}
          >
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
          </Section>
        ))}

        {content.faq?.length ? (
          <>
            <Section id="faq" title={content.faqTitle || ui.faqTitle}>
              <Faq items={content.faq.map((entry) => ({ question: entry.question, answer: entry.answer }))} />
            </Section>
            <Closing
              id="closing"
              title={ui.closingTitle}
              line={ui.closingLine}
              action={<a className="ss-button ss-primary" href="#portrait-hero">{ui.choosePhoto}</a>}
            />
          </>
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default PhotoToWatercolorPortraitPage;
