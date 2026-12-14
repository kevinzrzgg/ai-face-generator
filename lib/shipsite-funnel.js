// The selling funnel's runtime delegate (lib/shipsite-funnel.js). Platform-owned per
// lib/shipsite-funnel.d.ts: the build writes this file fresh from the kit on every build, so
// what stands here is replaced each time; the tree shipped without it and next build cannot
// resolve the import. This stand-in implements exactly the declared contract:
//   - paywall_shown when an element marked data-shipsite-paywall is rendered and visible;
//   - cta_click when an element marked data-shipsite-cta is pressed, before navigation;
//   - the visit's one-time 16-hex reference on checkout links (data-shipsite-checkout) when
//     the visitor consents to linking, exposed as the live `ref` on the handle;
//   - refresh() re-scans after consent or DOM changes; the first install on a page wins.
export const eventAliases = Object.freeze({
  ctaClick: "cta_click",
  paywall: "paywall_shown",
  paywallShown: "paywall_shown",
  priceView: "price_view",
  firstPaidUse: "first_paid_use",
  pageView: "page_view",
  taskStart: "task_start",
  taskComplete: "task_complete",
  taskError: "task_error",
  export: "export",
});

const REF_KEY = "shipsite_ref";
const REF_RE = /^[0-9a-f]{16}$/;
const win = () => (typeof window === "undefined" ? null : window);
let memoryRef = "";

function linkAllowed() {
  const w = win();
  const decide = w && w.__shipsiteFunnelLinkAllowed;
  return typeof decide === "function" ? decide() === true : false;
}

function hex16() {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function currentRef(create) {
  const w = win();
  if (!w || !linkAllowed()) return "";
  let ref = memoryRef;
  try {
    const kept = JSON.parse(w.sessionStorage.getItem(REF_KEY) || "null");
    if (kept && REF_RE.test(String(kept.ref))) ref = kept.ref;
    else if (create && REF_RE.test(ref)) w.sessionStorage.setItem(REF_KEY, JSON.stringify({ ref }));
  } catch { /* storage unavailable: the in-memory ref still holds on this page */ }
  if (!REF_RE.test(ref || "")) {
    if (!create) return "";
    ref = hex16();
  }
  memoryRef = ref;
  try { w.sessionStorage.setItem(REF_KEY, JSON.stringify({ ref })); } catch { /* memory only */ }
  return ref;
}

function readMarks(el) {
  const props = {};
  const moment = el.getAttribute("data-shipsite-moment");
  if (moment) props.moment = moment;
  const offer = el.getAttribute("data-shipsite-offer");
  if (offer) { props.offer = offer; props.offer_id = offer; }
  const product = el.getAttribute("data-product");
  if (product) props.product = product;
  const experiment = el.getAttribute("data-experiment");
  if (experiment) props.experiment = experiment;
  const variant = el.getAttribute("data-variant");
  if (variant) props.variant = variant;
  const where = el.getAttribute("data-shipsite-where");
  if (where) props.where = where;
  return props;
}

function visible(el) {
  const w = win();
  if (!w || !el.isConnected) return false;
  let style;
  try { style = w.getComputedStyle(el); } catch { return false; }
  if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") return false;
  const rect = el.getBoundingClientRect();
  return rect.width >= 8 && rect.height >= 8;
}

export function installShipsiteFunnel(track, mayReport) {
  const w = win();
  if (!w) return null;
  if (w.__shipsiteFunnel) return w.__shipsiteFunnel; // the first install on a page wins
  const reported = new WeakSet();
  const allowed = () => (typeof mayReport === "function" ? mayReport() === true : true);

  const scan = () => {
    let cards;
    try { cards = document.querySelectorAll("[data-shipsite-paywall]"); } catch { return; }
    cards.forEach((card) => {
      if (reported.has(card) || !visible(card)) return;
      const props = readMarks(card);
      if (!allowed()) return; // unreported: a later refresh may report it once consent allows
      reported.add(card);
      track("paywall_shown", props);
    });
  };

  const attachRefs = () => {
    const ref = currentRef(false);
    if (!ref) return;
    let links;
    try { links = document.querySelectorAll("a[data-shipsite-checkout]"); } catch { return; }
    links.forEach((link) => {
      try {
        const url = new URL(link.getAttribute("href") || "", w.location.href);
        if (url.searchParams.get("ref") === ref) return;
        url.searchParams.set("ref", ref);
        link.setAttribute("href", url.pathname + url.search + url.hash);
      } catch { /* a malformed href keeps its own form */ }
    });
  };

  const press = (event) => {
    const target = event.target;
    const control = target && target.closest ? target.closest("[data-shipsite-cta]") : null;
    if (!control) return;
    const props = readMarks(control);
    const label = (control.textContent || "").trim().replace(/\s+/g, " ").slice(0, 60);
    if (label) props.label = label;
    if (allowed()) track("cta_click", props);
    if (control.matches && control.matches("a[data-shipsite-checkout]")) attachRefs();
  };

  document.addEventListener("click", press, true);
  try {
    new MutationObserver(() => { scan(); attachRefs(); }).observe(document.documentElement, {
      subtree: true, childList: true, attributes: true,
      attributeFilter: ["data-shipsite-paywall", "data-shipsite-cta"],
    });
  } catch { /* the page keeps working */ }

  const handle = {
    refresh() { scan(); attachRefs(); },
    get ref() { return currentRef(false); },
  };
  w.__shipsiteFunnel = handle;
  return handle;
}
