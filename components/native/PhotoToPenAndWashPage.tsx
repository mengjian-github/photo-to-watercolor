import { Cards, Faq, HeroTool, Section } from "@/components/Layout";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { renderCopy } from "@/lib/render-copy";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";
import { WATERCOLOR_DEFAULTS, WatercolorTool } from "./WatercolorTool";

// The look this page sells, preloaded in the editor: ink outlines on, a
// mid-low wash strength and light paper grain. The quiet switch beside the
// preset jumps between this look and the plain watercolor default.
const PEN_AND_WASH = { wash: 35, detail: 60, texture: 15, ink: "on" as const };

export function PhotoToPenAndWashPage({ content, config }: NativeRouteProps) {
  const ui = uiStringsFor(config.language);
  const sections = content.sections ?? [];

  return (
    <>
      <SiteHeader config={config} currentPath="/photo-to-pen-and-wash/" />
      <main id="main" className="photo-to-pen-and-wash-page">
        <HeroTool id="penwash-hero" title={content.h1} intro={renderCopy(content.heroText)}>
          <WatercolorTool
            strings={ui}
            chooseLabel={ui.choosePhoto}
            sampleLabel={ui.exampleChoose}
            templateLabel={ui.styleLabel}
            templates={[
              { id: "pen-and-wash", label: ui.stylePenWash, settings: PEN_AND_WASH },
              { id: "watercolor", label: ui.styleWatercolor, settings: WATERCOLOR_DEFAULTS },
            ]}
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
              // Three cards side by side leave about 30 characters a line for
              // these long items. A group of three reads as stacked items
              // instead, at the page's 80ch measure; other counts stay cards.
              section.items.length === 3 ? (
                <div className="pw-items">
                  {section.items.map((item) => (
                    <article key={item.title}>
                      <h3>{item.title}</h3>
                      <p>{renderCopy(item.body)}</p>
                    </article>
                  ))}
                </div>
              ) : (
                <Cards>
                  {section.items.map((item) => (
                    <article key={item.title} className="ss-card">
                      <h3>{item.title}</h3>
                      <p>{renderCopy(item.body)}</p>
                    </article>
                  ))}
                </Cards>
              )
            ) : null}
          </Section>
        ))}

        {content.faq?.length ? (
          <Section id="faq" title={content.faqTitle || ui.faqTitle}>
            <Faq items={content.faq.map((entry) => ({ question: entry.question, answer: entry.answer }))} />
          </Section>
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default PhotoToPenAndWashPage;
