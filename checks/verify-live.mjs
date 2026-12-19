// The site's own live-use test: drive every control a visitor can use on the
// deployed site, check the visible result of each, and report one VERIFY_LIVE
// line. Runs in Chromium and WebKit (SHIPSITE_BROWSER); the Chromium run also
// repeats the core job in a phone context without WebGPU.
import { chromium, webkit } from "playwright";
import { setTimeout as sleep } from "node:timers/promises";

const URL = process.env.SHIPSITE_URL;
const BROWSER = process.env.SHIPSITE_BROWSER || "chromium";
if (!URL) { console.error("SHIPSITE_URL missing"); process.exit(2); }

const results = { controls: [], downloads: [], share: null, overflow: [], consoleErrors: [], failedRequests: [] };
const fails = [];
const ok = (name, cond, detail) => {
  results.controls.push({ name, ok: !!cond, detail: String(detail).slice(0, 160) });
  if (!cond) fails.push(`${name}: ${detail}`);
};

function watch(page) {
  page.on("console", (m) => {
    if (m.type() === "error" && !/\[Report Only\]|report-only/i.test(m.text())) results.consoleErrors.push(m.text().slice(0, 200));
  });
  page.on("requestfailed", (r) => {
    if (r.url().startsWith(URL) && !r.url().includes("/api/generate")) results.failedRequests.push(`${r.url()} ${r.failure()?.errorText ?? ""}`.slice(0, 200));
  });
  page.on("response", (r) => {
    if (r.url().startsWith(URL) && r.status() >= 400 && !r.url().includes("/api/generate")) results.failedRequests.push(`${r.url()} ${r.status()}`.slice(0, 200));
  });
}

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

async function firstScreenTool(page, label) {
  const tool = page.locator('section[data-capability="face-generator"]').first();
  await tool.scrollIntoViewIfNeeded();
  const btn = tool.locator("> button.ss-generate");
  await btn.waitFor({ state: "visible", timeout: 10000 });
  const box = await btn.boundingBox();
  ok(`${label} generate in first screen`, !!box && box.y + box.height <= 900 && box.y >= 0, `button at y=${box && Math.round(box.y)}`);
  const gender = tool.locator('select[data-tool-input="gender"]');
  ok(`${label} gender select visible`, await gender.isVisible(), "gender select");
  return { tool, btn };
}

async function driveTool(page, label) {
  const { tool, btn } = await firstScreenTool(page, label);
  const ageOut = tool.locator(".ss-field-age output");
  const ageIn = tool.locator('input[data-tool-input="age"]');

  // selects: change gender and emotion, values stick
  await tool.locator('select[data-tool-input="gender"]').selectOption("Male");
  ok(`${label} gender=Male sticks`, (await tool.locator('select[data-tool-input="gender"]').inputValue()) === "Male", "select value");
  await tool.locator('select[data-tool-input="emotion"]').selectOption({ index: 2 });
  ok(`${label} emotion select sticks`, (await tool.locator('select[data-tool-input="emotion"]').inputValue()) !== "happy", "select value");

  // age slider: a direct value change moves it, the visible output follows
  const before = await ageOut.textContent();
  await ageIn.fill("46");
  const after = await ageOut.textContent();
  ok(`${label} slider moves value`, (await ageIn.inputValue()) === "46" && after !== before, `${before} -> ${after}`);

  // preset chip: second chip (Baby face) sets age 8
  const chip = tool.locator(".ss-chip-row button.ss-chip").nth(1);
  await chip.click();
  ok(`${label} baby chip pressed`, (await chip.getAttribute("aria-pressed")) === "true", "aria-pressed");
  ok(`${label} baby chip sets age 8`, (await ageOut.textContent()) === "8", `age=${await ageOut.textContent()}`);

  // seed: invalid value shows an error next to the button; randomize gives a number
  await tool.locator(".ss-more summary").click();
  const seed = tool.locator('input[data-tool-input="seed"]');
  await seed.fill("abc");
  await btn.click();
  const err = tool.locator('.ss-tool-error[data-error="seed"]');
  await err.waitFor({ state: "visible", timeout: 5000 });
  ok(`${label} invalid seed error`, await err.isVisible(), "seed error shown");
  await tool.locator(".ss-more-body button.ss-secondary").click();
  const rnd = (await seed.inputValue()).trim();
  ok(`${label} randomize gives numeric seed`, /^\d+$/.test(rnd), `seed=${rnd}`);

  // generate: wait state with progress, then the result with its data
  await btn.click();
  await tool.locator(".ss-wait").waitFor({ state: "visible", timeout: 3000 });
  const prog = tool.locator(".ss-wait progress");
  ok(`${label} progress shown while working`, await prog.isVisible(), "progress element");
  const result = tool.locator(".ss-result");
  await result.waitFor({ state: "visible", timeout: 20000 });
  const img = result.locator("img");
  ok(`${label} result image 256x256`, (await img.getAttribute("width")) === "256" && (await img.getAttribute("height")) === "256", "img attrs");
  const data = JSON.parse(await tool.locator("pre[data-tool-output]").textContent());
  ok(`${label} data has image/seed/width/height`, !!data.image && data.width === 256 && data.height === 256 && typeof data.seed === "number", JSON.stringify({ seed: data.seed }));
  const outBox = await result.boundingBox();
  ok(`${label} result on first screen`, !!outBox && outBox.y + Math.min(outBox.height, 300) <= 920, `result y=${outBox && Math.round(outBox.y)}`);

  // download: PNG bytes, native size, non-empty
  const [dl] = await Promise.all([
    page.waitForEvent("download", { timeout: 10000 }),
    result.locator("a.ss-download").click(),
  ]);
  const path = await dl.path();
  const buf = await import("node:fs/promises").then((f) => f.readFile(path));
  const magicOk = buf.subarray(0, 8).equals(PNG_MAGIC);
  ok(`${label} download is PNG`, magicOk && buf.length > 1000, `${buf.length} bytes, magic=${magicOk}, name=${dl.suggestedFilename()}`);
  results.downloads.push({ name: `${label} png`, ok: magicOk && buf.length > 1000, type: "PNG", bytes: buf.length });

  // play-the-result-both-ways equivalent: generate again from the result state
  await btn.click();
  await result.waitFor({ state: "visible", timeout: 20000 });
  const data2 = JSON.parse(await tool.locator("pre[data-tool-output]").textContent());
  ok(`${label} generate again works`, typeof data2.seed === "number", "second result");

  // the marked example: one control fills every input and renders it
  await tool.locator("button.ss-example[data-shipsite-example]").click();
  await result.waitFor({ state: "visible", timeout: 20000 });
  const ex = JSON.parse(await tool.locator("pre[data-tool-output]").textContent());
  ok(`${label} example runs`, typeof ex.seed === "number" && ex.seed === 424242, `seed=${ex.seed}`);
  return ex.seed;
}

async function promptLane(page, label) {
  const lane = page.locator("details.ss-prompt-lane").first();
  await lane.evaluate((d) => { d.open = true; });
  const input = lane.locator('input[data-tool-input="prompt"]');
  await input.waitFor({ state: "visible", timeout: 5000 });
  const btn = lane.locator("button.ss-generate").first();
  await lane.locator("button.ss-example[data-shipsite-example]").click();
  const filled = await input.inputValue();
  ok(`${label} prompt example fills input`, filled.length > 10, `example: ${filled.slice(0, 40)}`);
  await input.fill("");
  await btn.click();
  await lane.locator(".ss-tool-error").first().waitFor({ state: "visible", timeout: 5000 });
  ok(`${label} prompt empty error`, true, "invalid prompt answered");
  await input.fill("an elderly fisherman with weathered skin, studio portrait");
  await btn.click();
  const err2 = lane.locator(".ss-tool-error, .ss-auth-entry, [data-error]").last();
  await err2.waitFor({ state: "visible", timeout: 20000 });
  const text = (await err2.textContent()).trim();
  ok(`${label} prompt lane honest state`, text.length > 0, `answer: ${text.slice(0, 60)}`);
}

async function pricing(page) {
  const pro = page.locator('article.ss-plan-billing[data-product="pro"]');
  await pro.scrollIntoViewIfNeeded();
  ok("pricing pro card", await pro.isVisible(), "pro card");
  const proText = await pro.textContent();
  ok("pricing monthly price", proText.includes("$10 a month"), "$10 a month");
  ok("pricing yearly price", proText.includes("$100 a year"), "$100 a year");
  await page.locator("#billing-pro-year").check();
  await sleep(300);
  const yearCta = pro.locator('.ss-plan-billing-set[data-billing="year"] a.ss-plan-cta');
  const monthCta = pro.locator('.ss-plan-billing-set[data-billing="month"] a.ss-plan-cta');
  ok("pricing year switch shows annual checkout", await yearCta.isVisible() && (await yearCta.getAttribute("href")).includes("plan=pro-annual"), "annual link visible");
  ok("pricing year switch hides monthly checkout", !(await monthCta.isVisible()), "monthly link hidden");
  await page.locator("#billing-pro-month").check();
  ok("pricing month switch restores", await monthCta.isVisible(), "monthly link back");
  const pack = page.locator('a[href="/api/pay/checkout?plan=pack"][data-shipsite-checkout]');
  ok("pricing pack checkout link", (await pack.count()) >= 1, "pack link");
  const freeCard = page.locator('article.ss-plan[data-product="free"]');
  ok("pricing free card has no checkout", await freeCard.locator("a[data-shipsite-checkout]").count() === 0, "free card clean");
}

async function contact(page) {
  const form = page.locator("form[data-shipsite-contact]");
  await form.scrollIntoViewIfNeeded();
  await form.locator('input[name="email"]').fill("verify-live@example.com");
  await form.locator("textarea[name=\"message\"]").fill("verify-live smoke test message — safe to ignore");
  await form.locator("button[type=\"submit\"], button:not([type])").first().click();
  const status = form.locator("p[data-shipsite-status]");
  await status.waitFor({ state: "visible", timeout: 20000 });
  const text = await status.textContent();
  ok("contact stored", /stored|sent|received|saved|thank/i.test(text || ""), `status: ${(text || "").slice(0, 80)}`);
}

async function overflow(page, route) {
  await page.goto(`${URL}${route}`, { waitUntil: "load" });
  await sleep(500);
  const w = await page.evaluate(() => document.documentElement.scrollWidth);
  results.overflow.push({ route, scrollWidth: w });
  ok(`overflow ${route}`, w <= 392, `scrollWidth=${w}`);
}

async function run(bROWSER) {
  const launcher = BROWSER === "webkit" ? webkit : chromium;
  const browser = await launcher.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  watch(page);

  await page.goto(`${URL}/`, { waitUntil: "load" });
  await driveTool(page, "home");
  await promptLane(page, "home");

  await page.goto(`${URL}/ai-avatar-generator/`, { waitUntil: "load" });
  const avatarChip = page.locator(".ss-chip-row button.ss-chip").last();
  await avatarChip.click();
  ok("avatar page Avatar chip selects", (await avatarChip.getAttribute("aria-pressed")) === "true", "aria-pressed");
  await driveTool(page, "avatar");

  await page.goto(`${URL}/pricing/`, { waitUntil: "load" });
  await pricing(page);

  await page.goto(`${URL}/contact/`, { waitUntil: "load" });
  await contact(page);

  results.controls.push({ name: "console clean", ok: results.consoleErrors.length === 0, detail: results.consoleErrors.join(" | ").slice(0, 160) });
  results.controls.push({ name: "requests clean", ok: results.failedRequests.length === 0, detail: results.failedRequests.join(" | ").slice(0, 160) });
  if (results.consoleErrors.length) fails.push(`consoleErrors: ${results.consoleErrors[0]}`);
  if (results.failedRequests.length) fails.push(`failedRequests: ${results.failedRequests[0]}`);

  if (BROWSER === "chromium") {
    const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await phone.addInitScript(() => { delete Navigator.prototype.gpu; });
    watch(phone);
    await phone.goto(`${URL}/`, { waitUntil: "load" });
    const btn = phone.locator('section[data-capability="face-generator"] > button.ss-generate');
    await btn.waitFor({ state: "visible", timeout: 10000 });
    const inView = await btn.evaluate((el) => el.getBoundingClientRect().bottom <= window.innerHeight);
    ok("phone tool on first screen", inView, "generate button within 844px");
    await phone.locator('section[data-capability="face-generator"] > button.ss-generate').click();
    await phone.locator(".ss-result").first().waitFor({ state: "visible", timeout: 20000 });
    ok("phone generate produces result", true, "result visible at 390px, no WebGPU");
    for (const route of ["/", "/pricing/", "/ai-avatar-generator/", "/contact/"]) await overflow(phone, route);
    await phone.close();
  }

  await browser.close();
}

try {
  await run(BROWSER);
} catch (e) {
  fails.push(`script error: ${String(e).slice(0, 300)}`);
  results.controls.push({ name: "script", ok: false, detail: String(e).slice(0, 160) });
}
console.log("VERIFY_LIVE " + JSON.stringify(results));
if (fails.length) { console.error("FAILURES:\n" + fails.join("\n")); process.exit(1); }
process.exit(0);
