// The AI avatar generator page (content/ai-avatar-generator.json), rendered in
// the site's own family: the kit's HeroTool first screen with the same on-device
// FaceTool in its portrait preset, then the approved sections in content order,
// the FAQ and the closing back to the tool. A tool_variant of the home's
// generator — no new engine, no upload, no sign-in, no price (free-first launch).
import { Cards, Closing, Faq, Section } from "../Layout";
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import FaceTool from "./FaceTool";
import { sanitizePageContent } from "@/lib/content";
import { uiStringsFor } from "@/lib/ui-strings";
import { renderInline } from "@/lib/rich-text";
import type { NativeRouteProps } from "./registry";

/** Sections the design sets on the tone step (a band), in the arc's rhythm. */
const BANDED_SECTIONS = new Set(["use-cases"]);

type ItemLike = { title?: string; body?: string };

export default function AvatarPage({ content, config }: NativeRouteProps) {
  const page = sanitizePageContent(content);
  const t = uiStringsFor(config.language);
  const hdHref = page.ctas.find((cta) => cta.href.includes("pricing"))?.href ?? "/pricing/";

  return (
    <>
      <SiteHeader config={config} />
      <main id="ss-main">
        <section className="ss-hero" id="avatar-tool">
          <div className="ss-hero-head"><h1>{page.h1}</h1></div>
          <div className="ss-hero-tool"><FaceTool strings={t} hdHref={hdHref} variant="avatar" /></div>
          <div className="ss-hero-intro"><p>{page.heroText}</p></div>
        </section>
        {page.sections.map((section) => {
          if (section.id === "next-step") {
            return (
              <Closing
                key={section.id}
                id={section.id}
                title={section.title}
                line={renderInline(section.body ?? "", "next-step")}
                action={
                  <a className="ss-primary" href="#avatar-tool">
                    {t.toolGenerate}
                  </a>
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
      </main>
      <SiteFooter config={config} />
    </>
  );
}
