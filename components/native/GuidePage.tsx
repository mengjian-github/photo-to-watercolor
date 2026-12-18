import type { NativeRouteProps } from "./registry";
import { Cards, Section } from "@/components/Layout";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { renderCopy } from "@/lib/render-copy";

/** The settings guide: the depth the home page links to instead of carrying. */
export function GuidePage({ config, content }: NativeRouteProps) {
  return (
    <>
      <SiteHeader config={config} currentPath="/guide/" />
      <main id="main">
        <Section id="guide-intro" title={content.h1} lead={content.heroText} level={1} />
        {(content.sections ?? []).map((section) => (
          <Section
            key={section.id}
            id={section.id}
            title={section.title}
            lead={section.body ? renderCopy(section.body) : undefined}
          >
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
          </Section>
        ))}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
