import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { LegalBody } from "../site/LegalBody";
import { sanitizePageContent } from "@/lib/content";
import type { NativeRouteProps } from "./registry";

/** /refund/ — the refund policy: hosted payments, cancellation at any
 * time, the 14-day unused-allowance refund, and non-affiliation. */
export default function RefundPage({ route, content, config }: NativeRouteProps) {
  const page = sanitizePageContent(content);
  return (
    <>
      <SiteHeader config={config} />
      <main id="ss-main">
        <LegalBody
          h1={page.h1 ?? "Refund Policy"}
          heroText={page.heroText}
          sections={page.sections}
          language={config.language ?? "en"}
        />
      </main>
      <SiteFooter config={config} />
    </>
  );
}
