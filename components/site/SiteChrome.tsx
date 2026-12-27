"use client";

import { Footer, Header } from "@/components/Layout";
import { usePathname } from "next/navigation";
import { Analytics } from "@/components/site/Analytics";
import { CtaTracker } from "@/components/site/CtaTracker";
import { AccountArea } from "@/components/AccountArea";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "@/components/native/registry";

type ChromeConfig = NativeRouteProps["config"];

export function SiteHeader({ config, currentPath }: { config: ChromeConfig; currentPath?: string }) {
  const pathname = usePathname();
  const path = currentPath ?? pathname ?? "/";
  const ui = uiStringsFor(config.language);
  const links = config.nav.map((item) => (
    <a key={item.href} href={item.href} aria-current={path === item.href ? "page" : undefined}>{item.label}</a>
  ));
  // The kit keeps at most HEADER_LINKS_MAX links in the row and folds the rest into its
  // group dropdown (repeated in the drawer); without `group`, a fifth link would hide
  // the whole desktop nav. Same links, same order — only where the kit shows them.
  return <>
    <a className="ss-skip" href="#main">{ui.skip}</a>
    <Header
      className="ss-header"
      brand={<a className="ss-brand" href="/" aria-label={config.brandName}><span className="ss-brand-mark"><img src={config.brandLogo ?? undefined} alt="" width="40" height="40" /></span><span>{config.brandName}</span></a>}
      links={links}
      group={{ label: "More", links: [] }}
      menuLabel={ui.menu}
      actions={<AccountArea planName={(id) => (id === "studio" ? "Studio" : "Free")} />}
    />
    <Analytics tags={config.analyticsTags ?? null} />
    <CtaTracker />
  </>;
}

export function SiteFooter({ config }: { config: ChromeConfig }) {
  const ui = uiStringsFor(config.language);
  return <Footer className="ss-footer" smallprint={<div className="ss-footer-smallprint"><span>{config.footerNote}</span><a href="/refund/">{ui.footerRefund}</a><a href="https://shipsite.ai" rel="noopener noreferrer">{ui.footerCredit}</a></div>}>
    <div className="ss-footer-columns">
      {(config.footerGroups ?? []).map((group) => <nav className="ss-footer-group" key={group.title} aria-label={group.title}><h2>{group.title}</h2><ul>{group.links.map((link) => <li key={link.href}><a href={link.href}>{link.label}</a></li>)}</ul></nav>)}
    </div>
  </Footer>;
}
