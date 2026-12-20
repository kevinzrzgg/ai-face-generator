// The AI avatar generator page (content/ai-avatar-generator.json), rendered in
// the site's own family: the kit's HeroTool first screen with the same on-device
// FaceTool in its portrait preset, then the approved sections in content order,
// the FAQ and the closing back to the tool. A tool_variant of the home's
// generator — no new engine, no upload, no sign-in, no price (free-first launch).
import { Cards, Closing, Faq, Section } from "../Layout";
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import FaceTool from "./FaceTool";
import GenerationDemo from "./GenerationDemo";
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
  // The closing back to the tool renders last, after the FAQ, so the page ends
  // with the way back to the generator rather than with the question list.
  const closing = page.sections.find((section) => section.id === "next-step");
  const sections = page.sections.filter((section) => section.id !== "next-step");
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

  return (
    <>
      <SiteHeader config={config} />
      <main id="ss-main">
        <section className="ss-hero" id="avatar-tool">
          <div className="ss-hero-head">
            <h1>{page.h1}</h1>
            {lastUpdatedLabel ? (
              <p className="ss-table-note ss-page-updated">
                Last updated: <time dateTime={lastUpdated ?? undefined}>{lastUpdatedLabel}</time>
              </p>
            ) : null}
            <p className="ss-hero-hint">Pick gender, age and expression, press Generate — the 256×256 PNG downloads straight from your browser.</p>
          </div>
          <div className="ss-hero-tool"><FaceTool strings={t} hdHref={hdHref} variant="avatar" /></div>
          <div className="ss-hero-intro">
            <p>{page.heroText}</p>
            <p>
              Want an infant's face instead? The{" "}
              <a href="/ai-baby-face-generator/">AI baby face generator</a> runs this same engine preset for baby faces.
            </p>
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
              band={BANDED_SECTIONS.has(section.id)}
            >
              {section.id === "generation-example" ? <GenerationDemo mode="avatar" /> : null}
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
            line={renderInline(closing.body ?? "", "next-step")}
            action={
              <a className="ss-primary" href="#avatar-tool">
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
