import { Section, Closing } from "../Layout";

import { renderInline } from "@/lib/rich-text";
import { uiStringsFor } from "@/lib/ui-strings";

export type LegalSection = {
  id: string;
  title: string;
  body?: string;
  items?: { title?: string; body?: string }[];
};

/** The reading body the four legal pages share: one compact heading line,
 * the policy's sections in copy order, then the page's one closing action
 * back to the tool. Only this rendering is common — the four pages carry
 * their own approved copy and length; no drawing ever set a different
 * shape for them, and each route still renders through its own page file. */
export function LegalBody({
  h1,
  heroText,
  sections,
  language,
}: {
  h1: string;
  heroText?: string;
  sections: LegalSection[];
  language: string;
}) {
  const t = uiStringsFor(language);
  return (
    <article className="ss-doc">
      <section className="ss-page-head">
        <div className="ss-container">
          <h1 className="ss-page-title">{h1}</h1>
          {heroText ? <p className="ss-page-lead">{heroText}</p> : null}
        </div>
      </section>
      {sections.map((section, index) => (
        <Section key={section.id} id={section.id} title={section.title}>
          {section.body
            ? section.body
                .split(/\n{2,}/)
                .filter(Boolean)
                .map((paragraph, p) => (
                  <p key={`${section.id}-${index}-${p}`}>{renderInline(paragraph, `${section.id}-${index}-${p}`)}</p>
                ))
            : null}
          {section.items?.length ? (
            <ul className="ss-doc-items">
              {section.items.map((item, i) => (
                <li key={i}>
                  {item.title ? <strong>{item.title}: </strong> : null}
                  {renderInline(item.body ?? "", `${section.id}-item-${i}`)}
                </li>
              ))}
            </ul>
          ) : null}
        </Section>
      ))}
      <Closing
        id="back-to-tool"
        title={t.legalClosingTitle}
        line={t.legalClosingLine}
        action={
          <a className="ss-primary" href="/#face-tool">
            {t.legalClosingAction}
          </a>
        }
      />
    </article>
  );
}
