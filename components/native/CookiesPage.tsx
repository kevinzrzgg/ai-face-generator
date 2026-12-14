import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { LegalBody } from "../site/LegalBody";
import { sanitizePageContent } from "@/lib/content";
import type { NativeRouteProps } from "./registry";

/** /cookies/ — the cookie policy: no non-essential cookies, no consent
 * banner, and the non-affiliation note. */
export default function CookiesPage({ route, content, config }: NativeRouteProps) {
  const page = sanitizePageContent(content);
  return (
    <>
      <SiteHeader config={config} />
      <main id="ss-main">
        <LegalBody
          h1={page.h1 ?? "Cookie Policy"}
          heroText={page.heroText}
          sections={page.sections}
          language={config.language ?? "en"}
        />
      </main>
      <SiteFooter config={config} />
    </>
  );
}
