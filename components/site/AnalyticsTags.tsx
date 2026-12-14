"use client";

import { useEffect } from "react";
import { isPreviewDeployment, siteConfig } from "@/lib/site-config";

// The site's analytics tag loader (owner-accounts.md "Analytics"). The owner's
// analytics ids live in lib/site-config.json's analyticsTags — data the
// platform keeps current with the owner's connected accounts — never hard-coded
// here and never read from process.env. The component renders nothing and
// appends each tag's script with document.createElement inside useEffect, on
// the production site only (never on a preview).

type PlausibleTag = { src?: string; domain?: string };
type CloudflareTag = string | { token?: string };

type AnalyticsTagsConfig = {
  ga4?: string;
  gtm?: string;
  clarity?: string;
  plausible?: string | PlausibleTag;
  cloudflare?: CloudflareTag;
};

type GtagWindow = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
};

type ClarityWindow = Window & {
  clarity?: ((...args: unknown[]) => void) & { q?: unknown[] };
};

function appendScript(src: string, attrs: Record<string, string> = {}) {
  const element = document.createElement("script");
  element.src = src;
  element.async = true;
  for (const [key, value] of Object.entries(attrs)) {
    element.setAttribute(key, value);
  }
  document.head.appendChild(element);
}

export function AnalyticsTags() {
  useEffect(() => {
    if (isPreviewDeployment()) return;
    const tags = (siteConfig.analyticsTags ?? {}) as AnalyticsTagsConfig;
    try {
      if (tags.ga4) {
        const w = window as GtagWindow;
        w.dataLayer = w.dataLayer || [];
        // Bootstrap as ordinary code, not an injected inline script.
        w.gtag = function gtag() {
          w.dataLayer?.push(arguments);
        };
        appendScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(tags.ga4)}`);
        w.gtag("js", new Date());
        w.gtag("config", tags.ga4);
      }
      if (tags.gtm) {
        const w = window as GtagWindow;
        w.dataLayer = w.dataLayer || [];
        w.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
        appendScript(`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(tags.gtm)}`);
      }
      if (tags.clarity) {
        const w = window as ClarityWindow;
        w.clarity =
          w.clarity ||
          function clarity(...args: unknown[]) {
            if (w.clarity) {
              w.clarity.q = w.clarity.q || [];
              w.clarity.q.push(args);
            }
          };
        appendScript(`https://www.clarity.ms/tag/${encodeURIComponent(tags.clarity)}`);
      }
      if (tags.plausible) {
        const plausible = typeof tags.plausible === "string" ? { domain: tags.plausible } : tags.plausible;
        if (plausible.domain) {
          appendScript(plausible.src || "https://plausible.io/js/script.js", {
            "data-domain": plausible.domain,
          });
        }
      }
      if (tags.cloudflare) {
        const beacon: Record<string, unknown> =
          typeof tags.cloudflare === "string" ? { token: tags.cloudflare } : tags.cloudflare;
        appendScript("https://static.cloudflareinsights.com/beacon.min.js", {
          "data-cf-beacon": JSON.stringify(beacon),
        });
      }
    } catch {
      // A vendor's failure is never the page's.
    }
  }, []);

  return null;
}
