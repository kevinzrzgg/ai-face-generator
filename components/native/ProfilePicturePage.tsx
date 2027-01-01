// The AI profile picture generator page (content/ai-profile-picture-generator.json),
// rendered in the site's own family, as a sibling of /ai-avatar-generator/ and
// /ai-baby-face-generator/: the kit's HeroTool first screen with the same
// on-device FaceTool in its profile preset — h1, the page's last-checked date,
// one short hint, the tool — then the policy and size answer sections in
// content order, each opening with a direct answer, requirements linked to
// their official sources and advice labelled as advice, the FAQ and the
// closing back to the tool. A tool_variant of the home's generator — no new
// engine, no upload, no sign-up, no price (free-first launch).
import { Closing, Faq, Points, Section } from "../Layout";
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import FaceTool from "./FaceTool";
import GenerationDemo from "./GenerationDemo";
import ProfileExamples from "./ProfileExamples";
import { sanitizePageContent } from "@/lib/content";
import { uiStringsFor } from "@/lib/ui-strings";
import { renderInline } from "@/lib/rich-text";
import type { NativeRouteProps } from "./registry";

type ItemLike = { title?: string; body?: string };
type TableLike = { caption?: string; columns?: string[]; rows?: string[][] };
type SectionLike = { id: string; title: string; body?: string; items?: ItemLike[]; paras?: string[]; table?: TableLike };

/** Topic ids the page's in-page links use, beside the content section id. */
const SECTION_ALIASES: Record<string, string> = {
  generator: "controls",
  "where-allowed": "profiles-not-avatars",
  sizes: "download",
  disclosure: "limits",
  "vs-stock": "examples",
};

export default function ProfilePicturePage({ content, config }: NativeRouteProps) {
  const page = sanitizePageContent(content);
  const t = uiStringsFor(config.language);
  const hdHref = page.ctas.find((cta) => cta.href.includes("pricing"))?.href ?? "/pricing/";
  // The closing back to the tool renders last, after the FAQ, so the page ends
  // with the way back to the generator rather than with the question list.
  const closing = page.sections.find((section) => section.id === "next-step");
  const sections = page.sections.filter((section) => section.id !== "next-step") as unknown as SectionLike[];
  // The page shows when its policy and size claims were last checked; the date
  // comes from the page's own content, not the build day.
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
  const hint = typeof raw.heroHint === "string" ? raw.heroHint : null;

  return (
    <>
      <SiteHeader config={config} />
      <main id="ss-main">
        <section className="ss-hero" id="profile-tool">
          <div className="ss-hero-head">
            <h1>{page.h1}</h1>
            {lastUpdatedLabel ? (
              <p className="ss-table-note ss-page-updated">
                Last updated: <time dateTime={lastUpdated ?? undefined}>{lastUpdatedLabel}</time>
              </p>
            ) : null}
            {hint ? <p className="ss-hero-hint">{hint}</p> : null}
          </div>
          <div className="ss-hero-tool"><FaceTool strings={t} hdHref={hdHref} variant="profile" /></div>
        </section>
        {sections.map((section) => {
          const items = (section.items ?? []) as ItemLike[];
          const paras = (section.paras ?? []).map((para, index) => (
            <p key={`para-${index}`}>{renderInline(para, `${section.id}-p${index}`)}</p>
          ));
          // Older in-page links and the frozen section list name these blocks
          // by their topic. The visible id stays the content id; the alias is
          // the jump target those links still use.
          const alias = SECTION_ALIASES[section.id];
          return (
            <Section
              key={section.id}
              id={section.id}
              title={section.title}
              lead={section.body}
            >
              {alias ? <span id={alias} /> : null}
              {/* The explanation paragraphs lead everywhere except the sizes
                  section, where the table is the direct answer and the
                  paragraphs explain it below. */}
              {section.id !== "sizes" ? paras : null}
              {section.id === "generator" ? <GenerationDemo mode="avatar" /> : null}
              {section.id === "where-allowed" && items.length ? (
                <>
                  {/* A figure keeps this section on the feature column. Without
                      it the prose shrink rule narrows the container to 64rem,
                      so the second of three tracks starts 29px right of the
                      example cards' second track at 1440. */}
                  <figure
                    className="ss-figure"
                    role="img"
                    aria-label="Three kinds of profile: personal and community accounts, professional and workplace profiles, and brand and organisation accounts."
                  >
                    <div className="ss-figure-grid">
                      <span className="ss-figure-chip">Personal and community — advice</span>
                      <span className="ss-figure-chip">Workplace profiles — check the terms</span>
                      <span className="ss-figure-chip">Brand accounts — logo or a real photo</span>
                    </div>
                    <figcaption>Which profiles a generated face fits, before the detail below.</figcaption>
                  </figure>
                  <Points items={items.map((item) => ({ title: item.title, text: item.body }))} />
                </>
              ) : null}
              {section.id === "sizes" && section.table ? (
                <table>
                  {section.table.caption ? <caption>{section.table.caption}</caption> : null}
                  <thead>
                    <tr>
                      {(section.table.columns ?? []).map((column) => (
                        <th key={column} scope="col">{column}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {(section.table.rows ?? []).map((row, rowIndex) => (
                      <tr key={rowIndex}>
                        {row.map((cell, cellIndex) => (
                          <td key={cellIndex}>{renderInline(cell, `sizes-r${rowIndex}c${cellIndex}`)}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : null}
              {section.id === "vs-stock" && items.length ? <ProfileExamples items={items} /> : null}
              {section.id === "sizes" ? paras : null}
            </Section>
          );
        })}
        {page.faq?.length ? (
          <Section id="faq" title={page.faqTitle ?? t.faqTitle}>
            <Faq items={page.faq.map((entry) => ({ question: entry.question, answer: entry.answer }))} />
          </Section>
        ) : null}
        {/* The route into the guide this page's reader needs next: what these
            faces are and how the same on-device engine draws them. The
            navigation alone does not carry it. */}
        <Section id="related" title="Related guide">
          <p>
            For the full picture of how the engine draws its faces, see the{" "}
            <a href="/ai-generated-faces/">AI generated faces guide</a> — what they are, how
            they are made and where each generator fits.
          </p>
        </Section>
        {closing ? (
          <Closing
            id={closing.id}
            title={closing.title}
            line={renderInline(closing.body ?? "", "next-step")}
            action={
              <a className="ss-primary" href="#profile-tool">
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
