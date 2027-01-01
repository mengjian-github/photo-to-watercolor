import { Faq, PlanCard, Plans, Section } from "@/components/Layout";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { CheckoutLink } from "@/components/site/CheckoutLink";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";
import { renderCopy } from "@/lib/render-copy";

export function PricingPage({ content, config }: NativeRouteProps) {
  const ui = uiStringsFor(config.language);
  return <><SiteHeader config={config} currentPath="/pricing/" /><main id="main" className="pricing-page">
    <header className="page-intro ss-container"><h1>{content.h1}</h1><p>{renderCopy(content.heroText)}</p></header>
    {content.sections.map(section => <Section key={section.id} id={section.id === "studio-payments" ? "plans" : section.id} title={section.title} band={section.id === "trust"}>
      <p>{renderCopy(section.body ?? "")}</p>
      {section.id === "plans" ? <div data-shipsite-paywall data-shipsite-offer="studio" data-shipsite-moment="page"><Plans>{section.items?.map(item => {
        const studio = item.title === "Studio";
        const sentences = item.body.split(/(?<=\.)\s+/);
        return <PlanCard key={item.title} name={item.title} price={studio ? "$5" : "$0"} period={studio ? ui.perMonth : undefined} terms={sentences.slice(1).join(" ")} featured={!studio} action={!studio ? <a className="ss-secondary" href="/#top">{ui.openFreeEditor}</a> : <span data-shipsite-cta="" data-shipsite-moment="page" data-shipsite-offer="studio" data-shipsite-variant="default"><CheckoutLink className="ss-primary" href="/api/pay/checkout?plan=studio" product="studio" label={ui.getStudio} closedLabel={ui.comingSoon} /></span>} />;
      })}</Plans><p className="ss-plan-note"><a href="/api/pay/portal" data-shipsite-billing-portal="true">{ui.manageStudio}</a></p></div> : null}
      {section.id === "sample" ? (
        <div className="wc-example">
          <div className="wc-example-pair ss-full">
            <figure>
              <img src="/example-before.jpg" alt={ui.exampleOriginalAlt} width="900" height="563" loading="lazy" />
              <figcaption>{ui.exampleOriginal}</figcaption>
            </figure>
            <figure>
              <img src="/example-after.jpg" alt={ui.examplePaintedAlt} width="900" height="563" loading="lazy" />
              <figcaption>{ui.examplePainted}</figcaption>
            </figure>
          </div>
        </div>
      ) : null}
      {section.table ? <div className="ss-scroll"><table className="ss-table"><thead><tr>{section.table.columns.map(column => <th key={column} scope="col">{column}</th>)}</tr></thead><tbody>{section.table.rows.map((row, index) => <tr key={index}>{row.cells.map((cell, cellIndex) => cellIndex === 0 ? <th key={cellIndex} scope="row">{cell}</th> : <td key={cellIndex}>{cell}</td>)}</tr>)}</tbody></table></div> : null}
    </Section>)}
    {content.faq?.length ? <Section id="pricing-faq" title={ui.faqTitle}><Faq items={content.faq} /></Section> : null}
    <Section id="pricing-editor" title={ui.backToEditor}><p><a className="ss-primary" href="/#top">{ui.paintPhoto}</a></p></Section>
  </main><SiteFooter config={config} /></>;
}
export default PricingPage;