import { Section } from "@/components/Layout";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";
import { renderCopy } from "@/lib/render-copy";

export function TermsPage({ content, config }: NativeRouteProps) {
  const ui = uiStringsFor(config.language);
  return <><SiteHeader config={config} currentPath="/terms/" /><main id="main" className="legal-page terms-page">
    <header className="page-intro ss-container"><h1>{content.h1}</h1><p>{renderCopy(content.heroText)}</p><nav className="terms-index" aria-label={ui.termsIndex}>{content.sections.map(section => <a key={section.id} href={`#${section.id}`}>{section.title}</a>)}</nav></header>
    <div className="terms-document">{content.sections.map((section, index) => <Section key={section.id} id={section.id} title={section.title} band={index % 3 === 1}><p>{renderCopy(section.body ?? "")}</p>{section.items ? <ul className="terms-list">{section.items.map(item => <li key={item.title}><strong>{item.title}.</strong> {renderCopy(item.body)}</li>)}</ul> : null}</Section>)}
    <Section id="terms-editor" title={ui.backToEditor} className="ss-closing"><p><a className="ss-primary" href="/#top">{ui.paintPhoto}</a></p></Section></div>
  </main><SiteFooter config={config} /></>;
}
export default TermsPage;
