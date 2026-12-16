import { Section, Closing } from "../Layout";

import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { renderInline } from "@/lib/rich-text";
import { uiStringsFor } from "@/lib/ui-strings";
import { sanitizePageContent } from "@/lib/content";
import type { NativeRouteProps } from "./registry";

/** The paid tiers' display figures, read from the approved pricing contract
 * (.shipsite/plan/pricing.md tiers[]): the big number is the first payment
 * for Pro ($2 intro), the monthly average for the yearly tiers, the flat
 * price for the pack. content/pricing.json carries the same prices in prose. */
const TIER_IDS: Record<string, string> = {
  Free: "free",
  Pro: "pro",
  "Pro yearly": "pro-annual",
  Studio: "studio",
  "Studio yearly": "studio-annual",
  "50 HD Faces Pack": "pack-50",
};

const TIER_FIGURES: Record<
  string,
  { amount: string; period: string; strikethrough?: string; featured?: boolean }
> = {
  free: { amount: "$0", period: "forever" },
  pro: { amount: "$2", period: "first month, then $9/mo", strikethrough: "$9", featured: true },
  "pro-annual": { amount: "$7.42", period: "/mo · billed $89 yearly", featured: true },
  studio: { amount: "$19", period: "/mo" },
  "studio-annual": { amount: "$15.75", period: "/mo · billed $189 yearly" },
  "pack-50": { amount: "$9", period: "once" },
};

// Sales are on (owner request 2026-12-15 — "要收费，要接登录和支付"): every paid
// tier's call to action is its own checkout link — /api/pay/checkout?plan=<tier
// id>, tagged data-shipsite-checkout data-product=<tier id> — so each
// subscription billing state and the one-time pack buy from the page itself.

type PlanItem = { title?: string; body?: string };

/** /pricing/ — three plan columns on one desktop screen: Free, the cloud HD
 * subscription (each paid card carries its own Monthly/Annual switch in the
 * card header, both billing states in the HTML), and the one-time HD pack.
 * Sales are on, so every paid billing state's call to action is its own
 * checkout link; the page's closing action leads back to the free tool. */
export default function PricingPage({ route, content, config }: NativeRouteProps) {
  const page = sanitizePageContent(content);
  const t = uiStringsFor(config.language ?? "en");
  const items: PlanItem[] = [];
  for (const section of page.sections) if (section.id === "plans") items.push(...(section.items ?? []));
  const byTitle = new Map(items.map((item) => [item.title ?? "", item]));
  const card = (title: string, paid = false) => {
    const item = byTitle.get(title);
    if (!item) return null;
    const id = TIER_IDS[title] ?? "";
    const fig = TIER_FIGURES[id];
    return (
      <article className="ss-plan" key={title} data-product={id || undefined} data-featured={fig?.featured || undefined}>
        <h3 className="ss-plan-name">{item.title}{fig?.featured ? <span className="ss-plan-tag">{t.pricingPopularTag}</span> : null}</h3>
        <p className="ss-plan-price">
          {fig?.strikethrough ? <s>{fig.strikethrough}</s> : null}
          <span className="ss-plan-amount">{fig?.amount}</span>
          <span className="ss-plan-period">{fig?.period}</span>
        </p>
        <p className="ss-plan-body">{renderInline(item.body ?? "", `plan-${id}`)}</p>
        {paid ? (
          <a className="ss-plan-cta ss-primary" href={`/api/pay/checkout?plan=${id}`} data-shipsite-checkout data-product={id}>
            {id === "pack-50" ? t.planCtaBuyPack : t.planCtaSubscribe}
          </a>
        ) : null}
      </article>
    );
  };

  // Pro and Studio: one card per plan (owner request — the Monthly/Annual
  // switch sits in the card's own header, like the reference design) that
  // holds both billing states in the HTML and switches that card's price
  // figure, period line and plan body between the monthly and yearly tier.
  const paidCard = (title: string) => {
    const item = byTitle.get(title);
    if (!item) return null;
    const id = TIER_IDS[title] ?? "";
    const fig = TIER_FIGURES[id];
    const yearlyFig = TIER_FIGURES[`${id}-annual`];
    const yearly = byTitle.get(`${title} yearly`);
    const state = (billing: "month" | "year", tierItem: PlanItem | undefined, tierId: string, stateFig: typeof fig) => (
      <div className="ss-plan-billing-set" data-billing={billing} data-product={tierId}>
        <p className="ss-plan-price">
          {billing === "month" && stateFig?.strikethrough ? <s>{stateFig.strikethrough}</s> : null}
          <span className="ss-plan-amount">{stateFig?.amount}</span>
          <span className="ss-plan-period">{stateFig?.period}</span>
        </p>
        <p className="ss-plan-body">{renderInline(tierItem?.body ?? "", `plan-${tierId}`)}</p>
        <a className="ss-plan-cta ss-primary" href={`/api/pay/checkout?plan=${tierId}`} data-shipsite-checkout data-product={tierId}>
          {tierId.startsWith("pack") ? t.planCtaBuyPack : t.planCtaSubscribe}
        </a>
      </div>
    );
    return (
      <article className="ss-plan ss-plan-billing" key={title} data-product={id} data-featured={fig?.featured || undefined}>
        <header className="ss-plan-head">
          <h3 className="ss-plan-name">{item.title}{fig?.featured ? <span className="ss-plan-tag">{t.pricingPopularTag}</span> : null}</h3>
          <fieldset className="ss-plan-periods ss-card-billing" aria-label={`${item.title} — ${t.pricingBillingLabel}`}>
            <label>
              <input type="radio" name={`billing-${id}`} value="month" defaultChecked />
              <span>{t.pricingBillingMonthly}</span>
            </label>
            <label>
              <input type="radio" name={`billing-${id}`} value="year" />
              <span>{t.pricingBillingYearly}</span>
            </label>
          </fieldset>
        </header>
        {state("month", item, id, fig)}
        {state("year", yearly, `${id}-annual`, yearlyFig)}
      </article>
    );
  };

  return (
    <>
      <SiteHeader config={config} />
      <main id="ss-main">
        <section className="ss-page-head">
          <div className="ss-container">
            <h1 className="ss-page-title">{page.h1 ?? "Pricing"}</h1>
          </div>
        </section>
        {page.sections.map((section) => {
          if (section.id === "plans") {
            return (
              <Section key={section.id} id={section.id} title={section.title} lead={section.body}>
                <div className="ss-pricing">
                  {card("Free")}
                  <div className="ss-plan-column">
                    <h3 className="ss-plan-column-name">{t.pricingSubColumnTitle}</h3>
                    {paidCard("Pro")}
                    {paidCard("Studio")}
                  </div>
                  {card("50 HD Faces Pack", true)}
                </div>
              </Section>
            );
          }
          if (section.id === "comparison" && section.table) {
            return (
              <Section key={section.id} id={section.id} title={section.title} lead={section.body}>
                <div className="ss-scroll">
                  <table className="ss-table">
                    <caption>{section.table.caption}</caption>
                    <thead>
                      <tr>
                        <th scope="col">{t.pricingFeatureCol}</th>
                        {section.table.columns.map((column) => (
                          <th scope="col" key={column}>
                            {column}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {section.table.rows.map((row) => (
                        <tr key={row.cells[0]}>
                          <th scope="row">{row.cells[0]}</th>
                          {row.cells.slice(1).map((cell, index) => (
                            <td key={index} className={index === 1 ? "ss-col-featured" : undefined}>
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {section.table.lastCheckedAt ? (
                  <p className="ss-table-note">
                    <time dateTime={section.table.lastCheckedAt}>
                      {t.tableCheckedOn} {section.table.lastCheckedAt}
                    </time>
                  </p>
                ) : null}
              </Section>
            );
          }
          if (section.id === "faq" && (page.faq ?? []).length > 0) {
            return (
              <Section key={section.id} id={section.id} title={section.title} lead={section.body}>
                <figure
                  className="ss-figure"
                  role="img"
                  aria-label="How billing runs: the first month is charged at the intro price, the plan renews at its regular monthly price, you can cancel at any time, and the plan stays active to the end of the period you paid for before cloud exports stop."
                >
                  <div className="ss-figure-flow">
                    <span className="ss-figure-step">First month — intro price</span>
                    <span className="ss-figure-arrow" aria-hidden="true">→</span>
                    <span className="ss-figure-step">Renews at the regular monthly price</span>
                    <span className="ss-figure-arrow" aria-hidden="true">→</span>
                    <span className="ss-figure-step">Cancel any time</span>
                    <span className="ss-figure-arrow" aria-hidden="true">→</span>
                    <span className="ss-figure-step">Active to the period&apos;s end, then cloud exports stop</span>
                  </div>
                  <figcaption>The pack is a one-time purchase — no renewal, and its 50 exports never expire.</figcaption>
                </figure>
                <div className="ss-faq">
                  {(page.faq ?? []).map((item) => (
                    <details className="ss-faq-item" key={item.question}>
                      <summary>{item.question}</summary>
                      <div className="ss-faq-answer">{renderInline(item.answer, `pricing-faq-${item.question.slice(0, 16)}`)}</div>
                    </details>
                  ))}
                </div>
              </Section>
            );
          }
          if (section.id === "trust") {
            return (
              <Section key={section.id} id={section.id} title={section.title}>
                <p>{renderInline(section.body ?? "", `pricing-${section.id}`)}</p>
                <p className="ss-portal-line">
                  <a className="ss-plan-cta" href="/api/pay/portal" data-shipsite-billing-portal>
                    {t.pricingManagePlan}
                  </a>
                </p>
              </Section>
            );
          }
          return (
            <Section key={section.id} id={section.id} title={section.title}>
              <p>{renderInline(section.body ?? "", `pricing-${section.id}`)}</p>
            </Section>
          );
        })}
        <Closing
          id="open-free"
          title={t.pricingClosingTitle}
          line={t.pricingClosingLine}
          action={
            <a className="ss-primary" href="/#face-tool">
              {t.pricingClosingAction}
            </a>
          }
        />
      </main>
      <SiteFooter config={config} />
    </>
  );
}
