import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { LegalBody } from "../site/LegalBody";
import { sanitizePageContent } from "@/lib/content";
import type { NativeRouteProps } from "./registry";

/** /privacy/ — what the site stores: nothing from the free tool, the input
 * a cloud export sends, and contact messages. The longest of the legal
 * pages; its reading sections give the kit's page index on desktop. */
export default function PrivacyPage({ route, content, config }: NativeRouteProps) {
  const page = sanitizePageContent(content);
  return (
    <>
      <SiteHeader config={config} />
      <main id="ss-main">
        <LegalBody
          h1={page.h1 ?? "Privacy"}
          heroText={page.heroText}
          sections={page.sections}
          language={config.language ?? "en"}
        />
      </main>
      <SiteFooter config={config} />
    </>
  );
}
