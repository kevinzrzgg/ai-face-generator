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
// A new language is then a data change: add its entry below and its pages
// under /{code}/, and no component changes.

/** Every string the site's code uses, in the primary language. */
const primary = {
  // ---- Chrome ----
  skipToContent: "Skip to content",
  menuOpen: "Open menu",
  menuClose: "Close menu",
  navHome: "Home",
  navPricing: "Pricing",
  navContact: "Contact",
  footerEmailLabel: "Email",
  footerContactNote: "The contact form reaches us directly; this address reaches the same inbox.",
  footerToolHeading: "Tool",
  footerCompanyHeading: "Company",
  footerLegalHeading: "Legal",
  footerSmallprintNote: "Every face is synthetic — it is not a photograph of a real person.",

  // ---- Home page furniture ----
  faqTitle: "Frequently asked questions",
  tableCheckedOn: "Checked",
  statusWorking: "Working",
  statusUnconfirmed: "Unconfirmed",
  statusExpired: "Expired",

  // ---- Tool fields ----
  toolGenderLabel: "Gender",
  toolGenderFemale: "Female",
  toolGenderMale: "Male",
  toolGenderRandom: "Random",
  toolAgeLabel: "Age",
  toolAgeYoung: "Young",
  toolAgeAdult: "Adult",
  toolAgeRandom: "Random",
  toolAgeOld: "Old",
  toolEmotionLabel: "Emotion",
  toolEmotionNeutral: "Neutral",
  toolEmotionHappy: "Happy",
  toolEmotionSad: "Sad",
  toolEmotionSurprised: "Surprised",
  toolEmotionAngry: "Angry",
  toolEmotionRandom: "Random",
  toolSeedLabel: "Seed",
  toolSeedHint: "The same seed and settings make the same face again.",

  // ---- Tool actions ----
  toolGenerate: "Generate face",
  toolGenerateAgain: "Generate again",
  toolRandomSeed: "Random seed",
  toolTryExample: "Try this example",

  // ---- Result states ----
  toolResultNote: "Your face appears here — pick your settings and press Generate Face.",
  toolResultCardEmptyAria: "An empty portrait card — your generated face will appear here",
  toolResultCardAria: "A generated synthetic face, 256 by 256 pixels",
  toolResultCardSampleAria: "A sample synthetic face, 256 by 256 pixels",
  toolSampleTag: "Sample",
  toolSamplePlate: "Sample · Seed {seed} · 256x256 PNG",
  toolPlate: "Seed {seed} · 256x256 PNG · yours to download",
  toolDownload: "Download PNG",
  toolDownloadAria: "Download the generated face as a watermark-free 256x256 PNG",
  toolSavedNote: "Saved — check your downloads folder.",
  toolHdLineText: "Need 1024×1024 for print or ads?",
  toolHdLink: "See the HD export plans",
  toolDataSummary: "Result data",
  toolMoreOptions: "More options",
  toolPromptLabel: "Text prompt",
  toolPromptPlaceholder: "A short written description",
  toolPromptEmpty: "Write a short description first — the render needs a prompt.",
  toolHdTeaser: "Paid plans add a 1024 face from a written description.",
  toolHdRender: "Render high-resolution face",
  toolHdWorking: "Rendering at 1024×1024…",
  toolHdSignIn: "HD rendering needs a signed-in paid account. Sign in above, then render here.",
  toolHdUpgrade: "HD rendering is part of Pro and Studio — pick a plan to unlock it.",
  toolHdLimit: "Your monthly HD renders are used up. They reset at the next billing date.",
  toolHdNotConnected: "HD rendering isn't connected yet — check back soon.",
  toolHdNetworkError: "Couldn't reach the render server. Check your connection and try again.",
  toolHdResultAria: "A high-resolution synthetic face rendered from your description",
  toolHdRemaining: "{count} HD renders left this month",

  // ---- Export-moment paywall (conversion_design.paywall.moment = "export"):
  // the offer sits beside the download button, where the visitor just felt the
  // result, and the free path it names still works. Prices match the pricing
  // page's Pro card ($2 first month, then $9/month) — never a different amount.
  paywallExportTitle: "Want a bigger face for print or ads?",
  paywallExportBulletHd: "1024×1024 HD download, no watermark",
  paywallExportBulletLicense: "Commercial license for every face you download",
  paywallExportBulletPriority: "Priority lane over the free on-device route",
  paywallExportButton: "Get HD faces — $1.99 first month",
  paywallExportTerms: "then $7/mo",
  paywallExportWorkaround: "The 256×256 PNG above stays free and watermark-free.",

  // ---- Working state ----
  toolWorkingLabel: "Drawing your face…",
  toolProgressLabel: "Generating face",
  toolStagePrepare: "Reading your parameters",
  toolStageNoise: "Seeding the noise field",
  toolStageShape: "Shaping the face",
  toolStageSkin: "Rendering skin and hair",
  toolStageFinish: "Finishing touches",
  toolUseQuestion: "What will you use this face for?",
  toolUseAvatar: "Avatar",
  toolUsePractice: "Practice",
  toolUseCover: "Cover art",
  toolUseSide: "Side character",
  pricingBillingLabel: "Billing period",
  pricingBillingMonthly: "Monthly",
  pricingBillingYearly: "Yearly",
  pricingPopularTag: "Most popular",
  pricingSubColumnTitle: "Cloud HD plans",
  pricingFeatureCol: "Feature",
  pricingPausedNote: "Plans are not open for purchase yet — the free in-browser tool needs no plan.",
  pricingClosingTitle: "Start free",
  pricingClosingLine: "The in-browser generator needs no plan and no account — a synthetic face in seconds, from your own device.",
  pricingClosingAction: "Open the face generator",
  toolUsePlaceholder: "Placeholder",
  toolUseCurious: "Just curious",
  toolUseSkippable: "Optional — skip it",

  // ---- Errors ----
  toolSeedInvalid: "Enter a seed between 1 and 999999, or press Random seed.",
  toolRenderError: "Your browser couldn't draw this face. Try a current browser, or come back on desktop.",
  toolTryAgain: "Try again",
  // ---- Pricing (free-first launch: plans are information, nothing sells yet) ----
  planPeriodMonthly: "Monthly",
  planPeriodYearly: "Yearly",
  planNotOnSale: "Not on sale yet — the free tool needs no plan.",
  planComingSoon: "Coming soon",
  planCtaSubscribe: "Subscribe",
  planCtaBuyPack: "Buy the pack",
  pricingManagePlan: "Manage your plan",
  plansFreeAction: "Open the free generator",

  // ---- Contact form ----
  contactNameLabel: "Name (optional)",
  contactEmailLabel: "Email",
  contactEmailHint: "We reply to this address — it goes on no list.",
  contactTopicLabel: "What is it about? (optional)",
  contactTopicPlaceholder: "Pick one, or leave it open",
  contactMessageLabel: "Message",
  contactSubmit: "Send the message",
  contactSending: "Sending…",
  contactSent: "Sent — the owner reads every message and replies to {email}.",
  contactError: "The message did not go through. Try again in a minute.",
  contactRateLimited: "A message was just sent from here — try again in a minute.",

  // ---- Legal pages' shared closing ----
  legalClosingTitle: "Back to the generator",
  legalClosingLine: "The free face generator runs entirely on your device — no account, no watermark.",
  legalClosingAction: "Generate a face free",
} satisfies Record<string, string>;

export type UiStringKey = keyof typeof primary;
export type UiStrings = Record<UiStringKey, string>;

/** Each secondary language, keyed by its locale code ("es", "pt"). Written
 * for that market, not translated word for word: its examples, units and
 * genres are the ones its visitors know. A key left out shows the primary
 * text, which QA reports on that locale's pages. */
const translations: Record<string, Partial<UiStrings>> = {
};

/** The strings of one language, the primary text filling any key it lacks. */
export function uiStringsFor(language: string): UiStrings {
  const code = (language || "").trim().toLowerCase();
  const own = translations[code] ?? translations[code.split("-")[0]] ?? {};
  return { ...primary, ...own } as UiStrings;
}

/** Fill "{name}" slots: formatMessage(t.toolErrorTooLarge, { limit: "50 MB" }). */
export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (slot, name: string) => (name in values ? String(values[name]) : slot));
}

/** A number as this language writes it (1,234.5 or 1.234,5). */
export function formatNumber(value: number, language: string, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(language || "en", options).format(value);
}

/** A price in its own currency, as this language writes it (R$ 29,90, 9,99 €). */
export function formatPrice(amount: number, currency: string, language: string): string {
  return new Intl.NumberFormat(language || "en", { style: "currency", currency }).format(amount);
}
