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
  "Pro yearly": "pro_yearly",
  Studio: "studio",
  "Studio yearly": "studio_yearly",
  "50 HD Faces Pack": "pack_50",
};

const TIER_FIGURES: Record<
  string,
  { amount: string; period: string; strikethrough?: string; featured?: boolean }
> = {
  free: { amount: "$0", period: "forever" },
  pro: { amount: "$2", period: "first month, then $9/mo", strikethrough: "$9", featured: true },
  pro_yearly: { amount: "$7.42", period: "/mo · billed $89 yearly", featured: true },
  studio: { amount: "$19", period: "/mo" },
  studio_yearly: { amount: "$15.75", period: "/mo · billed $189 yearly" },
  pack_50: { amount: "$9", period: "once" },
};

type PlanItem = { title?: string; body?: string };

/** /pricing/ — three plan columns on one desktop screen: Free, the cloud HD
 * subscription (its monthly and yearly sizes switched by the billing toggle
 * beside the headline, both sets in the HTML), and the one-time HD pack.
 * Sales are paused (publicSalesAllowed), so the tiers are info cards with an
 * honest note — no checkout control — and the page's one action leads back
 * to the free tool. */
export default function PricingPage({ route, content, config }: NativeRouteProps) {
  const page = sanitizePageContent(content);
  const t = uiStringsFor(config.language ?? "en");
  const items: PlanItem[] = [];
  for (const section of page.sections) if (section.id === "plans") items.push(...(section.items ?? []));
  const byTitle = new Map(items.map((item) => [item.title ?? "", item]));
  const card = (title: string) => {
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
      </article>
    );
  };

  return (
    <>
      <SiteHeader config={config} />
      <main id="ss-main">
        <section className="ss-page-head">
          <div className="ss-container ss-pricing-head-row">
            <h1 className="ss-page-title">{page.h1 ?? "Pricing"}</h1>
            <fieldset className="ss-plan-periods ss-billing-toggle" aria-label={t.pricingBillingLabel}>
              <label>
                <input type="radio" name="billing-period" id="billing-month" value="month" defaultChecked />
                <span>{t.pricingBillingMonthly}</span>
              </label>
              <label>
                <input type="radio" name="billing-period" id="billing-year" value="year" />
                <span>{t.pricingBillingYearly}</span>
              </label>
            </fieldset>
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
                    <div className="ss-plan-set" data-billing-set="month">
                      {card("Pro")}
                      {card("Studio")}
                    </div>
                    <div className="ss-plan-set" data-billing-set="year">
                      {card("Pro yearly")}
                      {card("Studio yearly")}
                    </div>
                  </div>
                  {card("50 HD Faces Pack")}
                  <p className="ss-plan-note">{t.pricingPausedNote}</p>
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
