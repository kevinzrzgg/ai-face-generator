// The home page, ported from the approved first-screen comp
// (.shipsite/plan/approved-drafts/home.html): one headline line, the face
// generator, its intro line, then the approved sections in content order
// (the owner reorders them from the Studio — they render in array order, never
// by id), the FAQ, and the closing back to the tool.
import { Fragment } from "react";
import type { ReactNode } from "react";
import { Cards, Closing, Faq, Points, Section } from "../Layout";
import type { Point } from "../Layout";
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import FaceTool from "./FaceTool";
import GenerationDemo from "./GenerationDemo";
import WeeklyResults from "./WeeklyResults";
import { sanitizePageContent } from "@/lib/content";
import { uiStringsFor } from "@/lib/ui-strings";
import type { UiStrings } from "@/lib/ui-strings";
import { renderInline } from "@/lib/rich-text";
import type { NativeRouteProps } from "./registry";

/** Sections the design sets on the tone step (a band), in the arc's rhythm. */
const BANDED_SECTIONS = new Set(["how-it-works", "uses", "comparison", "hd-plans"]);

/** Sections whose item lists read as plain titled points, not cards — keeps
 * the page out of the card-grid template while `uses` and `tool-explainer`
 * keep one card moment. */
const PLAINLIST_SECTIONS = new Set(["samples", "privacy", "licensing", "hd-plans"]);

type StepLike = { title?: string; text?: string; body?: string };
type ItemLike = { title?: string; body?: string };
type RowLike = { cells?: string[]; recordKey?: string; status?: string; sourceUrl?: string };
type TableLike = { caption?: string; columns?: string[]; rows?: RowLike[]; lastCheckedAt?: string };

function statusWord(status: string, t: UiStrings): string {
  if (status === "working") return t.statusWorking;
  if (status === "expired") return t.statusExpired;
  return t.statusUnconfirmed;
}

/** Code-drawn figures: a landing point for the eye on every screen, drawn in
 * code from each section's own facts (no external asset, no stock photo). */
function FigureChips({ chips, label, caption }: { chips: readonly string[]; label: string; caption?: string }) {
  return (
    <figure className="ss-figure" role="img" aria-label={label}>
      <div className="ss-figure-grid">
        {chips.map((chip) => (
          <span className="ss-figure-chip" key={chip}>{chip}</span>
        ))}
      </div>
      {caption ? <figcaption>{caption}</figcaption> : null}
    </figure>
  );
}

function FigureFlow({ steps, label, caption }: { steps: readonly string[]; label: string; caption?: string }) {
  return (
    <figure className="ss-figure" role="img" aria-label={label}>
      <div className="ss-figure-flow">
        {steps.map((step, index) => (
          <Fragment key={step}>
            {index > 0 ? <span className="ss-figure-arrow" aria-hidden="true">→</span> : null}
            <span className="ss-figure-step">{step}</span>
          </Fragment>
        ))}
      </div>
      {caption ? <figcaption>{caption}</figcaption> : null}
    </figure>
  );
}

/** One figure per section id, rendered under that section's own copy. */
const FIGURES: Record<string, ReactNode> = {
  "tool-explainer": (
    <FigureFlow
      steps={["Set gender, age and emotion", "Drawn on your device", "256×256 PNG downloads"]}
      label="The pipeline end to end: you set gender, age and emotion; the face is drawn on your own device; the download is a 256 by 256 PNG."
      caption="The free pipeline, end to end."
    />
  ),
  samples: (
    <FigureChips
      chips={["Children", "Working-age adults", "Grey-haired elders", "Neutral", "Smiling", "Serious"]}
      label="The ranges the age and emotion parameters cover: children, working-age adults and grey-haired elders; neutral, smiling and serious expressions."
      caption="What the age and emotion parameters cover."
    />
  ),
  privacy: (
    <FigureChips
      chips={["Free tool — drawn and kept on your device", "HD plans — rendered by the stronger cloud model"]}
      label="Where the face is made: the free tool runs on your device and the file never leaves it; the paid HD plans render on the cloud model."
    />
  ),
  "gan-face-generator": (
    <FigureFlow
      steps={["Random noise", "One network invents a face", "The other judges it real or fake", "Rounds of training"]}
      label="A GAN in moves: one network invents faces, the other judges whether they look real, and the inventions improve round after round."
      caption="The noise-to-portrait pipeline behind every face."
    />
  ),
  licensing: (
    <FigureChips
      chips={["Synthetic by construction", "No watermark on the download", "Commercial licence on the paid HD plans"]}
      label="Licensing at a glance: every face is synthetic, downloads carry no watermark, and the paid HD plans add a commercial licence."
    />
  ),
  "hd-plans": (
    <figure
      className="ss-figure"
      role="img"
      aria-label="Size comparison: the free download is 256 by 256 pixels; the paid cloud HD export is 1024 by 1024, four times the side."
    >
      <div className="ss-figure-sizes">
        <span className="ss-figure-size">
          <span className="ss-size-box" style={{ width: 52, height: 52 }} aria-hidden="true" />
          Free — 256×256
        </span>
        <span className="ss-figure-size">
          <span className="ss-size-box" style={{ width: 208, height: 208 }} aria-hidden="true" />
          HD plans — 1024×1024
        </span>
      </div>
      <figcaption>The paid cloud export is four times the side of the free download.</figcaption>
    </figure>
  ),
  "random-mode": (
    <FigureFlow
      steps={["Press Random", "A seed is stamped into the seed box", "A stranger draws in seconds"]}
      label="Random mode in moves: one press stamps a random seed and draws a completely random face in seconds."
      caption="Random mode, one press end to end."
    />
  ),
  "random-seed": (
    <FigureChips
      chips={["Same seed", "Same gender, age and emotion", "Same face — on this device or any other"]}
      label="Seed reproducibility: with the same seed and the same settings, the engine draws the same face every time."
      caption="What the seed guarantees."
    />
  ),
  "random-uses": (
    <FigureChips
      chips={["Test profiles and dummy data", "Crowd scenes and background faces", "Character brainstorming", "Inspiration with no wrong answer"]}
      label="What random faces get used for: test profiles and dummy data, crowd scenes and background faces, character brainstorming and quick inspiration."
      caption="Where a chance face fits."
    />
  ),
  "vs-library": (
    <FigureFlow
      steps={["A static library ships fixed photos", "This engine invents on demand", "The seed space is the catalog"]}
      label="The difference from a static face library: a library serves pre-rendered photos from a fixed catalog, while this generator invents each face on the spot from the seed you land on."
      caption="Static library versus on-the-spot generation."
    />
  ),
  "random-example": <GenerationDemo mode="random" />,
  faq: (
    <FigureChips
      chips={["Real people? No — invented from random noise", "999,999 seeds × settings — millions of faces", "Free to try; HD plans for commercial work", "No advertising or tracking cookies"]}
      label="The FAQ's answers at a glance: the faces are invented from random noise, the seed space covers millions of combinations, the tool is free to try with paid HD plans for commercial work, and no advertising or tracking cookies run."
      caption="The FAQ's answers at a glance."
    />
  ),
};

/** The comparison table: rows cite their source, the last column states the row's status once, and the check date sits beside the table. */
function HomeTable({ table, t }: { table: TableLike; t: UiStrings }) {
  const columns = table.columns ?? [];
  const rows = table.rows ?? [];
  const statusColumn = columns.length - 1;
  return (
    <>
      <div className="ss-scroll">
        <table className="ss-table">
        {table.caption ? <caption>{table.caption}</caption> : null}
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column} scope="col">{column}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => {
            const cells = row.cells ?? [];
            return (
              <tr key={row.recordKey ?? rowIndex}>
                {cells.map((cell, columnIndex) => {
                  if (columnIndex === 0 && row.sourceUrl) {
                    return (
                      <th key={columnIndex} scope="row">
                        <a href={row.sourceUrl} target="_blank" rel="noopener noreferrer">{renderInline(cell, `r${rowIndex}c0`)}</a>
                      </th>
                    );
                  }
                  if (columnIndex === statusColumn && row.status) {
                    return (
                      <td key={columnIndex}>
                        <span className="ss-status" data-status={row.status}>{statusWord(row.status, t)}</span>
                      </td>
                    );
                  }
                  return <td key={columnIndex}>{renderInline(cell, `r${rowIndex}c${columnIndex}`)}</td>;
                })}
              </tr>
            );
          })}
        </tbody>
        </table>
      </div>
      {table.lastCheckedAt ? (
        <p className="ss-table-note">
          {t.tableCheckedOn}{" "}
          <time dateTime={table.lastCheckedAt}>{table.lastCheckedAt}</time>
        </p>
      ) : null}
    </>
  );
}

export default function HomePage({ route, content, config }: NativeRouteProps) {
  const page = sanitizePageContent(content);
  const t = uiStringsFor(config.language);
  const hdHref = page.ctas.find((cta) => cta.href.includes("pricing"))?.href ?? "/pricing/";
  const generateCta = page.ctas.find((cta) => cta.primary) ?? page.ctas[0];
  // The closing back to the tool renders last, after the FAQ, so the page ends
  // with the way back to the tool rather than with the question list.
  const closing = page.sections.find((section) => section.id === "closing");
  const sections = page.sections.filter((section) => section.id !== "closing");

  return (
    <>
      <SiteHeader config={config} />
      <main id="ss-main">
        <section className="ss-hero" id="face-tool">
          <div className="ss-hero-head">
            <h1>{page.h1}</h1>
            <p className="ss-hero-hint">Press Random for a stranger in one click — the same seed brings the same face back.</p>
          </div>
          <div className="ss-hero-tool"><FaceTool strings={t} hdHref={hdHref} /><WeeklyResults /></div>
          <div className="ss-hero-intro"><p>{page.heroText}</p></div>
        </section>
        {sections.map((section) => {
          const steps = (section.steps ?? []) as StepLike[];
          const items = (section.items ?? []) as ItemLike[];
          const table = section.table as unknown as TableLike | undefined;
          // The plainlist sections read as a bare half-width prose column
          // otherwise; their own figure sits beside the text in the kit's
          // aside half instead of trailing under it.
          const aside = PLAINLIST_SECTIONS.has(section.id) ? (FIGURES[section.id] ?? null) : null;
          return (
            <Section
              key={section.id}
              id={section.id}
              title={section.title}
              lead={section.body}
              aside={aside}
              band={BANDED_SECTIONS.has(section.id)}
            >
              {section.steps ? (
                <Points
                  ordered
                  items={steps.map((step, index): Point => ({
                    key: String(index),
                    title: step.title,
                    text: step.text ?? step.body,
                  }))}
                />
              ) : null}
              {section.items ? (
                PLAINLIST_SECTIONS.has(section.id) ? (
                  <ul className="ss-plainlist">
                    {items.map((item, index) => (
                      <li key={item.title ?? index}>
                        <span className="ss-point-title">{item.title}</span>
                        <span className="ss-plainlist-text">{renderInline(item.body ?? "", `item-${section.id}-${index}`)}</span>
                      </li>
                    ))}
                  </ul>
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
              {table ? <HomeTable table={table} t={t} /> : null}
              {aside ? null : (FIGURES[section.id] ?? null)}
            </Section>
          );
        })}
        {page.faq?.length ? (
          <Section id="faq" title={t.faqTitle}>
            {FIGURES.faq}
            <Faq items={page.faq.map((entry) => ({ question: entry.question, answer: entry.answer }))} />
          </Section>
        ) : null}
        {closing ? (
          <Closing
            id={closing.id}
            title={closing.title}
            line={closing.body}
            action={
              <a className="ss-primary" href="#face-tool">
                {generateCta?.label ?? t.toolGenerate}
              </a>
            }
          />
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
