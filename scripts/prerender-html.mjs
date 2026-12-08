import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "artifacts/web/dist/public");
const siteSeo = JSON.parse(
  fs.readFileSync(path.join(root, "artifacts/web/src/data/site-seo.json"), "utf8"),
);
const products = JSON.parse(
  fs.readFileSync(path.join(root, "api/ai/sunny-official-products.json"), "utf8"),
);
const specs = JSON.parse(
  fs.readFileSync(path.join(root, "artifacts/web/src/data/catalog-product-specs.json"), "utf8"),
);
const specById = new Map(specs.products.map((product) => [product.id, product]));

const siteUrl = siteSeo.siteUrl;

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function applyMeta(html, { title, description, route, jsonLd }) {
  const url = `${siteUrl}${route === "/" ? "/" : route}`;
  let next = html
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(title)}</title>`)
    .replace(
      /<meta name="description" content="[^"]*"\s*\/?>/,
      `<meta name="description" content="${escapeHtml(description)}" />`,
    )
    .replace(
      /<link rel="canonical" href="[^"]*"\s*\/?>/,
      `<link rel="canonical" href="${url}" />`,
    )
    .replace(
      /<meta property="og:title" content="[^"]*"\s*\/?>/,
      `<meta property="og:title" content="${escapeHtml(title)}" />`,
    )
    .replace(
      /<meta property="og:description" content="[^"]*"\s*\/?>/,
      `<meta property="og:description" content="${escapeHtml(description)}" />`,
    )
    .replace(
      /<meta property="og:url" content="[^"]*"\s*\/?>/,
      `<meta property="og:url" content="${url}" />`,
    )
    .replace(
      /<meta name="twitter:title" content="[^"]*"\s*\/?>/,
      `<meta name="twitter:title" content="${escapeHtml(title)}" />`,
    )
    .replace(
      /<meta name="twitter:description" content="[^"]*"\s*\/?>/,
      `<meta name="twitter:description" content="${escapeHtml(description)}" />`,
    )
    .replace(
      /<meta property="og:type" content="[^"]*"\s*\/?>/,
      `<meta property="og:type" content="${route.startsWith("/products/") ? "product" : "website"}" />`,
    );
  const jsonLdPattern = /<script type="application\/ld\+json" id="sunny-jsonld">[\s\S]*?<\/script>/;
  if (jsonLd) {
    next = next.replace(
      jsonLdPattern,
      `<script type="application/ld+json" id="sunny-jsonld">${JSON.stringify(jsonLd)}</script>`,
    );
  } else if (route !== "/") {
    next = next.replace(jsonLdPattern, "");
    next = next.replace(/<link id="hero-preload"[^>]*>\s*/g, "");
  }
  return next;
}

function writeRoute(html, route, meta) {
  const contents = applyMeta(html, { ...meta, route });
  if (route === "/") {
    fs.writeFileSync(path.join(dist, "index.html"), contents);
    return;
  }
  const relative = route.replace(/^\//, "");
  fs.mkdirSync(path.join(dist, relative), { recursive: true });
  fs.writeFileSync(path.join(dist, relative, "index.html"), contents);
  fs.writeFileSync(path.join(dist, `${relative}.html`), contents);
}

const template = fs.readFileSync(path.join(dist, "index.html"), "utf8");
const urls = ["/"];

for (const [route, meta] of Object.entries(siteSeo.pages)) {
  if (route === "/404") continue;
  writeRoute(template, route, meta);
  if (route !== "/") urls.push(route);
}

for (const [id, meta] of Object.entries(siteSeo.quoteTypes)) {
  const route = `/quote/${id}`;
  writeRoute(template, route, meta);
  urls.push(route);
}

for (const product of products.products) {
  const record = specById.get(product.id);
  const route = `/products/${product.id}`;
  const description = `${product.model} is a Sunny ${product.deviceType}${
    product.packageType ? `, package ${product.packageType}` : ""
  }. Published specifications and the datasheet are on this page.`;
  const specRows = [
    ["Device", product.deviceType],
    ["Section", product.section],
    ["Package / output", product.packageType],
    ...(record?.dimensions ? [["Dimensions", record.dimensions]] : []),
    ...(record?.frequencySummary ? [["Frequency", record.frequencySummary]] : []),
    ...Object.entries(record?.specs || {}),
  ];
  writeRoute(template, route, {
    title: `${product.model} ${product.deviceType} | Sunny Electronics Corp.`,
    description,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "Product",
      name: product.model,
      sku: product.model,
      brand: { "@type": "Brand", name: "Sunny Electronics Corp." },
      category: product.section,
      description,
      image: `${siteUrl}${product.imagePath}`,
      additionalProperty: specRows.map(([name, value]) => ({
        "@type": "PropertyValue",
        name,
        value,
      })),
    },
  });
  urls.push(route);
}

const notFound = siteSeo.pages["/404"];
fs.writeFileSync(
  path.join(dist, "404.html"),
  applyMeta(template, { ...notFound, route: "/404", jsonLd: null }),
);

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((route) => `  <url><loc>${siteUrl}${route === "/" ? "/" : route}</loc></url>`).join("\n")}
</urlset>
`;
fs.writeFileSync(path.join(dist, "sitemap.xml"), sitemap);
fs.writeFileSync(path.join(root, "artifacts/web/public/sitemap.xml"), sitemap);
console.log(`Prerendered ${urls.length} routes and wrote sitemap.xml`);
