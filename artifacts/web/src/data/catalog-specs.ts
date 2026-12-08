import specFile from "@/data/catalog-product-specs.json";

export type CatalogSpecRecord = {
  id: string;
  model: string;
  datasheetUrl: string;
  datasheetKind: "datasheet" | "catalog-page" | "catalog";
  catalogPage: number | null;
  specs: Record<string, string>;
  dimensions: string | null;
  frequencySummary: string | null;
};

const records = specFile.products as CatalogSpecRecord[];

const byId = new Map(records.map((record) => [record.id, record]));

export function specForProduct(id: string) {
  return byId.get(id);
}

export function datasheetLabel(record: CatalogSpecRecord | undefined) {
  if (!record || record.datasheetKind === "catalog") return "E-Catalog PDF";
  return "Datasheet PDF";
}
