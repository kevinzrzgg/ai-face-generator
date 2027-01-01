// The AI baby face generator page (content/ai-baby-face-generator.json),
// rendered in the site's own family, as a sibling of /ai-avatar-generator/: the
// kit's HeroTool first screen with the same on-device FaceTool in its baby
// preset, then the approved sections in content order, the FAQ and the closing
// back to the tool. A tool_variant of the home's generator — no new engine, no
// upload, no sign-in, no price (free-first launch).
import { Cards, Closing, Faq, Section } from "../Layout";
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import FaceTool from "./FaceTool";
import GenerationDemo from "./GenerationDemo";
import { sanitizePageContent } from "@/lib/content";
import { uiStringsFor } from "@/lib/ui-strings";
import { renderInline } from "@/lib/rich-text";
import type { NativeRouteProps } from "./registry";

type ItemLike = { title?: string; body?: string };

export default function BabyFacePage({ content, config }: NativeRouteProps) {
  const page = sanitizePageContent(content);
  const t = uiStringsFor(config.language);
  const hdHref = page.ctas.find((cta) => cta.href.includes("pricing"))?.href ?? "/pricing/";
  // The strategy commits this page to showing when its content was last
  // checked; the date comes from the page's own content, not the build day.
  const raw = content as Record<string, unknown>;
  const lastUpdated = typeof raw.lastUpdated === "string" ? raw.lastUpdated : null;
  const lastUpdatedLabel = lastUpdated
    ? new Date(`${lastUpdated}T00:00:00Z`).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      })
    : null;
  // The closing back to the tool renders last, after the FAQ, so the page ends
  // with the way back to the generator rather than with the question list.
  const closing = page.sections.find((section) => section.id === "next-step");
  const sections = page.sections.filter((section) => section.id !== "next-step");

  return (
    <>
      <SiteHeader config={config} />
      <main id="ss-main">
        <section className="ss-hero" id="baby-tool">
          <div className="ss-hero-head">
            <h1>{page.h1}</h1>
            {lastUpdatedLabel ? (
              <p className="ss-table-note ss-page-updated">
                Last updated: <time dateTime={lastUpdated ?? undefined}>{lastUpdatedLabel}</time>
              </p>
            ) : null}
            <p className="ss-hero-hint">Pick gender, age and expression, press Generate — a 256×256 PNG downloads straight from your browser.</p>
          </div>
          <div className="ss-hero-tool"><FaceTool strings={t} hdHref={hdHref} variant="baby" /></div>
          <div className="ss-hero-intro"><p>{page.heroText}</p></div>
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
              {section.id === "generate-free" ? <GenerationDemo mode="random" /> : null}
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
        {/* The route into the guide this page's reader needs next: what these
            faces are and how the same on-device engine draws them, with real
            parameter examples. The navigation alone does not carry it. */}
        <Section id="related" title="Related guide">
          <p>
            Curious how these faces are made at all? The{" "}
            <a href="/ai-generated-faces/">AI generated faces guide</a> explains what they are and
            how the on-device engine draws them, with real parameter examples.
          </p>
        </Section>
        {closing ? (
          <Closing
            id={closing.id}
            title={closing.title}
            line={renderInline(closing.body ?? "", "next-step")}
            action={
              <a className="ss-primary" href="#baby-tool">
                {t.toolGenerate}
              </a>
            }
          />
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
