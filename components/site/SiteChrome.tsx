"use client";

import { Brand, Footer, Header } from "@/components/Layout";
import { AccountArea } from "@/components/AccountArea";
import { usePathname } from "next/navigation";
import type { SiteConfig } from "@/lib/site-config";
import { siteConfig } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";
import { AnalyticsTags } from "@/components/site/AnalyticsTags";
import { contactEmail } from "@/lib/contact";

// The site's shared chrome: reads lib/site-config.json (nav, footer groups,
// brand) and composes the layout kit's Header and Footer with the design's own
// look (app/globals.css). Every page renders both, so every published page is
// reachable and the skip link sits first on each one. The header is a client
// component so aria-current follows the real pathname, not a prop each page
// must pass. The brand mark is the comp's: a coral face oval on the dark ground.

const EMAIL = contactEmail;

function BrandMark({ config }: { config: SiteConfig }) {
  return (
    <img
      className="brand-logo"
      src={config.brandLogo ?? "/brand/logo.svg"}
      width={28}
      height={28}
      alt=""
      aria-hidden="true"
    />
  );
}

/** The header row: the brand, config.nav's links plus Contact, aria-current set from the page's own path. */
export function SiteHeader({ config, currentPath }: { config: SiteConfig; currentPath?: string }) {
  const pathname = usePathname();
  const strings = uiStringsFor(config.language);
  const current = normalize(pathname ?? currentPath ?? "/");
  const entries = [
    ...config.nav.map((link) => ({ label: link.label, href: link.href })),
    { label: strings.navContact, href: "/contact/" },
  ].filter((link, index, list) => link.href !== "/" && list.findIndex((other) => other.href === link.href) === index);

  return (
    <>
      <AnalyticsTags />
      <a className="ss-skip" href="#ss-main">
        {strings.skipToContent}
      </a>
      <Header
        brand={<Brand name={config.brandName} logo={<BrandMark config={config} />} />}
        links={entries.map((link) => (
          <a
            key={link.href}
            href={link.href}
            aria-current={current === normalize(link.href) ? "page" : undefined}
          >
            {link.label}
          </a>
        ))}
        menuLabel={strings.menuOpen}
        actions={<AccountArea />}
      />
    </>
  );
}

// The pages export with trailing slashes; the client pathname may or may not
// carry one, so compare on the bare path.
function normalize(path: string): string {
  if (path.length > 1 && path.endsWith("/")) return path.slice(0, -1);
  return path;
}

/** The footer: one column per config.footerGroups group, the owner's email (P34) and the small print. */
export function SiteFooter({ config }: { config: SiteConfig }) {
  const note = config.footerNote ?? "";
  const [before, ...after] = note.split(EMAIL);
  return (
    <Footer
      smallprint={
        <p>
          {before}
          <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
          {after.join(EMAIL)}
          {" · © 2026 AI Face Generator"}
        </p>
      }
    >
      {(config.footerGroups ?? []).map((group) => (
        <div className="ss-footer-col" key={group.title}>
          <h2 className="ss-footer-title">{group.title}</h2>
          <ul className="ss-footer-list">
            {group.links.map((link) => (
              <li key={link.href}>
                <a href={link.href}>{link.label}</a>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </Footer>
  );
}
