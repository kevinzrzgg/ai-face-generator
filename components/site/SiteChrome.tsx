import { Brand, Footer, Header } from "@/components/Layout";
import { siteConfig } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";

// The site's shared chrome: a server component that reads lib/site-config.json
// (nav, footer groups, brand) and composes the layout kit's Header and Footer
// with the design's own look (app/globals.css). Every page renders both, so
// every published page is reachable and the skip link sits first on each one.
// The brand mark is the comp's: a coral face oval on the dark ground.

const EMAIL = "hello@ai-face-generator.com";

function BrandMark() {
  return (
    <img src={siteConfig.brandLogo ?? "/brand/logo.svg"} width={28} height={28} alt="" aria-hidden="true" />
  );
}

/** The header row: the brand, config.nav's links plus Contact, aria-current set from the page's own path. */
export function SiteHeader({ currentPath }: { currentPath?: string }) {
  const strings = uiStringsFor(siteConfig.language);
  const entries = [
    ...siteConfig.nav.map((link) => ({ label: link.label, href: link.href })),
    { label: strings.navContact, href: "/contact/" },
  ].filter((link, index, list) => link.href !== "/" && list.findIndex((other) => other.href === link.href) === index);

  return (
    <>
      <a className="ss-skip" href="#ss-main">
        {strings.skipToContent}
      </a>
      <Header
        brand={<Brand name={siteConfig.brandName} logo={<BrandMark />} />}
        links={entries.map((link) => (
          <a
            key={link.href}
            href={link.href}
            aria-current={currentPath && currentPath === link.href ? "page" : undefined}
          >
            {link.label}
          </a>
        ))}
        menuLabel={strings.menuOpen}
      />
    </>
  );
}

/** The footer: one column per config.footerGroups group, the owner's email (P34) and the small print. */
export function SiteFooter() {
  const note = siteConfig.footerNote ?? "";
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
      {(siteConfig.footerGroups ?? []).map((group) => (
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
