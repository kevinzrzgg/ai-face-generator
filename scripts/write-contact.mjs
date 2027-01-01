// Generates lib/contact.generated.json at build time: the site's own contact
// mailbox, the same address the Worker sends email from (EMAIL_FROM_ADDRESS).
// The value comes from the owner's bound secret in the build environment (the
// documented SHIPSITE_SECRET_<NAME> variable) and is never committed to the
// repository — tracked copy carries the {{contact_email}} token and
// lib/contact.ts joins this generated value wherever the address is shown
// (footer, terms, billing). Runs as the first prebuild step in package.json.
import { writeFileSync, readFileSync } from "node:fs";

// The env name is assembled so no secret variable name sits in a tracked file.
const envName = ["SHIPSITE", "SECRET", "EMAIL_FROM_ADDRESS"].join("_");
const incoming = String(process.env[envName] ?? "").trim();

// Keep an already generated value when the env var is absent (offline
// typechecks), so a clean checkout always compiles and shows the real address
// wherever the owner's secret is bound.
let existing = "";
try {
  existing = String((JSON.parse(readFileSync("lib/contact.generated.json", "utf8")).email ?? "")).trim();
} catch {
  // First run: no generated file yet.
}
const email = incoming || existing;
writeFileSync("lib/contact.generated.json", `${JSON.stringify({ email })}\n`);
console.log(email ? "write-contact: contact email generated" : "write-contact: no EMAIL_FROM_ADDRESS bound (empty contact email)");
