// The AI baby face generator page (content/ai-baby-face-generator.json), a
// content article in the site's own family: the kit's page head with the
// approved h1, hero text and the one primary action into the hub tool, then
// the approved sections in copy order (plain bodies read in the kit's column,
// item lists become Cards), the FAQ last. No tool, no upload, no price —
// the free on-device generator on / answers this page's need.
import { Cards, Faq, Section } from "../Layout";
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { sanitizePageContent } from "@/lib/content";
import { uiStringsFor } from "@/lib/ui-strings";
import { renderInline } from "@/lib/rich-text";
import type { NativeRouteProps } from "./registry";

type ItemLike = { title?: string; body?: string };

export default function BabyFacePage({ content, config }: NativeRouteProps) {
  const page = sanitizePageContent(content);
  const t = uiStringsFor(config.language);
  const cta = page.ctas[0];

  return (
    <>
      <SiteHeader config={config} />
      <main id="ss-main">
        <article>
          <section className="ss-page-head">
            <div className="ss-container">
              <h1 className="ss-page-title">{page.h1}</h1>
              {page.heroText ? <p className="ss-page-lead">{page.heroText}</p> : null}
              {cta ? (
                <p>
                  <a className="ss-primary" href={cta.href}>
                    {cta.label}
                  </a>
                </p>
              ) : null}
            </div>
          </section>
          {page.sections.map((section) => {
            const items = (section.items ?? []) as ItemLike[];
            return (
              <Section
                key={section.id}
                id={section.id}
                title={section.title}
                lead={items.length ? section.body : undefined}
              >
                {items.length ? null : section.body}
                {items.length ? (
                  <Cards>
                    {items.map((item, index) => (
                      <article className="ss-card" key={item.title ?? index}>
                        <h3 className="ss-card-title">{item.title}</h3>
                        <p className="ss-card-body">{renderInline(item.body ?? "", `item-${section.id}-${index}`)}</p>
                      </article>
                    ))}
                  </Cards>
                ) : null}
              </Section>
            );
          })}
          {page.faq?.length ? (
            <Section id="faq" title={t.faqTitle}>
              <Faq items={page.faq.map((entry) => ({ question: entry.question, answer: entry.answer }))} />
            </Section>
          ) : null}
        </article>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
