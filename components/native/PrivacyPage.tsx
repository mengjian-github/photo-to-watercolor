import { Section } from "@/components/Layout";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";
import { renderCopy } from "@/lib/render-copy";

export function PrivacyPage({ content, config }: NativeRouteProps) {
  const ui = uiStringsFor(config.language);
  return <><SiteHeader config={config} currentPath="/privacy/" /><main id="main" className="legal-page privacy-page">
    <header className="page-intro ss-container"><h1>{content.h1}</h1><p>{renderCopy(content.heroText)}</p></header>
    <div className="privacy-sections">
      {content.sections.map((section, index) => <Section key={section.id} id={section.id} title={section.title} band={index === 1} aside={section.id === "photo-files" ? <div className="privacy-mark" aria-hidden="true"><span /><span /><span /></div> : undefined}>
        <p>{renderCopy(section.body ?? "")}</p>
        {section.items?.length ? <div className="privacy-records">{section.items.map(item => <article key={item.title}><h3>{item.title}</h3><p>{renderCopy(item.body)}</p></article>)}</div> : null}
      </Section>)}
    </div>
    <Section id="privacy-editor" title={ui.backToEditor}><p><a className="ss-primary" href="/#top">{ui.paintPhoto}</a></p></Section>
  </main><SiteFooter config={config} /></>;
}
export default PrivacyPage;
