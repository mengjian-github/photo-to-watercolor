import { useRef, useState, type ReactNode } from "react";
import { Faq, HeroTool, Section } from "@/components/Layout";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { renderCopy } from "@/lib/render-copy";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";
import { WatercolorTool, WC_TEMPLATES, type WatercolorTemplateId } from "./WatercolorTool";

// The gallery figures the settings-compared copy describes: each one is a real
// render of the site's own sample photo from the engine this page ships, at the
// editor's starting size (800x500, matching the sample aspect). Regenerate with
// scripts/make-guide-comparisons.mjs if the engine changes.
type TemplateFigure = { src: string; alt: string };

const TEMPLATE_FIGURES: Record<string, TemplateFigure> = {
  default: {
    src: "/images/guide/guide-baseline.jpg",
    alt: "The sample photo painted with the engine's default balanced settings.",
  },
  wash: {
    src: "/images/guide/guide-wash.jpg",
    alt: "The same photo with wash strength raised for deeper pooling and colour bleed.",
  },
  detail: {
    src: "/images/guide/guide-detail.jpg",
    alt: "The same photo with more detail and paper grain added.",
  },
  ink: {
    src: "/images/guide/guide-ink.jpg",
    alt: "The same photo with drawn ink outlines over the subject's contours.",
  },
};

const TEMPLATE_IDS_BY_SECTION_ORDER: WatercolorTemplateId[] = ["default", "wash", "detail", "ink"];

export function PhotoToPaintingPage({ content, config }: NativeRouteProps) {
  const ui = uiStringsFor(config.language);
  const sections = content.sections;
  const last = sections.at(-1);
  const [template, setTemplate] = useState<WatercolorTemplateId>("default");
  const editorRef = useRef<HTMLDivElement | null>(null);

  // Opening a template from the gallery moves the visitor to the editor with
  // that template active: the photo, the settings and any unsaved work stay as
  // they are, because the pick never touches the photo or the history.
  const pickTemplate = (id: WatercolorTemplateId) => {
    setTemplate(id);
    editorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    editorRef.current?.focus({ preventScroll: true });
  };

  const visualFor = (id: string): ReactNode => {
    if (id === "settings-compared") {
      const items =
        sections.find((section) => section.id === "settings-compared")?.items ?? [];
      return (
        <div className="ss-cards ss-full" data-columns="1" data-odd={items.length % 2 === 1 ? "" : undefined}>
          {items.map((item, index) => {
            const templateId = TEMPLATE_IDS_BY_SECTION_ORDER[index] ?? "default";
            const figure = TEMPLATE_FIGURES[templateId];
            return (
              <div key={item.title}>
                {figure ? (
                  <img
                    src={figure.src}
                    alt={figure.alt}
                    width="800"
                    height="500"
                    loading="lazy"
                    decoding="async"
                  />
                ) : null}
                <h3>{item.title}</h3>
                <p>{item.body}</p>
                <button type="button" onClick={() => pickTemplate(templateId)}>
                  Open in the editor
                </button>
              </div>
            );
          })}
        </div>
      );
    }
    if (id === "print-check") {
      return (
        <div className="ss-scroll">
          <table className="ss-table">
            <thead>
              <tr>
                <th>Export pixels</th>
                <th>At 300 ppi</th>
                <th>Print size</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>4,096 × 2,731</td>
                <td>÷ 300</td>
                <td>13.7 × 9.1 inches</td>
              </tr>
              <tr>
                <td>3,600 × 2,400</td>
                <td>÷ 300</td>
                <td>12 × 8 inches</td>
              </tr>
            </tbody>
          </table>
        </div>
      );
    }
    return null;
  };

  return (
    <>
      <SiteHeader config={config} currentPath="/photo-to-painting/" />
      <main id="main">
        <HeroTool title={content.h1} intro={content.heroText}>
          <div ref={editorRef} tabIndex={-1} style={{ outline: "none" }}>
            <WatercolorTool
              strings={ui}
              chooseLabel={ui.choosePhoto}
              sampleLabel={ui.exampleChoose}
              template={template}
              onTemplateChange={setTemplate}
              onTemplatePick={pickTemplate}
            />
          </div>
        </HeroTool>

        {sections.slice(0, -1).map((section) => (
          <Section
            key={section.id}
            id={section.id}
            title={section.title}
            lead={renderCopy(section.body)}
            aside={visualFor(section.id)}
          >
            {section.id === "walkthrough" ? (
              <a className="ss-text-link" href="/guide/">{ui.guideLink}</a>
            ) : null}
            {section.id === "choose-a-method" ? (
              <a className="ss-text-link" href="/guide/">{ui.guideLink}</a>
            ) : null}
          </Section>
        ))}

        {content.faq?.length ? (
          <Section id="faq" title={ui.faqTitle}>
            <Faq items={content.faq.map((entry) => ({ question: entry.question, answer: entry.answer }))} />
          </Section>
        ) : null}

        {last ? (
          <Section
            id={last.id}
            title={last.title}
            lead={renderCopy(last.body)}
            footer={
              <div className="ss-cta">
                <a className="ss-button ss-primary" href="#editor">{ui.paintPhoto}</a>
                <a className="ss-button ss-secondary" href="/guide/">{ui.backToEditor}</a>
              </div>
            }
          />
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default PhotoToPaintingPage;
