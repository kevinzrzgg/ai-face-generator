import { Section, Closing } from "../Layout";

import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { renderInline } from "@/lib/rich-text";
import { uiStringsFor } from "@/lib/ui-strings";
import { sanitizePageContent } from "@/lib/content";
import type { NativeRouteProps } from "./registry";

/** The paid tiers' display figures, read from the approved pricing contract
 * (.shipsite/plan/pricing.md tiers[]): the big number is the amount the
 * checkout charges — $10 a month for Pro, the monthly average for the
 * yearly tier, the flat price for the pack. The contract sets no intro
 * price, so no price is struck anywhere. content/pricing.json carries the
 * same prices in prose. */
const TIER_IDS: Record<string, string> = {
  Free: "free",
  Pro: "pro",
  "Pro yearly": "pro-annual",
  "Credit pack": "pack",
};

const TIER_FIGURES: Record<string, { amount: string; period: string; featured?: boolean }> = {
  free: { amount: "$0", period: "forever" },
  pro: { amount: "$10", period: "/mo", featured: true },
  "pro-annual": { amount: "$8.33", period: "/mo · billed $100 yearly", featured: true },
  pack: { amount: "$4.99", period: "once" },
};

/** The row each paid card leads with: the felt value the approved pricing
 * contract's conversion_design.felt_value sells, then the cloud-minute
 * entitlement the tier buys and its price from the contract's tiers[]
 * (Pro 490/mo at $10, the yearly tier bills the same monthly quota once a
 * year, the pack sells 120 total for $4.99 once). No per-export price: the
 * contract prices no tier by the export, so the page sells none. */
const PLAN_ROWS: Record<string, { lead: string; size: string; price: string }> = {
  pro: {
    lead: "Sharp 1024x1024 faces in seconds, ready for anything you publish",
    size: "490 cloud minutes a month",
    price: "$10 a month",
  },
  "pro-annual": {
    lead: "Everything in Pro, billed yearly — twelve months for the price of ten",
    size: "490 cloud minutes a month",
    price: "$100 a year",
  },
  pack: {
    lead: "A batch of HD faces, bought once, yours forever",
    size: "120 cloud minutes, never expire",
    price: "$4.99 once",
  },
};

// Sales are on (owner request 2026-12-15 — "要收费，要接登录和支付"): every paid
// tier's call to action is its own checkout link — /api/pay/checkout?plan=<tier
// id>, tagged data-shipsite-checkout data-product=<tier id> — so each
// subscription billing state and the one-time pack buy from the page itself.

type PlanItem = { title?: string; body?: string };

/** /pricing/ — the free tool, Pro and the one-time credit pack side by side.
 * Pro keeps its own Monthly/Annual switch in the card header (owner request:
 * the switch sits in the card, like the reference design). Sales are on, so
 * every paid tier's call to action is its own checkout link; the page's
 * closing action leads back to the free tool. */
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
          <ul className="ss-plan-options">
            <li>
              <div className="ss-plan-option" data-shipsite-plan-option data-product={id}>
                <span className="ss-plan-option-lead">{PLAN_ROWS[id]?.lead}</span>
                <span className="ss-plan-option-size">{PLAN_ROWS[id]?.size}</span>
                <span className="ss-plan-option-price">
                  {fig?.amount} {fig?.period}
                </span>
              </div>
            </li>
          </ul>
        ) : (
          <p className="ss-plan-price">
            <span className="ss-plan-amount">{fig?.amount}</span>
            <span className="ss-plan-period">{fig?.period}</span>
          </p>
        )}
        <p className="ss-plan-body">{renderInline(item.body ?? "", `plan-${id}`)}</p>
        {paid ? (
          <a className="ss-plan-cta ss-primary" href={`/api/pay/checkout?plan=${id}`} data-shipsite-checkout data-product={id}>
            {id === "pack" ? t.planCtaBuyPack : t.planCtaSubscribe}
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
        <ul className="ss-plan-options">
          <li>
            <label className="ss-plan-option" htmlFor={`billing-${id}-month`} data-billing="month" data-shipsite-plan-option data-product={id}>
              <span className="ss-plan-option-lead">{PLAN_ROWS[id]?.lead}</span>
              <span className="ss-plan-option-size">{PLAN_ROWS[id]?.size}</span>
              <span className="ss-plan-option-price">{PLAN_ROWS[id]?.price}</span>
            </label>
          </li>
          <li>
            <label className="ss-plan-option" htmlFor={`billing-${id}-year`} data-billing="year" data-shipsite-plan-option data-product={`${id}-annual`}>
              <span className="ss-plan-option-lead">{PLAN_ROWS[`${id}-annual`]?.lead}</span>
              <span className="ss-plan-option-size">{PLAN_ROWS[`${id}-annual`]?.size}</span>
              <span className="ss-plan-option-price">{PLAN_ROWS[`${id}-annual`]?.price}</span>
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
                    {paidCard("Pro")}
                    {card("Credit pack", true)}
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
                  aria-label="How billing runs: Pro charges $10 a month, renews monthly until cancelled, and you can cancel at any time."
                >
                  <div className="ss-figure-flow">
                    <span className="ss-figure-step">Pro: $10 a month</span>
                    <span className="ss-figure-arrow" aria-hidden="true">→</span>
                    <span className="ss-figure-step">Renews monthly</span>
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
