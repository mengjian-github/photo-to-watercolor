// The words the site's own code writes, in every language the site serves.
//
// Page copy lives in content/*.json. Everything else a visitor reads comes
// from here: a tool's labels, buttons, placeholders, progress and result
// states, error messages and their fixes, aria-labels, the header's and the
// footer's own words. A component never writes a sentence inline.
//
// How a page uses it: the page (a server component) knows its language
// (the resolved locale's code, or siteConfig.language) and passes
// `uiStringsFor(language)` to its "use client" tool as a prop; the tool
// renders `t.someKey`. This module imports nothing, so a client component
// that does import it ships only these strings, never lib/site-config.json.

/** Every string the site's code uses, in the primary language. */
const primary = {
  wcChoose: "Choose a photo",
  wcDrop: "Drop a photo here",
  wcFormats: "JPEG, PNG or WebP.",
  wcExport: "Export PNG",
  wcPreview: "Watercolor preview",
  wcOriginal: "Original photo",
  wcOpening: "Opening photo…",
  wcPaint: "Painting the washes…",
  wcPaper: "Adding paper texture…",
  wcSave: "Preparing PNG…",
  wcFail: "This photo could not be opened. Choose a readable JPEG, PNG or WebP.",
  wcLarge: "This file is over 40 MB. Choose a smaller copy.",
  wcMemory: "This browser could not paint the full image. Try a smaller copy.",
  wcOne: "Choose one photo at a time.",
  wcSample: "Try a sample",
  choosePhoto: "Choose photo",
  wash: "Wash strength",
  detail: "Detail",
  texture: "Paper texture",
  ink: "Ink outlines",
  inkOff: "Off",
  inkOn: "On",
  undo: "Undo",
  reset: "Reset",
  beforeAfter: "Before / After",
  privacy: "Your photo stays on this device.",
  exampleBefore: "Original photo",
  exampleAfter: "Watercolor with the default settings",
  exampleCaption: "The bundled lake sample, before and after one wash.",
  faqTitle: "Common questions",
  credit: "Built with ShipSite",
  skip: "Skip to content",
  menu: "Menu",
  poweredBy: "Built with ShipSite",
  backToEditor: "Back to the editor",
  paintPhoto: "Paint a photo",
  openFreeEditor: "Open the free editor",
  comingSoon: "Coming soon",
  getStudio: "Get Studio",
  manageStudio: "Manage or cancel Studio",
  perMonth: "per month",
  termsIndex: "On this page",
  photoPrivacy: "Read Photo Privacy",
  refundQuestion: "Have a question about a charge?",
  refundContactHint: "Send the charge date, amount and statement description. Never send your full card number.",
  contactOwner: "Contact the owner",
  contactName: "Name (optional)",
  contactEmail: "Email for a reply",
  contactMessage: "Your message",
  contactSend: "Send message",
  contactSending: "Sending…",
  contactRequired: "Enter a valid email and a message.",
  contactNetworkError: "The message could not be sent. Check your connection and try again.",
  contactSent: "Your message was stored. The owner will reply to the email you provided.",
  contactError: "The message could not be stored. Please try again.",
  exampleChoose: "Try the sample",
  exampleTitle: "One photograph, two ways to see it",
  exampleOriginal: "Original photograph",
  examplePainted: "Watercolor painting",
  exampleOriginalAlt: "The original sample photograph",
  examplePaintedAlt: "The same photograph rendered as a watercolor",
  exampleResult: "Painted: {width} × {height} px watercolor — wash strength medium (55), image detail medium (60), paper grain light (25), ink outlines off.",
  signIn: "Sign in",
  signOut: "Sign out",
  account: "Account",
  planBadge: "Plan: {name}",
  footerRefund: "Refund Policy",
  footerCredit: "Built with ShipSite",
  upgrade: "Upgrade",
  manage: "Manage",
  studioPricing: "Read Studio pricing",
  guideLink: "Open the settings guide",
  feedbackPrompt: "Happy with the result?",
  feedbackLink: "Send the owner optional feedback",
  feedbackNote: "— the form sends your words, never your photo.",
  chunkError: "Something on this page did not finish loading, so it stopped. Your photo and your work are still here.",
  chunkRetry: "Try again",
  styleLabel: "Look",
  styleWatercolor: "Watercolor",
  stylePenWash: "Pen and wash",
  closingTitle: "Turn your photo into a watercolor",
  closingLine: "Pick a photo, and the painting is ready in seconds — right where the page began.",
  penWashRelatedTitle: "Try pen and wash",
  penWashRelated: "The same editor is preloaded for pen and wash on the [pen and wash page](/photo-to-pen-and-wash/): ink outlines on, a mid-low wash strength and light paper grain, ready to adjust and export.",
} satisfies Record<string, string>;

export type UiStringKey = keyof typeof primary;
export type UiStrings = Record<UiStringKey, string>;

/** Each secondary language, keyed by its locale code ("es", "pt"). Written
 * for that market, not translated word for word. A key left out shows the
 * primary text, which QA reports on that locale's pages. */
const translations: Record<string, Partial<UiStrings>> = {};

/** The strings of one language, the primary text filling any key it lacks. */
export function uiStringsFor(language: string): UiStrings {
  const code = (language || "").trim().toLowerCase();
  const own = translations[code] ?? translations[code.split("-")[0]] ?? {};
  return { ...primary, ...own } as UiStrings;
}

/** Fill "{name}" slots: formatMessage(t.planBadge, { name: "Studio" }). */
export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (slot, name: string) => (name in values ? String(values[name]) : slot));
}

/** A number as this language writes it (1,234.5 or 1.234,5). */
export function formatNumber(value: number, language: string, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(language || "en", options).format(value);
}

/** A price in its own currency, as the language writes it (R$ 29,90, 9,99 €). */
export function formatPrice(amount: number, currency: string, language: string): string {
  return new Intl.NumberFormat(language || "en", { style: "currency", currency }).format(amount);
}
