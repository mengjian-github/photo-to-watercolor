"use client";

// The paid plan's call to action. By default the control is a disabled "coming soon" button, so no live checkout
// link ships in the page's HTML until the Worker says payment is ready — a visitor or crawler clicking it never
// reaches a checkout that cannot start. On mount the browser asks the Worker (GET /api/pay/status, Accept:
// application/json) and only a ready answer that is not "setup" swaps the control to the real checkout link
// (<a href="/api/pay/checkout?plan=<tier id>" data-shipsite-checkout data-product="<tier id>">). Both states carry the
// data-shipsite-checkout and data-product hooks. The Worker itself still decides on every request.
import { useEffect, useState } from "react";

type CheckoutLinkProps = {
  /** The plan's own checkout: "/api/pay/checkout?plan=<tier id>". */
  href: string;
  /** The plan's tier id. */
  product: string;
  className: string;
  label: string;
  /** What the control says while this site cannot take payment. */
  closedLabel: string;
};

export function CheckoutLink({ href, product, className, label, closedLabel }: CheckoutLinkProps) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let alive = true;
    fetch("/api/pay/status", { headers: { Accept: "application/json" }, cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((status: { ready?: unknown; mode?: unknown } | null) => {
        if (alive && status && status.ready === true && status.mode !== "setup") setOpen(true);
      })
      .catch(() => { /* the Worker answers for itself when the status call fails */ });
    return () => { alive = false; };
  }, []);
  if (!open) {
    return (
      <button type="button" className={className} disabled data-shipsite-checkout data-product={product}>
        {closedLabel}
      </button>
    );
  }
  return <a className={className} href={href} data-shipsite-checkout data-product={product}>{label}</a>;
}

export default CheckoutLink;
