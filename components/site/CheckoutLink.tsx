"use client";

// The paid plan's call to action. The page's HTML always carries the real checkout link
// (<a href="/api/pay/checkout?plan=<tier id>" data-shipsite-checkout data-product="<tier id>">), so it works without
// JavaScript and is found by anything that reads the page. Once the browser has asked the Worker whether this site can
// take payment (GET /api/pay/status) and the answer is that it cannot, the link is replaced by a disabled control: a
// visitor is never sent to a checkout that cannot start. The Worker itself still decides on every request.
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
  const [open, setOpen] = useState(true);
  useEffect(() => {
    let alive = true;
    fetch("/api/pay/status", { headers: { Accept: "application/json" }, cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((status: { ready?: unknown; mode?: unknown } | null) => {
        if (alive && status && (status.ready !== true || status.mode === "setup")) setOpen(false);
      })
      .catch(() => { /* the Worker answers for itself when the status call fails */ });
    return () => { alive = false; };
  }, []);
  if (!open) return <button type="button" className={className} disabled>{closedLabel}</button>;
  return <a className={className} href={href} data-shipsite-checkout data-product={product}>{label}</a>;
}

export default CheckoutLink;
