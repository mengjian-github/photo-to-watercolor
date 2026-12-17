"use client";

import { FormEvent, useState } from "react";

type ContactStrings = {
  contactName: string; contactEmail: string; contactMessage: string;
  contactSend: string; contactSending: string; contactSent: string; contactError: string;
};

export function ContactForm({ strings }: { strings: ContactStrings }) {
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setPending(true); setStatus("");
    try {
      const response = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ name: data.get("name"), email: data.get("email"), message: data.get("message") }),
      });
      const result = await response.json() as { ok?: boolean };
      if (!response.ok || !result.ok) throw new Error("contact_failed");
      form.reset(); setStatus(strings.contactSent);
    } catch {
      setStatus(strings.contactError);
    } finally { setPending(false); }
  }

  return <form className="contact-form" data-shipsite-contact onSubmit={submit}>
    <div className="contact-field"><label htmlFor="contact-name">{strings.contactName}</label><input id="contact-name" name="name" type="text" autoComplete="name" /></div>
    <div className="contact-field"><label htmlFor="contact-email">{strings.contactEmail}</label><input id="contact-email" name="email" type="email" autoComplete="email" required /></div>
    <div className="contact-field"><label htmlFor="contact-message">{strings.contactMessage}</label><textarea id="contact-message" name="message" rows={7} minLength={3} maxLength={5000} required /></div>
    <button className="ss-primary contact-submit" type="submit" disabled={pending} aria-busy={pending}>{pending ? strings.contactSending : strings.contactSend}</button>
    <p data-shipsite-status role="status" aria-live="polite">{status}</p>
  </form>;
}
