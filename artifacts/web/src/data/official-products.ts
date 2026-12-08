import catalog from "@/data/sunny-official-products.json";

export const OFFICIAL_PRODUCT_SECTIONS = [
  "Crystal Units",
  "Crystal Oscillators",
  "VCXO",
  "TCXO & VCTCXO",
] as const;

export type OfficialProductSection =
  (typeof OFFICIAL_PRODUCT_SECTIONS)[number];

export type OfficialProduct = {
  id: string;
  model: string;
  section: OfficialProductSection;
  deviceType: string;
  packageType: string;
  datasheetName: string;
  datasheetUrl: string;
  imagePath: string;
  features: string[];
  sourceDetailUrl: string;
};

export const officialProducts = catalog.products as OfficialProduct[];

export function productsForSection(section: OfficialProductSection) {
  return officialProducts.filter((product) => product.section === section);
}

export function quoteTypeForProduct(product: OfficialProduct) {
  if (product.section === "Crystal Units") {
    if (/^CS-/i.test(product.model)) return "tuning-fork";
    if (/^(ATS|HC-|UM-|CH-)/i.test(product.model)) return "ats";
    return "smd-crystal";
  }
  if (product.section === "Crystal Oscillators") return "smd-oscillator";
  if (product.section === "VCXO") return "vcxo";
  if (product.section === "TCXO & VCTCXO") return "tcxo";
  return "other";
}

export function quoteHrefForProduct(
  product: OfficialProduct,
  extras?: Record<string, string | undefined>,
) {
  const params = new URLSearchParams({ partNumber: product.model });
  for (const [key, value] of Object.entries(extras ?? {})) {
    if (value) params.set(key, value);
  }
  return `/quote/${quoteTypeForProduct(product)}?${params.toString()}`;
}

export function productById(id: string) {
  return officialProducts.find((product) => product.id === id);
}
