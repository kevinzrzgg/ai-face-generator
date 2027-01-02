// The create-avatar-from-picture page (content/create-avatar-from-picture.json):
// the kit's HeroTool first screen with the local crop tool, then the guide
// sections in content order, the FAQ and the closing back to the tool. A
// companion to the generated-face tools — it frames a picture the visitor
// already has, entirely on-device; it makes no AI claim.
import { Cards, Closing, Faq, Section } from "../Layout";
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import AvatarFromPictureTool from "./AvatarFromPictureTool";
import { sanitizePageContent } from "@/lib/content";
import { renderInline } from "@/lib/rich-text";
import type { NativeRouteProps } from "./registry";

type ItemLike = { title?: string; body?: string };

export default function CreateAvatarFromPicturePage({ content, config }: NativeRouteProps) {
  const page = sanitizePageContent(content);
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
  // The closing back to the tool renders last, after the FAQ.
  const closing = page.sections.find((section) => section.id === "next-step");
  const sections = page.sections.filter((section) => section.id !== "next-step");

  return (
    <>
      <SiteHeader config={config} />
      <main id="ss-main">
        <section className="ss-hero" id="avatar-from-picture-tool">
          <div className="ss-hero-head">
            <h1>{page.h1}</h1>
            {lastUpdatedLabel ? (
              <p className="ss-table-note ss-page-updated">
                Last updated: <time dateTime={lastUpdated ?? undefined}>{lastUpdatedLabel}</time>
              </p>
            ) : null}
            <p className="ss-hero-hint">Choose a picture, frame it square or round, download a 256, 512 or 1024 px PNG — all inside your browser.</p>
          </div>
          <div className="ss-hero-tool"><AvatarFromPictureTool /></div>
          <div className="ss-hero-intro">
            <p>{page.heroText}</p>
            <p>
              Prefer a face no one has to photograph? The{" "}
              <a href="/ai-avatar-generator/">AI avatar generator</a> draws a fully synthetic portrait from
              parameters on this same site.
            </p>
          </div>
        </section>
        {sections.map((section) => {
          const items = (section.items ?? []) as ItemLike[];
          const table = section.table;
          return (
            <Section key={section.id} id={section.id} title={section.title} lead={section.body}>
              {table ? (
                <div className="ss-scroll">
                  <table className="ss-table">
                    {table.caption ? <caption>{table.caption}</caption> : null}
                    <thead>
                      <tr>
                        {table.columns.map((column) => (
                          <th scope="col" key={column}>{column}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {table.rows.map((row, rowIndex) => (
                        <tr key={rowIndex}>
                          {row.cells.map((cell, cellIndex) =>
                            cellIndex === 0 ? (
                              <th scope="row" key={cellIndex}>{cell}</th>
                            ) : (
                              <td key={cellIndex}>{renderInline(cell, `${section.id}-r${rowIndex}c${cellIndex}`)}</td>
                            ),
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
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
          <Section id="faq" title={page.faqTitle ?? "Questions"}>
            <Faq items={page.faq.map((entry) => ({ question: entry.question, answer: entry.answer }))} />
          </Section>
        ) : null}
        {closing ? (
          <Closing
            id={closing.id}
            title={closing.title}
            line={renderInline(closing.body ?? "", "next-step")}
            action={
              <a className="ss-primary" href="#avatar-from-picture-tool">
                Frame a picture
              </a>
            }
          />
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
