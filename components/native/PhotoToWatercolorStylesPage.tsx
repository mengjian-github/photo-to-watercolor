"use client";

/* /photo-to-watercolor-styles/: the same four looks on one photo, side by
   equal-width cards, and the same editor under them. Every word comes from
   content/photo-to-watercolor-styles.json; nothing here rewrites it. */

import { useCallback, useEffect, useRef, useState } from "react";
import { Cards, Closing, Faq, HeroTool, Section } from "@/components/Layout";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { renderCopy } from "@/lib/render-copy";
import { getUiStrings } from "@/lib/ui-strings";
import { recipeStyles } from "./recipe-styles";
import { WatercolorTool, type Ink, type Settings } from "./WatercolorTool";
import type { NativeRouteProps } from "./registry";

type StylesContent = NativeRouteProps["content"] & {
  sectionKicker?: string;
  sectionIntro?: string;
  faq?: { question: string; answer: string }[];
};

type RecipeStyle = (typeof recipeStyles)[number];

/** The sample photo every card on this page paints with. */
const SAMPLE = "/sample-lake.jpg";
const PREVIEW_W = 900;
const PREVIEW_H = 563;

/** Map one card's look onto the editor's decoupled wash, detail and ink controls. */
// Equal-width style cards: the preset pairs with the editor's loosest look.
const styleSettings = (style: RecipeStyle): Settings => ({
  wash: style.wash,
  detail: style.detail,
  texture: style.texture,
  ink: (style.ink ? "on" : "off") as Ink,
});

type StyleCard = {
  style: RecipeStyle;
  title: string;
  body: string;
  caption: string;
  alt: string;
};

/** One card per section item, in the copy's order, each wearing one of the four styles. */
function gallery(content: StylesContent): StyleCard[] {
  const items = content.sections.find((section) => section.id === "preset-switch")?.items ?? [];
  return items.map((item, index) => {
    const style = recipeStyles[index % recipeStyles.length];
    return {
      style,
      title: item.title,
      body: item.body,
      caption: `The same photo painted with the ${style.name.toLowerCase()} preset.`,
      alt: `The bundled lake photo painted with the ${style.name.toLowerCase()} preset.`,
    };
  });
}

export function PhotoToWatercolorStylesPage({ content: raw, config }: NativeRouteProps) {
  const content = raw as StylesContent;
  const strings = getUiStrings(config.language);
  const cards = gallery(content);

  /* The tool has no `tool` block: empty state and labels come from the
     site's own strings, the same ones /photo-to-painting/ renders. */
  const emptyText = strings.wcEmpty;
  const chooseLabel = strings.wcChoose;
  const sampleLabel = strings.wcSample;

  /* Which card's look the editor is showing: the preset beside it, quiet. */
  const [activeStyle, setActiveStyle] = useState<string | null>(null);
  /* The last card the visitor came from, so "Back to the style" returns there. */
  const lastStyleRef = useRef<string | null>(null);

  const openStyle = useCallback((style: RecipeStyle) => {
    lastStyleRef.current = style.name;
    setActiveStyle(style.name);
  }, []);

  /* Paint the visitor's own photo with the look they chose; the settings hold. */
  const paintWith = useCallback(
    (style: RecipeStyle, run: (settings: Settings) => void) => {
      openStyle(style);
      run(styleSettings(style));
    },
    [openStyle],
  );

  /* Leave the editor: the same look stays selected, the edits stay in place. */
  const backToStyle = useCallback(() => {
    setActiveStyle(null);
    if (typeof window !== "undefined") {
      window.requestAnimationFrame(() => {
        const target = lastStyleRef.current
          ? document.getElementById(`style-${lastStyleRef.current.replace(/\s+/g, "-").toLowerCase()}`)
          : null;
        if (target) {
          target.scrollIntoView({ block: "center" });
          const heading = target.querySelector("h3");
          heading?.setAttribute("tabindex", "-1");
          heading?.focus({ preventScroll: true });
        }
      });
    }
  }, []);

  return (
    <>
      <SiteHeader config={config} currentPath={content.path} />
      <main id="main">
        <HeroTool
          id="editor"
          title={content.h1}
          intro={tool.intro ? renderCopy(tool.intro) : undefined}
        >
          <WatercolorTool
            strings={strings}
            chooseLabel={chooseLabel}
            sampleLabel={sampleLabel}
            emptyText={emptyText}
            onPaint={paintWith}
          />
        </HeroTool>

        {content.sections.map((section, index) => (
          <Section
            key={section.id}
            id={section.id}
            title={section.title}
            lead={index === 0 ? (content.sectionKicker ?? undefined) : undefined}
            band={index % 2 === 1}
          >
            {index === 0 && content.sectionIntro ? <p>{renderCopy(content.sectionIntro)}</p> : null}
            {section.id === "preset-switch" ? (
              <Cards>
                {cards.map((card) => {
                  const active = activeStyle === card.style.name;
                  const styleId = `style-${card.style.name.replace(/\s+/g, "-").toLowerCase()}`;
                  return (
                    <article
                      className="ss-card"
                      key={card.style.name}
                      id={styleId}
                      data-template={card.style.name.toLowerCase()}
                      data-selected={active ? "" : undefined}
                    >
                      <figure className="wc-example">
                        <img
                          src={SAMPLE}
                          alt={card.alt}
                          width={PREVIEW_W}
                          height={PREVIEW_H}
                          loading="lazy"
                          decoding="async"
                        />
                        <figcaption>{card.caption}</figcaption>
                      </figure>
                      <h3>{card.title}</h3>
                      <p>{renderCopy(card.body)}</p>
                      <div className="ss-card-action">
                        <button
                          type="button"
                          className="ss-secondary"
                          data-template-open={card.style.name.toLowerCase()}
                          aria-pressed={active}
                          onClick={() => openStyle(card.style)}
                        >
                          {active ? "Back to the style" : "Open in the editor"}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </Cards>
            ) : null}
            {section.items && section.id !== "preset-switch" ? (
              <div className="ss-points ss-full">
                {section.items.map((item) => (
                  <article key={item.title}>
                    <h3>{item.title}</h3>
                    <p>{renderCopy(item.body)}</p>
                  </article>
                ))}
              </div>
            ) : null}
            {!section.items && !section.steps ? null : null}
          </Section>
        ))}

        {content.closing?.length ? (
          <Closing
            id="styles-close"
            title={content.closing[0].line}
            action={
              <a className="ss-button ss-primary" href={content.closing[0].action.href}>
                {content.closing[0].action.label}
              </a>
            }
          />
        ) : null}

        {content.faq?.length ? (
          <Section id="faq" title={strings.faqTitle}>
            <Faq items={content.faq} />
          </Section>
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default PhotoToWatercolorStylesPage;
