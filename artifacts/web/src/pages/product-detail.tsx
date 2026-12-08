import { Link } from "wouter";
import { ArrowLeft, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import MobileNav from "@/components/MobileNav";
import Seo from "@/components/Seo";
import { datasheetLabel, specForProduct } from "@/data/catalog-specs";
import {
  productById,
  quoteHrefForProduct,
} from "@/data/official-products";
import sunnyLogo from "@assets/image_1775118121182.png";
import siteSeo from "@/data/site-seo.json";

function cleanFeature(feature: string) {
  return feature.replace(/^["▶\s]+|["\s]+$/g, "").trim();
}

export default function ProductDetail({ productId }: { productId: string }) {
  const product = productById(productId || "");
  const record = product ? specForProduct(product.id) : undefined;

  if (!product || !record) {
    return (
      <div className="min-h-screen bg-slate-50 px-5 py-16 text-slate-950">
        <Seo
          title="Product Not Found | Sunny Electronics Corp."
          description="This Sunny product page does not exist."
          path={`/products/${productId || ""}`}
        />
        <div className="mx-auto max-w-xl text-center">
          <h1 className="font-display text-3xl font-bold">Product not found</h1>
          <p className="mt-3 text-slate-700">
            That model is not in the public Sunny catalog.
          </p>
          <Link href="/products" className="mt-6 inline-flex font-semibold text-primary">
            Back to products
          </Link>
        </div>
      </div>
    );
  }

  const features = product.features.map(cleanFeature).filter(Boolean);
  const specRows = [
    ["Device", product.deviceType],
    ["Section", product.section],
    ["Package / output", product.packageType],
    ...(record.dimensions ? [["Dimensions", record.dimensions] as const] : []),
    ...(record.frequencySummary ? [["Frequency", record.frequencySummary] as const] : []),
    ...Object.entries(record.specs),
  ];
  const description = `${product.model} is a Sunny ${product.deviceType}${
    product.packageType ? `, package ${product.packageType}` : ""
  }. Published specifications and the datasheet are on this page.`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.model,
    sku: product.model,
    brand: { "@type": "Brand", name: "Sunny Electronics Corp." },
    category: product.section,
    description,
    image: `${siteSeo.siteUrl}${product.imagePath}`,
    additionalProperty: specRows.map(([name, value]) => ({
      "@type": "PropertyValue",
      name,
      value,
    })),
  };

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-950">
      <Seo
        title={`${product.model} ${product.deviceType} | Sunny Electronics Corp.`}
        description={description}
        path={`/products/${product.id}`}
        jsonLd={jsonLd}
      />
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-4">
          <Link href="/" className="flex items-center gap-3">
            <img src={sunnyLogo} alt="Sunny Electronics Corp." width={48} height={36} className="h-11 w-auto" />
            <span className="font-display text-lg font-bold">Sunny Electronics Corp.</span>
          </Link>
          <div className="flex items-center gap-3">
            <Link href="/quote" className="hidden sm:inline-flex">
              <Button className="h-11">Request Quote</Button>
            </Link>
            <MobileNav />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-5 py-8">
        <nav className="mb-6 flex flex-wrap items-center gap-3 text-sm font-semibold">
          <Link href="/products" className="text-slate-700 hover:text-primary">
            <ArrowLeft className="mr-1 inline h-4 w-4" />
            All products
          </Link>
          <span className="text-slate-400" aria-hidden="true">/</span>
          <span className="text-slate-800">{product.model}</span>
        </nav>
        <div className="grid gap-8 lg:grid-cols-[280px_1fr]">
          <div className="flex h-64 items-center justify-center border border-slate-200 bg-white p-6">
            <img
              src={product.imagePath}
              alt={`${product.model} ${product.deviceType}`}
              width={320}
              height={240}
              className="h-full w-full object-contain mix-blend-multiply"
            />
          </div>
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-primary">{product.section}</p>
            <h1 className="mt-1 font-mono text-4xl font-bold">{product.model}</h1>
            <p className="mt-3 max-w-2xl text-base leading-7 text-slate-700">{description}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild>
                <Link href={quoteHrefForProduct(product)}>Request Quote</Link>
              </Button>
              <Button variant="outline" className="bg-white" asChild>
                <a href={record.datasheetUrl} target="_blank" rel="noopener noreferrer">
                  <FileText className="mr-2 h-4 w-4" aria-hidden="true" />
                  {datasheetLabel(record)}
                </a>
              </Button>
            </div>
          </div>
        </div>

        <section className="mt-10 border border-slate-200 bg-white">
          <h2 className="border-b border-slate-200 px-5 py-4 font-display text-2xl font-bold">Published specifications</h2>
          {record.specs && Object.keys(record.specs).length > 0 ? (
            <p className="px-5 pt-4 text-sm text-slate-700">
              {record.datasheetKind === "datasheet"
                ? `Electrical values below are from the ${product.model} specification sheet and the Sunny 2026 e-catalog${
                    record.catalogPage ? `, page ${record.catalogPage}` : ""
                  }.`
                : `Electrical values below are from the Sunny 2026 e-catalog, page ${record.catalogPage}.`}
            </p>
          ) : (
            <p className="px-5 pt-4 text-sm text-slate-700">
              The 2026 e-catalog does not include a specification page for this model. The features below are the published catalog text for this part. Request the datasheet with the quote form if you need the full specification.
            </p>
          )}
          <dl className="divide-y divide-slate-100 px-5 py-2">
            {specRows.map(([label, value]) => (
              <div key={label} className="grid gap-1 py-3 sm:grid-cols-[220px_1fr] sm:gap-6">
                <dt className="text-sm font-semibold text-slate-700">{label}</dt>
                <dd className="text-sm text-slate-950">{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        {features.length > 0 ? (
          <section className="mt-6 border border-slate-200 bg-white p-5">
            <h2 className="font-display text-2xl font-bold">Catalog features</h2>
            <ul className="mt-4 grid gap-2 text-sm text-slate-800 sm:grid-cols-2">
              {features.map((feature) => (
                <li key={feature} className="border border-slate-100 bg-slate-50 px-3 py-2">
                  {feature}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </main>
    </div>
  );
}
