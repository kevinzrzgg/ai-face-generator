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

/** The big figure block each card leads with (owner request orq_r1cbsq05ck —
 * price and offer visible at a glance, like the reference design and the Free
 * card's own figure): one entry per billing state, rendered directly under the
 * card header before the plan options, and switched with that card's
 * Monthly/Annual radio. Prices come from the same contract as TIER_FIGURES. */
const CARD_FIGURES: Record<
  string,
  { amount: string; period: string; strikethrough?: string; terms: string; badge?: string }
> = {
  pro: {
    amount: "$2",
    period: "first month",
    strikethrough: "$9/mo",
    terms: "Then $9/mo. Cancel before renewal.",
    badge: "First month $2",
  },
  "pro-annual": {
    amount: "$89",
    period: "a year",
    terms: "Two months free vs paying monthly. Cancel before renewal.",
  },
  studio: {
    amount: "$19",
    period: "/mo",
    terms: "Billed monthly. Cancel before renewal.",
  },
  "studio-annual": {
    amount: "$189",
    period: "a year",
    terms: "Saves $39 a year against paying monthly. Cancel before renewal.",
  },
};

/** The row each paid card leads with: the felt value the approved pricing
 * contract's conversion_design.felt_value sells, then the HD-export count the
 * tier buys and its price from the contract's tiers[] (100/mo at $9,
 * 500/mo at $19, the yearly tiers bill the same monthly quota once a year,
 * the pack sells 50 total for $9 once). Each row also states its price per
 * HD export (the row's price divided by its HD exports) so a buyer can see
 * the bigger commitment buys each face for less. */
const PLAN_ROWS: Record<string, { lead: string; size: string; price: string; unit: string }> = {
  pro: {
    lead: "Sharp 1024x1024 faces in seconds, ready for anything you publish",
    size: "100 HD exports a month",
    price: "$2 first month, then $9/mo",
    unit: "$0.09/HD export",
  },
  "pro-annual": {
    lead: "Everything in Pro, billed yearly — two months free versus paying monthly",
    size: "100 HD exports a month",
    price: "$89 a year",
    unit: "$0.074/HD export",
  },
  studio: {
    lead: "Five times the faces your campaign needs, exported in batches",
    size: "500 HD exports a month",
    price: "$19/mo",
    unit: "$0.038/HD export",
  },
  "studio-annual": {
    lead: "Everything in Studio, billed yearly — two months free versus paying monthly",
    size: "500 HD exports a month",
    price: "$189 a year",
    unit: "$0.032/HD export",
  },
  "pack-50": {
    lead: "A batch of HD faces, bought once, yours forever",
    size: "50 HD exports",
    price: "$9 once",
    unit: "$0.18/HD export",
  },
};

// Sales are on (owner request 2026-12-15 — "要收费，要接登录和支付"): every paid
// tier's call to action is its own checkout link — /api/pay/checkout?plan=<tier
// id>, tagged data-shipsite-checkout data-product=<tier id> — so each
// subscription billing state and the one-time pack buy from the page itself.

type PlanItem = { title?: string; body?: string };

/** /pricing/ — Free and the one-time pack above the two cloud HD plans.
 * Each subscription keeps its own Monthly/Annual switch in the card header.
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
        {paid && id ? (
          <>
            <div className="ss-plan-figure" data-product={id}>
              <p className="ss-plan-price">
                {fig?.strikethrough ? <s>{fig.strikethrough}</s> : null}
                <span className="ss-plan-amount">{fig?.amount}</span>
                <span className="ss-plan-period">{fig?.period}</span>
              </p>
            </div>
            <ul className="ss-plan-options">
              <li>
                <div className="ss-plan-option" data-shipsite-plan-option data-product={id}>
                  <span className="ss-plan-option-lead">{PLAN_ROWS[id]?.lead}</span>
                  <span className="ss-plan-option-size">{PLAN_ROWS[id]?.size}</span>
                  <span className="ss-plan-option-price">
                    {fig?.strikethrough ? <s>{fig.strikethrough}</s> : null}
                    {fig?.amount} {fig?.period}
                  </span>
                  {PLAN_ROWS[id]?.unit ? <span className="ss-plan-option-unit">{PLAN_ROWS[id].unit}</span> : null}
                </div>
            </li>
          </ul>
          </>
        ) : (
          <p className="ss-plan-price">
            {fig?.strikethrough ? <s>{fig.strikethrough}</s> : null}
            <span className="ss-plan-amount">{fig?.amount}</span>
            <span className="ss-plan-period">{fig?.period}</span>
          </p>
        )}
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
    const yearly = byTitle.get(`${title} yearly`);
    const monthFig = CARD_FIGURES[id];
    const yearFig = CARD_FIGURES[`${id}-annual`];
    const state = (billing: "month" | "year", tierItem: PlanItem | undefined, tierId: string) => (
      <div className="ss-plan-billing-set" data-billing={billing} data-product={tierId}>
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
              <input type="radio" name={`billing-${id}`} id={`billing-${id}-month`} value="month" defaultChecked />
              <span>{t.pricingBillingMonthly}</span>
            </label>
            <label>
              <input type="radio" name={`billing-${id}`} id={`billing-${id}-year`} value="year" />
              <span>{t.pricingBillingYearly}</span>
            </label>
          </fieldset>
        </header>
        {/* Price and offer at a glance (owner request orq_r1cbsq05ck): a big
            figure per billing state under the header, before the option rows,
            switched by the same Monthly/Annual radio as the body and CTA. */}
        {monthFig ? (
          <div className="ss-plan-figure" data-billing="month" data-product={id}>
            {monthFig.badge ? <span className="ss-plan-tag ss-plan-offer-badge">{monthFig.badge}</span> : null}
            <p className="ss-plan-price">
              <span className="ss-plan-amount">{monthFig.amount}</span>
              <span className="ss-plan-period">{monthFig.period}</span>
              {monthFig.strikethrough ? <s>{monthFig.strikethrough}</s> : null}
            </p>
            <p className="ss-plan-terms">{monthFig.terms}</p>
          </div>
        ) : null}
        {yearFig ? (
          <div className="ss-plan-figure" data-billing="year" data-product={`${id}-annual`}>
            <p className="ss-plan-price">
              <span className="ss-plan-amount">{yearFig.amount}</span>
              <span className="ss-plan-period">{yearFig.period}</span>
            </p>
            <p className="ss-plan-terms">{yearFig.terms}</p>
          </div>
        ) : null}
        <ul className="ss-plan-options">
          <li>
            <label className="ss-plan-option" htmlFor={`billing-${id}-month`} data-billing="month" data-shipsite-plan-option data-product={id}>
              <span className="ss-plan-option-lead">{PLAN_ROWS[id]?.lead}</span>
              <span className="ss-plan-option-size">{PLAN_ROWS[id]?.size}</span>
              <span className="ss-plan-option-price">{PLAN_ROWS[id]?.price}</span>
              {PLAN_ROWS[id]?.unit ? <span className="ss-plan-option-unit">{PLAN_ROWS[id].unit}</span> : null}
            </label>
          </li>
          <li>
            <label className="ss-plan-option" htmlFor={`billing-${id}-year`} data-billing="year" data-shipsite-plan-option data-product={`${id}-annual`}>
              <span className="ss-plan-option-lead">{PLAN_ROWS[`${id}-annual`]?.lead}</span>
              <span className="ss-plan-option-size">{PLAN_ROWS[`${id}-annual`]?.size}</span>
              <span className="ss-plan-option-price">{PLAN_ROWS[`${id}-annual`]?.price}</span>
              {PLAN_ROWS[`${id}-annual`]?.unit ? <span className="ss-plan-option-unit">{PLAN_ROWS[`${id}-annual`].unit}</span> : null}
            </label>
          </li>
        </ul>
        {state("month", item, id)}
        {state("year", yearly, `${id}-annual`)}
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
                <div className="ss-plans-wrap">
                  <div className="ss-plans">
                    {card("Free")}
                    {card("50 HD Faces Pack", true)}
                  </div>
                  <h3 className="ss-plan-column-name">{t.pricingSubColumnTitle}</h3>
                  <div className="ss-plans">
                    {paidCard("Pro")}
                    {paidCard("Studio")}
                  </div>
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
                  aria-label="How billing runs: the first month is charged at the intro price, the plan renews at its regular monthly price, you can cancel at any time."
                >
                  <div className="ss-figure-flow">
                    <span className="ss-figure-step">First month — intro price</span>
                    <span className="ss-figure-arrow" aria-hidden="true">→</span>
                    <span className="ss-figure-step">Renews at the regular monthly price</span>
                    <span className="ss-figure-arrow" aria-hidden="true">→</span>
                    <span className="ss-figure-step">Cancel any time</span>
                  </div>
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
