import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { LegalBody } from "../site/LegalBody";
import { sanitizePageContent } from "@/lib/content";
import type { NativeRouteProps } from "./registry";

/** /terms/ — what the faces may be used for, the commercial license, and
 * what is not permitted. */
export default function TermsPage({ route, content, config }: NativeRouteProps) {
  const page = sanitizePageContent(content);
  return (
    <>
      <SiteHeader config={config} />
      <main id="ss-main">
        <LegalBody
          h1={page.h1 ?? "Terms of use"}
          heroText={page.heroText}
          sections={page.sections}
          language={config.language ?? "en"}
        />
      </main>
      <SiteFooter config={config} />
    </>
  );
}
