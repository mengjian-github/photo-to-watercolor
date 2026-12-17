import { Section } from "@/components/Layout";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";
import { renderCopy } from "@/lib/render-copy";

export function CookiesPage({ content, config }: NativeRouteProps) {
  const ui = uiStringsFor(config.language);
  return <><SiteHeader config={config} currentPath="/cookies/" /><main id="main" className="legal-page cookies-page">
    <header className="page-intro ss-container"><h1>{content.h1}</h1><p>{renderCopy(content.heroText)}</p></header>
    <div className="cookie-policy">{content.sections.map((section, index) => <Section key={section.id} id={section.id} title={section.title} band={index === 0}><p>{renderCopy(section.body ?? "")}</p>{index === 0 ? <p><a href="/privacy/">{ui.photoPrivacy}</a></p> : null}</Section>)}</div>
    <Section id="cookies-editor" title={ui.backToEditor}><p><a className="ss-primary" href="/#top">{ui.paintPhoto}</a></p></Section>
  </main><SiteFooter config={config} /></>;
}
export default CookiesPage;
