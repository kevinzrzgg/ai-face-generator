// The AI generated faces guide (content/ai-generated-faces.json), rendered in
// the site's own family — the same header, footer, type, palette and section
// components as /pricing/ and /ai-avatar-generator/. A content page: no tool,
// no sign-in, no upload, no price (free-first launch); it ends by sending the
// reader to the on-device generator on the home page.
import { Cards, Closing, Faq, Section } from "../Layout";
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { sanitizePageContent } from "@/lib/content";
import { uiStringsFor } from "@/lib/ui-strings";
import { renderInline } from "@/lib/rich-text";
import type { NativeRouteProps } from "./registry";

/** Sections the design sets on the tone step (a band), in the arc's rhythm. */
const BANDED_SECTIONS = new Set(["use-cases"]);

type ItemLike = { title?: string; body?: string };

export default function AiGeneratedFacesPage({ content, config }: NativeRouteProps) {
  const page = sanitizePageContent(content);
  const t = uiStringsFor(config.language);
  const [generate, plans] = page.ctas;

  return (
    <>
      <SiteHeader config={config} />
      <main id="ss-main">
        <article>
          <section className="ss-page-head">
            <div className="ss-container">
              <h1 className="ss-page-title">{page.h1}</h1>
              {page.heroText ? <p className="ss-page-lead">{page.heroText}</p> : null}
            </div>
          </section>
          {page.sections.map((section) => {
            if (section.id === "start-here") {
              return (
                <Closing
                  key={section.id}
                  id={section.id}
                  title={section.title}
                  line={renderInline(section.body ?? "", "start-here")}
                  action={
                    <>
                      <a className="ss-primary" href={generate?.href ?? "/"}>
                        {generate?.label ?? t.toolGenerate}
                      </a>
                      {plans ? (
                        <a className="ss-secondary" href={plans.href}>
                          {plans.label}
                        </a>
                      ) : null}
                    </>
                  }
                />
              );
            }
            const items = (section.items ?? []) as ItemLike[];
            return (
              <Section
                key={section.id}
                id={section.id}
                title={section.title}
                lead={section.body}
                band={BANDED_SECTIONS.has(section.id)}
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
