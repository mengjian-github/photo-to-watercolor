import { Section } from "@/components/Layout";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";
import { renderCopy } from "@/lib/render-copy";

export function RefundPage({ content, config }: NativeRouteProps) {
  const ui = uiStringsFor(config.language);
  return <><SiteHeader config={config} currentPath="/refund/" /><main id="main" className="legal-page refund-page">
    <header className="page-intro ss-container"><h1>{content.h1}</h1><p>{renderCopy(content.heroText)}</p></header>
    <div className="refund-document">{content.sections.map((section, index) => <Section key={section.id} id={section.id} title={section.title} band={index === 1} aside={index === 0 ? <div className="refund-contact"><h3>{ui.refundQuestion}</h3><p>{ui.refundContactHint}</p><a className="ss-secondary" href="/contact/">{ui.contactOwner}</a></div> : undefined}><p>{renderCopy(section.body ?? "")}</p></Section>)}</div>
    <Section id="refund-editor" title={ui.backToEditor}><p><a className="ss-primary" href="/#top">{ui.paintPhoto}</a></p></Section>
  </main><SiteFooter config={config} /></>;
}
export default RefundPage;
