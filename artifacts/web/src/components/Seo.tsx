import { useEffect } from "react";
import siteSeo from "@/data/site-seo.json";

type JsonLd = Record<string, unknown>;

const SITE_URL = siteSeo.siteUrl;

function upsertMeta(attribute: "name" | "property", key: string, content: string) {
  let element = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);
  if (!element) {
    element = document.createElement("meta");
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }
  element.setAttribute("content", content);
}

function upsertLink(rel: string, href: string) {
  let element = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!element) {
    element = document.createElement("link");
    element.rel = rel;
    document.head.appendChild(element);
  }
  element.href = href;
}

export default function Seo({
  title,
  description,
  path,
  jsonLd,
}: {
  title: string;
  description: string;
  path: string;
  jsonLd?: JsonLd | JsonLd[];
}) {
  useEffect(() => {
    const url = `${SITE_URL}${path === "/" ? "/" : path}`;
    document.title = title;
    upsertMeta("name", "description", description);
    upsertLink("canonical", url);
    upsertMeta("property", "og:type", path.startsWith("/products/") ? "product" : "website");
    upsertMeta("property", "og:site_name", siteSeo.siteName);
    upsertMeta("property", "og:title", title);
    upsertMeta("property", "og:description", description);
    upsertMeta("property", "og:url", url);
    upsertMeta("property", "og:image", siteSeo.ogImage);
    upsertMeta("name", "twitter:card", "summary_large_image");
    upsertMeta("name", "twitter:title", title);
    upsertMeta("name", "twitter:description", description);
    upsertMeta("name", "twitter:image", siteSeo.ogImage);

    const existing = document.getElementById("sunny-jsonld");
    const payload = jsonLd ? (Array.isArray(jsonLd) ? jsonLd : [jsonLd]) : [];
    if (!payload.length) {
      existing?.remove();
      return;
    }
    const script = existing ?? document.createElement("script");
    script.id = "sunny-jsonld";
    script.setAttribute("type", "application/ld+json");
    script.textContent = JSON.stringify(payload.length === 1 ? payload[0] : payload);
    if (!existing) document.head.appendChild(script);
  }, [description, jsonLd, path, title]);

  return null;
}

export function organizationJsonLd(): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Sunny Electronics Corp.",
    url: SITE_URL,
    logo: `${SITE_URL}/apple-touch-icon.png`,
    foundingDate: "1966",
    identifier: "KRX:004770",
  };
}
