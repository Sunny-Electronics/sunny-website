#!/usr/bin/env python3
"""Pull public specification rows from the Sunny 2026 e-catalog.

Reads the hosted catalog PDF text (pdftotext) and writes only fields that
appear on a page whose title names that model. Models without a specification
page are recorded with datasheetKind "catalog" and no electrical specs.
"""

from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CATALOG_PDF = ROOT / "artifacts/web/public/documents/sunny-e-catalog-2026.pdf"
PRODUCTS_JSON = ROOT / "api/ai/sunny-official-products.json"
OBSIDIAN_JSON = ROOT / "api/ai/sunny-obsidian-public.json"
SPECS_JSON = ROOT / "artifacts/web/src/data/catalog-product-specs.json"

# PDF page numbers (1-based) whose title is that model's specification page.
# Shared pages are used only when the title names every model that points here.
PAGE_BY_ID = {
    "sx-a21": 14,
    "sx-a32": 16,
    "sx-a8": 17,
    "sx-16": 26,
    "sx-21": 27,
    "sx-22": 28,
    "sx-32": 29,
    "sx-8": 30,
    "sx-7": 31,
    "sx-1": 32,
    "sx-3": 33,
    "ats-series": 34,
    "hc-49u": 35,
    "cs-3215": 41,
    "cs-519": 42,
    "cs-146": 43,
    "cs-306": 44,
    "sco-a22": 23,
    "sco-a32": 24,
    "sco-a53": 25,
    "sco-21": 47,
    "sco-22-series": 48,
    "sco-32-series": 50,
    "sco-53-series": 51,
    "sco-10-series": 52,
    "sco-21-32-768khz": 53,
    "sco-22-32-768khz": 54,
    "sco-32-32-768-khz": 54,
    "sco-53-32-768-khz": 55,
    "sco-10-32-768-khz": 55,
    "sco-22-32-768khz-low-current": 54,
    "sco-32-32-768khz-low-current": 54,
    "sco-53-32-768khz-low-current": 55,
    "sco-10-32-768khz-low-current": 55,
    "sco-22-20khz": 56,
    "sco-32-20khz": 56,
    "sco-53-20khz": 57,
    "sco-10-20khz": 57,
    "sco-02": 58,
    "sco-06": 59,
    "spo-32": 61,
    "spo-g32": 62,
    "spo-53": 63,
    "spo-g53": 64,
    "spo-10": 65,
    "spo-g10": 66,
    "slo-32": 70,
    "slo-g32": 71,
    "slo-53": 72,
    "slo-g53": 73,
    "slo-10": 74,
    "slo-g10": 75,
    "sho-53": 78,
    "sho-10": 79,
    "svk": 80,
    "svj": 81,
    "svi": 82,
    "svh-f": 83,
    "svf": 84,
    "sve": 85,
    "sva-full": 86,
    "sva-half": 87,
    "spv-g32": 88,
    "spv-g53": 89,
    "spv-g10": 90,
    "spv-m10": 91,
    "slv-g32": 94,
    "slv-g53": 95,
    "slv-g10": 96,
    "stj": 100,
    "sti": 102,
    "sth": 103,
    "stg": 104,
    "stf": 105,
    "ste": 106,
    "stb": 107,
    "sta": 108,
    "stc": 109,
    "std": 110,
}

# Repo PDFs that are the model's own specification sheet.
DIRECT_PDF = {
    "sx-1": "/documents/sx-1-spec-sheet.pdf",
    "sx-32": "/documents/sx-32-spec-sheet.pdf",
    "ats-series": "/documents/ats-series-spec-sheet.pdf",
}

TITLE_TOKEN = {
    "ats-series": "ATS-49/U",
    "hc-49u": "HC-49/U",
    "sco-22-series": "SCO-22",
    "sco-32-series": "SCO-32",
    "sco-53-series": "SCO-53",
    "sco-10-series": "SCO-10",
    "sco-21-32-768khz": "SCO-21",
    "sco-22-32-768khz": "SCO-22",
    "sco-32-32-768-khz": "SCO-32",
    "sco-53-32-768-khz": "SCO-53",
    "sco-10-32-768-khz": "SCO-10",
    "sco-22-32-768khz-low-current": "SCO-22",
    "sco-32-32-768khz-low-current": "SCO-32",
    "sco-53-32-768khz-low-current": "SCO-53",
    "sco-10-32-768khz-low-current": "SCO-10",
    "sco-22-20khz": "SCO-22",
    "sco-32-20khz": "SCO-32",
    "sco-53-20khz": "SCO-53",
    "sco-10-20khz": "SCO-10",
    "svh-f": "SVH",
    "sva-full": "SVA(FULL)",
    "sva-half": "SVA(HALF)",
}


def canonical(label: str) -> str | None:
    lowered = re.sub(r"\s+", " ", label).strip().lower()
    if not lowered or lowered in {"item", "specifications", "conditions / remarks", "conditions/remarks", "remarks"}:
        return None
    # Match the row name, not words that appear later in a longer label.
    if lowered.startswith("frequency range") or lowered.startswith("output frequency"):
        return "Frequency range"
    if lowered in {"frequency", "nominal frequency"} or lowered.startswith("nominal frequency"):
        return "Frequency"
    if lowered.startswith("frequency tolerance"):
        return "Frequency tolerance"
    if lowered.startswith("frequency stability"):
        return "Frequency stability"
    if lowered.startswith("operating temperature"):
        return "Operating temperature"
    if lowered.startswith("storage temperature"):
        return "Storage temperature"
    if lowered.startswith("load capacitance"):
        return "Load capacitance"
    if lowered.startswith("drive level"):
        return "Drive level"
    if lowered.startswith("supply voltage"):
        return "Supply voltage"
    if lowered.startswith("output logic"):
        return "Output"
    if lowered.startswith("aging") or lowered.startswith("frequency aging"):
        return "Aging"
    return None


def acceptable(key: str, text: str) -> bool:
    if not text:
        return False
    if key in {"Frequency range", "Frequency"}:
        return bool(re.search(r"\d", text) and re.search(r"kHz|MHz", text, re.I))
    if key in {"Operating temperature", "Storage temperature"}:
        return "ppm" not in text and bool(re.search(r"℃|°", text))
    if key in {"Frequency stability", "Frequency tolerance"}:
        return "ppm" in text and "VDD" not in text and "waveform" not in text.lower()
    if key == "Supply voltage":
        return bool(re.search(r"\d", text) and re.search(r"\d\s*V", text) and "ppm" not in text)
    if key == "Load capacitance":
        return "pF" in text or "series" in text.lower()
    if key == "Output":
        return "MHz" not in text and bool(
            re.search(r"CMOS|LVPECL|LVDS|HCSL|Clipped|Sinewave", text, re.I)
        )
    if key == "Drive level":
        return bool(re.search(r"㎼|μW|uW|mW", text))
    if key == "Aging":
        return "ppm" in text
    return False


def add_value(specs: dict[str, str], key: str, extra: str) -> None:
    extra = re.sub(r"\s+", " ", extra).strip(" ;,")
    if not acceptable(key, extra):
        return
    specs[key] = f"{specs[key]}; {extra}" if key in specs else extra


def parse_specs(page_text: str) -> dict[str, str]:
    match = re.search(r"ELECTRICAL SPECIFICATIONS(.*)", page_text, re.S)
    if not match:
        return {}
    body = match.group(1)
    body = re.split(r"\n\s*■\s+", body, maxsplit=1)[0]
    specs: dict[str, str] = {}
    current: str | None = None
    pending: list[str] = []
    for raw in body.splitlines():
        line = raw.strip()
        if not line or line.startswith("http://") or "SUNNY ELECTRONICS" in line:
            continue
        if re.fullmatch(r"\d{1,3}", line):
            continue
        if re.search(r"conventional type|low current type", line, re.I):
            pending.clear()
            continue
        parts = re.split(r"\s{2,}", line, maxsplit=1)
        label = parts[0].strip()
        value = parts[1].strip() if len(parts) > 1 else ""
        if value:
            value = re.split(r"\s{3,}", value, maxsplit=1)[0].strip()
        lowered = label.lower()
        key = canonical(label)
        if lowered.startswith("vs. temperature"):
            key = "Frequency stability"
        if key:
            current = key
            if not acceptable(key, value):
                for item in pending:
                    add_value(specs, key, item)
                pending.clear()
                if acceptable(key, value):
                    add_value(specs, key, value)
            else:
                pending.clear()
                add_value(specs, key, value)
            continue
        orphan = value if label.startswith("(") else (label if not value else "")
        if orphan:
            if current and acceptable(current, orphan):
                add_value(specs, current, orphan)
                pending.clear()
            else:
                pending.append(orphan)
        else:
            pending.clear()
    conventional = re.search(r"([^\n]*?)\s+Conventional type", body, re.I)
    low_current = re.search(r"([^\n]*?)\s+Low Current type", body, re.I)
    if conventional:
        cleaned = clean_current(conventional.group(1))
        if cleaned:
            specs["Input current (conventional type)"] = cleaned
    if low_current:
        cleaned = clean_current(low_current.group(1))
        if cleaned:
            specs["Input current (low current type)"] = cleaned
    return {key: value for key, value in specs.items() if value}


def clean_current(value: str) -> str:
    value = re.sub(r"\s+", " ", value).strip(" -*")
    value = re.sub(r"^(Input Current\s*\*|Input Current)\s*", "", value, flags=re.I)
    return value.strip()


def norm_model(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", "", value.lower())


def datasheet_for(product_id: str, page: int | None) -> tuple[str, str]:
    if product_id in DIRECT_PDF:
        return DIRECT_PDF[product_id], "datasheet"
    if page:
        return f"/documents/sunny-e-catalog-2026.pdf#page={page}", "catalog-page"
    return "/documents/sunny-e-catalog-2026.pdf", "catalog"


def main() -> int:
    if not CATALOG_PDF.exists():
        print(f"Missing catalog PDF: {CATALOG_PDF}", file=sys.stderr)
        return 1
    text = subprocess.check_output(
        ["pdftotext", "-layout", str(CATALOG_PDF), "-"],
        text=True,
        errors="replace",
    )
    pages = text.split("\f")
    products = json.loads(PRODUCTS_JSON.read_text())
    obsidian = json.loads(OBSIDIAN_JSON.read_text())
    obsidian_by_model = {norm_model(item["model"]): item for item in obsidian["models"]}

    spec_records = []
    for product in products["products"]:
        product_id = product["id"]
        page = PAGE_BY_ID.get(product_id)
        url, kind = datasheet_for(product_id, page)
        product["datasheetUrl"] = url
        record = {
            "id": product_id,
            "model": product["model"],
            "datasheetUrl": url,
            "datasheetKind": kind,
            "catalogPage": page,
            "specs": {},
            "dimensions": None,
            "frequencySummary": None,
        }
        if page:
            page_text = pages[page - 1]
            token = TITLE_TOKEN.get(product_id, product["model"].split()[0])
            head = "\n".join(page_text.splitlines()[:14])
            if token not in head:
                print(f"WARNING {product_id} token {token!r} not in page {page} head")
                record["specs"] = {}
                record["catalogPage"] = None
                record["datasheetUrl"] = "/documents/sunny-e-catalog-2026.pdf"
                record["datasheetKind"] = "catalog"
                product["datasheetUrl"] = record["datasheetUrl"]
            else:
                parsed = parse_specs(page_text)
                if "low-current" in product_id:
                    parsed.pop("Input current (conventional type)", None)
                elif "32-768" in product_id or "32.768" in product["model"]:
                    parsed.pop("Input current (low current type)", None)
                else:
                    parsed.pop("Input current (conventional type)", None)
                    parsed.pop("Input current (low current type)", None)
                record["specs"] = parsed
        public = obsidian_by_model.get(norm_model(product["model"]))
        if public:
            record["dimensions"] = public.get("dimensions") or None
            if not any(key.startswith("Frequency") for key in record["specs"]):
                record["frequencySummary"] = public.get("frequencySummary") or None
        spec_records.append(record)

    PRODUCTS_JSON.write_text(json.dumps(products, indent=2) + "\n")
    SPECS_JSON.write_text(
        json.dumps(
            {
                "source": "Sunny Electronics E-Catalog 2026 and the approved public catalog",
                "catalogPdf": "/documents/sunny-e-catalog-2026.pdf",
                "products": spec_records,
            },
            indent=2,
        )
        + "\n"
    )
    with_specs = sum(1 for item in spec_records if item["specs"])
    print(f"Wrote {len(spec_records)} records, {with_specs} with electrical specs")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
