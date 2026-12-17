import { Section } from "@/components/Layout";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";
import { renderCopy } from "@/lib/render-copy";
import { ContactForm } from "./ContactForm";

export function ContactPage({ content, config }: NativeRouteProps) {
  const ui = uiStringsFor(config.language);
  return <><SiteHeader config={config} currentPath="/contact/" /><main id="main" className="contact-page">
    <header className="page-intro ss-container"><h1>{content.h1}</h1><p>{renderCopy(content.heroText)}</p></header>
    <div className="contact-layout ss-container">
      <div className="contact-form-wrap"><ContactForm strings={ui} /></div>
      <div className="contact-guidance">{content.sections.map(section => <section key={section.id} id={section.id}><h2>{section.title}</h2><p>{renderCopy(section.body ?? "")}</p></section>)}</div>
    </div>
    <Section id="contact-editor" title={ui.backToEditor}><p><a className="ss-primary" href="/#top">{ui.paintPhoto}</a></p></Section>
  </main><SiteFooter config={config} /></>;
}
export default ContactPage;
