import generated from "./contact.generated.json";

// The site's own contact mailbox — the same address the Worker sends from
// (EMAIL_FROM_ADDRESS). scripts/write-contact.mjs injects the value at build
// time from the owner's bound secret; it never lives in a tracked file, so
// public copy carries the {{contact_email}} token and this module joins the
// generated value wherever the address is shown (footer, terms, billing).
export const contactEmail: string = String(
  (generated as { email?: string }).email ?? "",
).trim();
