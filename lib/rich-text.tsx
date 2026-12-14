// Small inline markdown renderer for copy strings the layout kit does not
// handle itself (card bodies, table cells, aside text). Approved copy carries
// its citations inline as [label](href); a page that prints the words without
// the anchors fails QA's content:eeat-citations line. The kit's own Section
// lead/body/Faq strings go through the kit's internal renderer; this one is
// for the strings a page composes into its own elements.
import type { ReactNode } from "react";

const LINK = /\[([^\]]{1,160})\]\(([^)\s]{1,400})\)/g;

export function renderInline(text: string, keyPrefix = "md"): ReactNode[] {
  const source = String(text ?? "");
  const out: ReactNode[] = [];
  let last = 0;
  let match: RegExpExecArray | null;
  let index = 0;
  LINK.lastIndex = 0;
  while ((match = LINK.exec(source)) !== null) {
    if (match.index > last) out.push(source.slice(last, match.index));
    const [, label, href] = match;
    const external = /^https?:\/\//i.test(href);
    out.push(
      <a
        key={`${keyPrefix}-${index++}`}
        href={href}
        {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      >
        {label}
      </a>,
    );
    last = match.index + match[0].length;
  }
  if (last < source.length) out.push(source.slice(last));
  return out;
}
