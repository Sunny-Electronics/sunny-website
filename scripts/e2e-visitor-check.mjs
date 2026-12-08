import { createRequire } from "node:module";
import fs from "node:fs";

const require = createRequire("/tmp/package.json");
const { chromium } = require("playwright");

const base = process.env.PREVIEW_URL || "http://127.0.0.1:4175";
const report = {
  base,
  viewports: {},
  failures: [],
};

function fail(name, detail) {
  report.failures.push({ name, detail });
  console.error("FAIL", name, detail);
}

function pass(name) {
  console.log("PASS", name);
}

async function consoleErrors(page) {
  const errors = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(String(error)));
  return errors;
}

function overlaps(a, b) {
  if (!a || !b || a.width === 0 || b.width === 0) return false;
  return !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
}

async function box(locator) {
  if ((await locator.count()) === 0) return null;
  return locator.first().boundingBox();
}

const browser = await chromium.launch({ headless: true, channel: "chrome" });

for (const viewport of [
  { name: "390", width: 390, height: 844 },
  { name: "1440", width: 1440, height: 900 },
]) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  const errors = await consoleErrors(page);
  const pageErrors = {};

  const mainRoutes = [
    "/",
    "/products",
    "/part-number-generator",
    "/industries",
    "/quality",
    "/documents",
    "/stock",
    "/quote",
    "/legal",
  ];

  for (const route of mainRoutes) {
    errors.length = 0;
    const response = await page.goto(`${base}${route}`, { waitUntil: "networkidle" });
    const status = response?.status() ?? 0;
    if (status !== 200) fail(`${viewport.name} ${route} status`, String(status));
    const heading = await page.locator("h1").first().textContent();
    if (!heading?.trim()) fail(`${viewport.name} ${route} heading`, "missing h1");
    if (errors.length) {
      pageErrors[route] = [...errors];
      fail(`${viewport.name} ${route} console`, errors.join(" | "));
    }
  }

  if (viewport.width < 1024) {
    await page.goto(`${base}/`, { waitUntil: "networkidle" });
    const dialog = page.getByRole("dialog", { name: "Site menu" });
    const labels = ["Home", "Products", "Part Number Generator", "Industries", "Quality", "Documents", "Stock", "Request Quote", "Legal"];
    for (const label of labels) {
      if (!(await dialog.isVisible())) {
        await page.getByRole("button", { name: "Open menu" }).click();
      }
      await dialog.waitFor();
      await dialog.getByRole("link", { name: label, exact: true }).click();
      await page.waitForLoadState("networkidle");
      const path = new URL(page.url()).pathname;
      const expected = {
        Home: "/",
        Products: "/products",
        "Part Number Generator": "/part-number-generator",
        Industries: "/industries",
        Quality: "/quality",
        Documents: "/documents",
        Stock: "/stock",
        "Request Quote": "/quote",
        Legal: "/legal",
      }[label];
      if (path !== expected) fail(`390 menu ${label}`, path);
      if (!(await page.locator("h1").count())) fail(`390 menu ${label} h1`, "missing");
    }
    await page.goto(`${base}/`);
    await page.getByRole("button", { name: "Open menu" }).click();
    await page.keyboard.press("Escape");
    if (await page.getByRole("dialog", { name: "Site menu" }).count()) {
      fail("390 menu escape", "dialog still open");
    } else pass("390 menu escape");
    pass("390 mobile menu links");
  } else {
    await page.goto(`${base}/`, { waitUntil: "networkidle" });
    const nav = page.locator("nav").first();
    for (const [label, expected] of [
      ["Products", "/products"],
      ["Part Number Generator", "/part-number-generator"],
      ["Industries", "/industries"],
      ["Quality", "/quality"],
      ["Stock", "/stock"],
    ]) {
      await nav.getByRole("link", { name: label, exact: true }).click();
      await page.waitForLoadState("networkidle");
      if (new URL(page.url()).pathname !== expected) fail(`1440 nav ${label}`, page.url());
      await page.goto(`${base}/`);
    }
    pass("1440 desktop nav links");
  }

  for (const route of ["/", "/products", "/quote/smd-crystal"]) {
    await page.goto(`${base}${route}`, { waitUntil: "domcontentloaded" });
    const blocked = await page.evaluate(() => {
      const chat = document.querySelector("[data-sunny-chat]");
      const controls = [...document.querySelectorAll("a, button, input, select, textarea")].filter((element) => {
        if (element.closest("[data-sunny-chat]")) return false;
        const style = getComputedStyle(element);
        if (style.display === "none" || style.visibility === "hidden" || style.pointerEvents === "none") return false;
        const box = element.getBoundingClientRect();
        return box.width > 0 && box.height > 0;
      });
      const hits = [];
      for (const element of controls) {
        element.scrollIntoView({ block: "center", inline: "nearest" });
        const box = element.getBoundingClientRect();
        const top = document.elementFromPoint(box.left + box.width / 2, box.top + Math.min(box.height / 2, 12));
        if (top && chat?.contains(top)) {
          hits.push((element.innerText || element.getAttribute("aria-label") || element.tagName).trim().slice(0, 60));
        }
      }
      return hits;
    });
    if (blocked.length) fail(`${viewport.name} chat overlap ${route}`, blocked.slice(0, 6).join(" | "));
  }
  pass(`${viewport.name} chat does not cover controls`);

  await page.goto(`${base}/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Chat with Sunny" }).click();
  await page.locator("[aria-label=Sunnychat] textarea").fill("What package is SX-32?");
  await page.getByRole("button", { name: "Send message" }).click();
  await page.getByText("What package is SX-32?").waitFor({ timeout: 20000 });
  await page.locator("[aria-label=Sunnychat]").getByText(/3\.2|package|datasheet/i).first().waitFor({ timeout: 20000 });
  pass(`${viewport.name} chat reply`);

  report.viewports[viewport.name] = { pageErrors };
  await context.close();
}

const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();

async function open(route) {
  const response = await page.goto(`${base}${route}`, { waitUntil: "domcontentloaded" });
  await page.locator("h1").first().waitFor({ timeout: 15000 });
  return response;
}

const seen = new Set();
const queue = ["/"];
const broken = [];
while (queue.length) {
  const route = queue.shift();
  if (seen.has(route)) continue;
  seen.add(route);
  const response = await open(route);
  const status = response?.status() ?? 0;
  if (status >= 400) broken.push({ route, status });
  const hrefs = await page.locator("a[href]").evaluateAll((anchors) =>
    anchors.map((anchor) => anchor.getAttribute("href") || ""),
  );
  for (const href of hrefs) {
    if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("http")) continue;
    const path = href.split("#")[0].split("?")[0];
    if (path.endsWith(".pdf")) continue;
    if (path.startsWith("/") && !seen.has(path)) queue.push(path);
  }
}
if (broken.length) fail("internal link crawl", JSON.stringify(broken));
else pass(`internal crawl ${seen.size} routes`);
report.crawled = [...seen];
report.brokenLinks = broken;

await open("/products");
const datasheets = [];
const quotes = [];
const sectionButtons = page.locator("[data-testid^=section-]");
const sectionCount = await sectionButtons.count();
for (let sectionIndex = 0; sectionIndex < sectionCount; sectionIndex += 1) {
  await sectionButtons.nth(sectionIndex).click();
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const more = page.getByTestId("button-show-more-products");
    if (!(await more.count())) break;
    const before = await page.locator("a[data-testid^=datasheet-]").count();
    await more.evaluate((button) => button.click());
    await page.waitForFunction(
      (previous) => document.querySelectorAll("a[data-testid^=datasheet-]").length > previous,
      before,
    );
  }
  const found = await page.locator("a[data-testid^=datasheet-]").evaluateAll((anchors) =>
    anchors.map((anchor) => ({
      id: anchor.getAttribute("data-testid"),
      href: anchor.getAttribute("href"),
      target: anchor.getAttribute("target"),
      rel: anchor.getAttribute("rel"),
    })),
  );
  datasheets.push(...found);
  const sectionQuotes = await page.locator("a").evaluateAll((anchors) =>
    anchors
      .filter((anchor) => anchor.textContent?.trim() === "Request Quote" && anchor.getAttribute("href")?.startsWith("/quote/"))
      .map((anchor) => anchor.getAttribute("href")),
  );
  quotes.push(...sectionQuotes);
}
const uniqueDatasheets = [...new Map(datasheets.map((item) => [item.id, item])).values()];
datasheets.length = 0;
datasheets.push(...uniqueDatasheets);
const uniqueQuotes = [...new Set(quotes)];
quotes.length = 0;
quotes.push(...uniqueQuotes);
if (datasheets.length !== 96) fail("datasheet count", String(datasheets.length));
const badAttrs = datasheets.filter((item) => item.target !== "_blank" || !item.rel?.includes("noopener"));
if (badAttrs.length) fail("datasheet new tab", JSON.stringify(badAttrs.slice(0, 3)));
let pdfFailures = 0;
for (const item of datasheets) {
  const url = new URL(item.href, base);
  url.hash = "";
  const response = await page.request.get(url.toString());
  const type = response.headers()["content-type"] || "";
  if (response.status() !== 200 || !type.includes("application/pdf")) {
    pdfFailures += 1;
    if (pdfFailures < 5) fail(`pdf ${item.id}`, `${response.status()} ${type} ${url.pathname}`);
  }
}
if (!pdfFailures && datasheets.length === 96) pass("96 datasheet PDFs");

if (datasheets.length) {
  const popupPromise = page.waitForEvent("popup");
  await page.locator("a[data-testid^=datasheet-]").first().evaluate((anchor) => anchor.click());
  const popup = await popupPromise;
  await popup.waitForURL(/\.pdf/, { timeout: 15000 });
  if (!popup.url().includes(".pdf")) fail("datasheet popup", popup.url() || "(empty)");
  else pass("datasheet opens a new tab");
  await popup.close();
}

let detailFailures = 0;
for (const item of datasheets) {
  const id = item.id.replace(/^datasheet-/, "");
  const response = await open(`/products/${id}`);
  const heading = (await page.locator("h1").textContent()) || "";
  if ((response?.status() ?? 0) !== 200 || !heading.trim()) {
    detailFailures += 1;
    if (detailFailures <= 5) fail(`detail ${id}`, `${response?.status()} ${heading}`);
  }
}
if (!detailFailures && datasheets.length === 96) {
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.locator("h1").waitFor();
  const refreshed = (await page.locator("h1").textContent()) || "";
  if (!refreshed.trim()) fail("detail refresh", "blank");
  else pass("96 product details load directly and the last one survives refresh");
}

if (quotes.length !== 96) fail("product quote links", String(quotes.length));
let prefillFailures = 0;
for (const href of quotes) {
  await open(href);
  await page.locator("select").first().waitFor();
  const part = new URL(href, base).searchParams.get("partNumber") || "";
  const selected = await page.locator("select").first().inputValue();
  const notes = await page.locator("#field-notes").inputValue();
  const normalize = (value) => value.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const ok =
    normalize(selected.split("—")[0]) === normalize(part) ||
    (selected === "Not sure" && notes.includes(part));
  if (!ok) {
    prefillFailures += 1;
    if (prefillFailures <= 8) fail(`prefill ${part}`, selected);
  }
}
if (!prefillFailures && quotes.length === 96) pass("96 product quote prefills");

await open("/stock");
const stockLinks = await page.locator("tbody a").evaluateAll((anchors) =>
  anchors.map((anchor) => ({ text: anchor.textContent?.trim(), href: anchor.getAttribute("href") })),
);
for (const link of stockLinks) {
  await open(link.href);
  await page.locator("#field-notes").waitFor();
  const notes = await page.locator("#field-notes").inputValue();
  const stockNumber = new URL(link.href, base).searchParams.get("stockNumber");
  if (!notes.includes(stockNumber)) fail(`stock prefill ${stockNumber}`, notes);
  const frequency = await page.locator("#field-frequency").inputValue();
  if (!frequency) fail(`stock frequency ${stockNumber}`, "empty");
}
pass("stock quote prefills");

await open("/part-number-generator");
await page.getByRole("button", { name: "Add to RFQ" }).first().click();
await page.waitForURL(/\/quote\//);
const generated = new URL(page.url()).searchParams.get("partNumber");
const selectedType = await page.locator("select").first().inputValue();
const normalize = (value) => value.toUpperCase().replace(/[^A-Z0-9]/g, "");
if (normalize(selectedType.split("—")[0]) !== normalize(String(generated))) {
  fail("generator add to rfq", `${generated} -> ${selectedType}`);
} else pass("generator add to RFQ");

await page.goto(`${base}/quote/smd-crystal?partNumber=SX-32&frequency=25.000%20MHz`, { waitUntil: "networkidle" });
await page.getByTestId("button-quote-submit").click();
if (!(await page.getByText("Expected annual usage is required.").count())) fail("eau validation", "missing");
await page.getByTestId("input-quote-order-quantity").fill("abc");
await page.getByTestId("input-quote-target-price").fill("nope");
await page.getByTestId("button-quote-submit").click();
if (!(await page.getByText("Order quantity must be a number greater than zero.").count())) fail("order qty validation", "missing");
if (!(await page.getByText("Target price must be a number greater than zero.").count())) fail("target price validation", "missing");
pass("quote field validation");

await page.getByTestId("input-quote-quantity").fill("50000");
await page.getByTestId("input-quote-order-quantity").fill("10000");
await page.getByTestId("input-quote-target-price").fill("0.25");
await page.getByTestId("select-quote-currency").selectOption("KRW");
await page.getByTestId("input-quote-name").fill("Visitor Test");
await page.getByTestId("input-quote-email").fill("visitor@example.com");
const posted = page.waitForRequest((request) => request.url().includes("/api/quote") && request.method() === "POST");
await page.getByTestId("button-quote-submit").click();
const request = await posted;
const body = request.postDataJSON();
const specText = JSON.stringify(body.specs || []);
if (body.quantity !== "50000") fail("posted eau", body.quantity);
if (!specText.includes("10000")) fail("posted order quantity", specText);
if (!specText.includes("0.25 KRW")) fail("posted target price", specText);
if (body.typeId !== "smd-crystal") fail("posted type", body.typeId);
await page.getByTestId("panel-quote-error").waitFor({ timeout: 10000 });
pass("quote submit reaches /api/quote and shows the service response");

await page.route("**/api/quote", (route) =>
  route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true }) }),
);
await page.getByTestId("button-quote-submit").click();
await page.getByTestId("panel-quote-success").waitFor({ timeout: 10000 });
pass("quote success message");

await page.goto(`${base}/products/sx-16`, { waitUntil: "networkidle" });
await page.reload({ waitUntil: "networkidle" });
const detail = await page.locator("h1").textContent();
if (!detail?.includes("SX-16")) fail("detail refresh", detail || "");
else pass("product detail direct URL and refresh");

const missing = await page.goto(`${base}/this-page-does-not-exist`, { waitUntil: "networkidle" });
if (missing?.status() !== 404) fail("unknown status", String(missing?.status()));
if (!(await page.getByRole("heading", { name: "Page not found" }).count())) fail("unknown page", "missing 404 heading");
else pass("unknown URL returns 404 page");

await context.close();
await browser.close();

const out = "/tmp/e2e-visitor-report.json";
fs.writeFileSync(out, JSON.stringify(report, null, 2));
console.log(`failures ${report.failures.length}`);
if (report.failures.length) process.exit(1);
