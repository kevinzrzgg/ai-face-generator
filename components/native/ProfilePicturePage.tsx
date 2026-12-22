// The AI profile picture generator page (content/ai-profile-picture-generator.json),
// rendered in the site's own family, as a sibling of /ai-avatar-generator/ and
// /ai-baby-face-generator/: the kit's HeroTool first screen with the same
// on-device FaceTool in its profile preset, then the approved sections in
// content order, the FAQ and the closing back to the tool. A tool_variant of
// the home's generator — no new engine, no upload, no sign-in, no price
// (free-first launch). The approved copy is rendered as it is.
import { Cards, Closing, Faq, Section } from "../Layout";
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import FaceTool from "./FaceTool";
import GenerationDemo from "./GenerationDemo";
import ProfileExamples from "./ProfileExamples";
import { sanitizePageContent } from "@/lib/content";
import { uiStringsFor } from "@/lib/ui-strings";
import { renderInline } from "@/lib/rich-text";
import type { NativeRouteProps } from "./registry";

type ItemLike = { title?: string; body?: string };

export default function ProfilePicturePage({ content, config }: NativeRouteProps) {
  const page = sanitizePageContent(content);
  const t = uiStringsFor(config.language);
  const hdHref = page.ctas.find((cta) => cta.href.includes("pricing"))?.href ?? "/pricing/";
  // The closing back to the tool renders last, after the FAQ, so the page ends
  // with the way back to the generator rather than with the question list.
  const closing = page.sections.find((section) => section.id === "next-step");
  const sections = page.sections.filter((section) => section.id !== "next-step");
  return (
    <>
      <SiteHeader config={config} />
      <main id="ss-main">
        <section className="ss-hero" id="profile-tool">
          <div className="ss-hero-head">
            <h1>{page.h1}</h1>
          </div>
          <div className="ss-hero-tool"><FaceTool strings={t} hdHref={hdHref} variant="profile" /></div>
          <div className="ss-hero-intro">
            <p>{renderInline(page.heroText ?? "", "profile-intro")}</p>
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
              {section.id === "generator" ? <GenerationDemo mode="avatar" /> : null}
              {section.id === "download" ? page.ctas.map(cta => (
                <a key={cta.href} className="ss-secondary" href={cta.href}>{cta.label}</a>
              )) : null}
              {items.length ? (
                section.id === "examples" ? (
                  <ProfileExamples items={items} />
                ) : (
                  <Cards>
                    {items.map((item, index) => (
                      <article className="ss-card" key={item.title ?? index}>
                        <h3 className="ss-card-title">{item.title}</h3>
                        <p className="ss-card-body">{renderInline(item.body ?? "", `item-${section.id}-${index}`)}</p>
                      </article>
                    ))}
                  </Cards>
                )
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
