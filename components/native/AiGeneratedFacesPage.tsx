// The AI generated faces guide (content/ai-generated-faces.json), rendered in
// the site's own family as a sibling of the tool pages: the kit's hero with the
// page's h1, the approved hero text once in main prose and the page's calls to
// action, then the approved sections in content order (each gallery as
// equal-width Cards), the FAQ, and the closing — its stable where-next section
// — rendered once at the end. Content only: no new tool, no sign-in, no
// upload, no price.
import { Cards, Closing, Faq, Section } from "../Layout";
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { sanitizePageContent } from "@/lib/content";
import { uiStringsFor } from "@/lib/ui-strings";
import { renderInline } from "@/lib/rich-text";
import type { NativeRouteProps } from "./registry";

type ItemLike = { title?: string; body?: string };

export default function AiGeneratedFacesPage({ content, config }: NativeRouteProps) {
  const page = sanitizePageContent(content);
  const t = uiStringsFor(config.language);
  // The closing ("where-next") renders once at the end, after the FAQ; every
  // other section keeps its content order, including the worked case and the
  // troubleshooting sections the JSON places after it.
  const closing = page.sections.find((section) => section.id === "where-next");
  const sections = page.sections.filter((section) => section.id !== "where-next");
  const primary = page.ctas.find((cta) => cta.primary) ?? page.ctas[0];
  const primaryHref = primary?.href ?? "/";

  return (
    <>
      <SiteHeader config={config} />
      <main id="ss-main">
        <section className="ss-hero" id="faces-guide">
          <div className="ss-hero-head">
            <h1>{page.h1}</h1>
          </div>
          <div className="ss-hero-intro"><p>{page.heroText}</p></div>
          <div className="ss-cluster">
            {page.ctas.map((cta) => (
              <a
                key={cta.href}
                className={cta.href === primaryHref ? "ss-primary" : "ss-secondary"}
                href={cta.href}
              >
                {cta.label}
              </a>
            ))}
          </div>
        </section>
        {sections.map((section) => {
          const items = (section.items ?? []) as ItemLike[];
          return (
            <Section
              key={section.id}
              id={section.id}
              title={section.title}
              lead={section.body}
            >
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
          <Section id="faq" title={page.faqTitle ?? t.faqTitle}>
            <Faq items={page.faq.map((entry) => ({ question: entry.question, answer: entry.answer }))} />
          </Section>
        ) : null}
        {closing ? (
          <Closing
            id={closing.id}
            title={closing.title}
            line={closing.body}
            action={
              <a className="ss-primary" href={primaryHref}>
                {primary?.label ?? "Generate a face now"}
              </a>
            }
          />
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
