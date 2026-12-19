import { Section } from "../Layout";

import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { renderInline } from "@/lib/rich-text";
import { uiStringsFor } from "@/lib/ui-strings";
import { sanitizePageContent } from "@/lib/content";
import type { NativeRouteProps } from "./registry";
import ContactForm from "./ContactForm";

/** /contact/ — the working form with the message kinds beside it (sticky,
 * on the surface tone), and the quiet limits line under the row, so the
 * note a visitor needs sits with the form, not a screen away. */
export default function ContactPage({ route, content, config }: NativeRouteProps) {
  const page = sanitizePageContent(content);
  const language = config.language ?? "en";
  const [write, kinds, limits] = page.sections;
  const kindItems = kinds?.items ?? [];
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
        <article>
        <section className="ss-page-head">
          <div className="ss-container">
            <h1 className="ss-page-title">{page.h1 ?? "Contact"}</h1>
            {page.heroText ? <p className="ss-page-lead">{page.heroText}</p> : null}
            {lastUpdatedLabel ? (
              <p className="ss-table-note ss-page-updated">
                Last updated: <time dateTime={lastUpdated ?? undefined}>{lastUpdatedLabel}</time>
              </p>
            ) : null}
          </div>
        </section>
        {write ? (
          <Section id={write.id} title={write.title}>
            <p>{renderInline(write.body ?? "", "contact-write")}</p>
          </Section>
        ) : null}
        <div className="ss-container ss-contact-row">
          <div className="ss-contact-form">
            <ContactForm language={language} topicOptions={kindItems.map((item) => item.title ?? "")} />
          </div>
          <aside id={kinds?.id} className="ss-contact-aside">
            <h2 className="ss-aside-title">{kinds?.title}</h2>
            <ul className="ss-aside-list">
              {kindItems.map((item, index) => (
                <li className="ss-aside-item" key={item.title ?? index}>
                  <span className="ss-point-title">{item.title}</span>
                  <span>{renderInline(item.body ?? "", `contact-kind-${index}`)}</span>
                </li>
              ))}
            </ul>
          </aside>
        </div>
        {limits ? (
          <Section id={limits.id} title={limits.title}>
            <p>{renderInline(limits.body ?? "", "contact-limits")}</p>
          </Section>
        ) : null}
        </article>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
