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
  toolAgeLabel: "Age",
  toolEmotionLabel: "Emotion",
  toolEmotionNeutral: "Neutral",
  toolEmotionHappy: "Happy",
  toolEmotionSad: "Sad",
  toolEmotionSurprised: "Surprised",
  toolEmotionAngry: "Angry",
  toolSeedLabel: "Seed (leave blank for random)",
  toolSeedHint: "The same seed and settings make the same face again.",

  // ---- Tool actions ----
  toolGenerate: "Generate face",
  toolGenerateAgain: "Generate again",
  toolRandomSeed: "Randomize",
  toolExampleLabel: "Try an example face",
  toolExampleCredit: "Sample settings — the face is drawn by the site's own engine, not from a photo of anyone.",
  toolMoreOptions: "More options",
  toolPresetLabel: "Preset",
  toolPresetDefault: "Default",
  toolPresetBaby: "Baby face",
  toolPresetProfile: "Profile picture",
  toolPresetAvatar: "Avatar",

  // ---- Result states ----
  toolResultCardAria: "A generated synthetic face, 256 by 256 pixels",
  toolPlate: "Seed {seed} · 256x256 PNG · yours to download",
  toolDownload: "Download PNG",
  toolDownloadAria: "Download the generated face as a watermark-free 256x256 PNG",
  toolSavedNote: "Saved — check your downloads folder.",
  toolHdLineText: "Need 1024×1024 for print or ads?",
  toolHdLink: "See the HD export plans",
  toolDataSummary: "Result data",

  // ---- Working state ----
  toolWorkingLabel: "Drawing face (1–3 seconds)",
  toolProgressLabel: "Generating face",
  toolStagePrepare: "Reading your parameters",
  toolStageNoise: "Seeding the noise field",
  toolStageShape: "Shaping the face",
  toolStageSkin: "Rendering skin and hair",
  toolStageFinish: "Finishing touches",
  promptLaneSummary: "Describe it in words instead (paid)",
  promptInputLabel: "Describe the face",
  promptPlaceholder: "A fictional smiling adult with short black hair and round glasses",
  promptAction: "Generate from description",
  promptNote: "The written lane renders on our servers — it is part of the paid plans. The sliders above stay free.",
  promptExampleLabel: "Try an example description",
  promptExampleText: "A 28-year-old man with short dark hair, light stubble, warm half-smile, plain studio background.",
  promptExampleCredit: "Sample wording — the described face renders on the server for signed-in paid plans.",
  promptWorking: "Rendering on the server…",
  promptInvalid: "Write a description first — what should the face look like?",
  promptError: "The render didn't come back. Try again in a minute.",
  promptSignInNote: "Sign in to use the written lane.",
  promptSignIn: "Sign in with Google",
  promptNotConnected: "The written lane isn't connected yet — the site owner still needs to add an image key. The sliders above keep drawing faces on your device.",
  promptDailyCap: "This lane's daily pool is used up — try again tomorrow.",
  promptRateLimited: "Too many requests right now — try again in a minute.",
  promptUpTitle: "Written prompts render on our servers — that's part of the paid plans",
  promptUpB1: "490 cloud renders a month on Pro",
  promptUpB2: "120 renders for $4.99 with a one-off pack",
  promptUpB3: "1024×1024 PNG, watermark-free, yours to use",
  promptUpTerms: "One-time purchase — no subscription.",
  promptUpWorkaround: "The sliders above keep drawing free faces on your device.",
  promptAria: "A face generated from your written description",
  promptPlate: "1024x1024 PNG · from your description",
  promptCreditsLeft: "Renders left in this period: {credits}",
  promptUpButton: "Get 120 renders — $4.99",
  pricingBillingLabel: "Billing period",
  pricingBillingMonthly: "Monthly",
  pricingBillingYearly: "Yearly",
  pricingPopularTag: "Most popular",
  pricingSubColumnTitle: "Cloud plans",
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
