/* /photo-to-watercolor-styles/: the same four looks on one photo, side by
   side, with the decoupled wash / detail / ink controls beneath it. Every
   word comes from content/photo-to-watercolor-styles.json; nothing here
   rewrites it. */
"use client";

import { useRef, useState } from "react";
import { Faq, Section, type FaqEntry } from "@/components/Layout";
import { WatercolorTool } from "@/components/native/WatercolorTool";
import { uiStringsFor } from "@/lib/ui-strings";
import type { Route, SiteConfig } from "@/lib/content";
import type { NativeRouteProps } from "@/components/native/registry";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import type { PageContent } from "@/lib/content";

type Content = PageContent & {
  sectionIntro?: string;
  sectionKicker?: string;
  tool?: { intro?: string; emptyText?: string; actions?: { choose?: string; trySample?: string } };
  closing?: { title?: string; line?: string; action?: { label?: string; href?: string } };
};

/** The editor's own presets, in the order the copy names them; the page's four
 *  style cards pair with them so a card's "Try it" opens the editor at that
 *  look. The editor's control beside the preset stays the quiet switch it is. */
const editorPresets = [
  { value: "loose", label: "Loose Wash" },
  { value: "pen", label: "Pen and Wash" },
  { value: "detail", label: "Fine Detail" },
  { value: "soft", label: "Soft Edge" },
] as const;

export function PhotoToWatercolorStylesPage({ route, content, config }: NativeRouteProps) {
  const typed = content as Content;
  const strings = uiStringsFor(config.language);
  const introRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<string>(editorPresets[0].value);

  /** Open the editor at a card's look: the photo and every edit already in the
   *  tool stay as they are; only the quiet preset switches, then the editor
   *  comes into view under the visitor's own hand. */
  const openStyle = (value: string) => (event: React.MouseEvent) => {
    event.preventDefault();
    setActive(value);
    window.requestAnimationFrame(() => {
      introRef.current?.scrollIntoView({ block: "center" });
      introRef.current?.focus({ preventScroll: true });
    });
  };

  // The four style cards, in copy order, each paired with the preset it opens.
  const looks = typed.sections
    .find((section) => section.id === "editor")?.items ?? [];
  const backHref = "/photo-to-painting/";

  const faqItems: FaqEntry[] = (typed.faq ?? []).map((entry) => ({
    question: entry.question,
    answer: entry.answer,
  }));

  return (
    <>
      <SiteHeader config={config as SiteConfig} currentPath={route.path} />
      <main id="main">
        <section className="ss-hero ss-lines" id="editor" aria-labelledby="editor-title">
          <div className="ss-hero-head">
            <h1 id="editor-title">{typed.h1}</h1>
          </div>
          <div
            className="ss-hero-tool"
            id="editor-intro"
            ref={introRef}
            tabIndex={-1}
            aria-label={typed.tool?.intro}
          >
            <WatercolorTool
              strings={strings}
              chooseLabel={typed.tool?.actions?.choose ?? strings.wcChoose}
              sampleLabel={typed.tool?.actions?.trySample ?? strings.wcTrySample}
              emptyText={typed.tool?.emptyText}
              onPaint={openStyle}
              preset={active}
              onPreset={setActive}
            />
          </div>
          {typed.heroText ? <p className="ss-hero-intro">{typed.heroText}</p> : null}
        </section>

        {typed.sectionIntro ? (
          <div className="ss-lead ss-wide" id="styles-intro">
            {typed.sectionIntro}
          </div>
        ) : null}

        {/* Equal-width style cards: four looks, each opening the editor at its
            preset; the kit's own grid keeps every card the same width, last row
            included, and the labels stay short enough to sit on one line. */}
        {looks.length ? (
          <Section id="styles" title={typed.sections.find((s) => s.id === "editor")?.title}>
            <div className="ss-card-grid">
              {looks.map((item, index) => {
                const preset = editorPresets[index % editorPresets.length];
                return (
                  <div className="ss-card" key={item.title}>
                    <h3>{item.title}</h3>
                    <p>{item.body}</p>
                    <button
                      type="button"
                      className="ss-secondary"
                      onClick={openStyle(preset.value)}
                    >
                      {typed.tool?.actions?.choose ?? strings.wcChoose}
                    </button>
                  </div>
                );
              })}
            </div>
          </Section>
        ) : null}

        {/* The remaining frozen sections, in copy order, each with its own anchor. */}
        {typed.sections
          .filter((section) => section.id !== "editor")
          .map((section) => (
            <Section key={section.id} id={section.id} title={section.title}>
              {section.body ? <p>{section.body}</p> : null}
              {section.items?.length ? (
                <ul className="ss-points">
                  {section.items.map((item) => (
                    <li key={item.title}>
                      <strong>{item.title}</strong> — {item.body}
                    </li>
                  ))}
                </ul>
              ) : null}
            </Section>
          ))}

        {typed.sectionKicker ? (
          <div className="ss-lead ss-wide" id="styles-kicker">
            {typed.sectionKicker}
          </div>
        ) : null}

        {typed.closing ? (
          <Section id="closing" title={typed.closing.title} className="ss-closing">
            <p>{typed.closing.line}</p>
            <p>
              <a href={typed.closing.action?.href ?? backHref}>
                {typed.closing.action?.label ?? strings.wcChoose}
              </a>{" "}
              — or keep the look you have open above, and adjust wash, detail and ink on your own photo.
            </p>
            <p>
              Before you print, the [photo to painting page]({backHref}) and the [guide](/guide/) explain
              what each setting does to the paper.
            </p>
          </Section>
        ) : null}

        {faqItems.length ? (
          <Section id="faq" title={typed.faqTitle ?? "Common questions"}>
            <Faq items={faqItems} />
          </Section>
        ) : null}
      </main>
      <SiteFooter config={config as SiteConfig} />
    </>
  );
}
