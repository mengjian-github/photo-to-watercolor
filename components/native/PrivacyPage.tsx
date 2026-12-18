import { Section } from "@/components/Layout";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";
import { renderCopy } from "@/lib/render-copy";

/** The records table drawn as a diagram: one box per holder, the table's own words. The table above carries the same facts for assistive tech. */
function RecordsDiagram({ rows }: { rows: { cells: string[] }[] }) {
  const icons = [
    <svg key="device" width="40" height="40" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="6" width="30" height="21" rx="2" /><path d="M14 33h12M20 27v6" /><path d="M10 22l6-7 5 5 4-4 5 6" /></svg>,
    <svg key="mail" width="40" height="40" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="9" width="30" height="22" rx="2" /><path d="M6 11l14 11 14-11" /></svg>,
    <svg key="card" width="40" height="40" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="9" width="32" height="22" rx="2" /><path d="M4 16h32M9 25h8" /></svg>,
    <svg key="counts" width="40" height="40" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8 32V20M16 32V10M24 32V24M32 32V16" /><path d="M5 34h30" /></svg>
  ];
  return <figure className="privacy-flow ss-stack" aria-hidden="true">{rows.map((row, index) => <div className="privacy-flow-stop ss-cluster" key={row.cells[0]}>{icons[index]}<strong>{row.cells[1]}</strong><span>{row.cells[0]}</span></div>)}</figure>;
}

export function PrivacyPage({ content, config }: NativeRouteProps) {
  const ui = uiStringsFor(config.language);
  return <><SiteHeader config={config} currentPath="/privacy/" /><main id="main" className="legal-page privacy-page">
    <header className="page-intro ss-container"><h1>{content.h1}</h1><p>{renderCopy(content.heroText)}</p></header>
    <div className="privacy-sections">
      {content.sections.map((section, index) => <Section key={section.id} id={section.id} title={section.title} band={index === 1} aside={section.id === "photo-files" ? <div className="privacy-mark" aria-hidden="true"><span /><span /><span /></div> : undefined}>
        <p>{renderCopy(section.body ?? "")}</p>
        {section.items?.length ? <div className="privacy-records ss-flow">{section.items.map(item => <article className="ss-flow" key={item.title}><h3>{item.title}</h3><p>{renderCopy(item.body)}</p></article>)}</div> : null}
        {section.table ? <div className="ss-scroll"><table className="ss-table"><thead><tr>{section.table.columns.map(column => <th key={column} scope="col">{column}</th>)}</tr></thead><tbody>{section.table.rows.map((row, index) => <tr key={index}>{row.cells.map((cell, cellIndex) => cellIndex === 0 ? <th key={cellIndex} scope="row">{cell}</th> : <td key={cellIndex}>{cell}</td>)}</tr>)}</tbody></table></div> : null}
        {section.id === "account-records" && section.table ? <RecordsDiagram rows={section.table.rows} /> : null}
      </Section>)}
    </div>
    <Section id="privacy-editor" title={ui.backToEditor}><p><a className="ss-primary" href="/#top">{ui.paintPhoto}</a></p></Section>
  </main><SiteFooter config={config} /></>;
}
export default PrivacyPage;
