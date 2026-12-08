import {
  CircuitBoard,
  Cpu,
  HelpCircle,
  ThermometerSun,
  Timer,
  Watch,
  Waves,
  type LucideIcon,
} from "lucide-react";
import { productsForSection, type OfficialProduct } from "@/data/official-products";

export type QuoteFieldDef = {
  name: string;
  label: string;
  type: "text" | "select" | "textarea";
  options?: string[];
  placeholder?: string;
  defaultValue?: string;
  required?: boolean;
  hint?: string;
};

export type QuoteTypeDef = {
  id: string;
  name: string;
  tagline: string;
  examples: string;
  icon: LucideIcon;
  hidden?: boolean;
  fields: QuoteFieldDef[];
};

const tempRangeOptions = [
  "-10 ~ 70 C",
  "-20 ~ 70 C",
  "-20 ~ 85 C",
  "-30 ~ 85 C",
  "-40 ~ 85 C",
  "-40 ~ 105 C",
  "-40 ~ 125 C",
];

const loadCapacitanceOptions = [
  "8 pF",
  "10 pF",
  "12 pF",
  "16 pF",
  "18 pF",
  "20 pF",
  "30 pF",
  "Series",
  "Not sure",
];

const toleranceOptions = [
  "+/-10 ppm",
  "+/-15 ppm",
  "+/-20 ppm",
  "+/-30 ppm",
  "+/-50 ppm",
  "+/-100 ppm",
];

const supplyVoltageOptions = ["1.8 V", "2.5 V", "3.3 V", "5.0 V"];

const optionHead = (value: string) => value.split("—")[0].trim();

const optionKey = (value: string) =>
  optionHead(value)
    .split(/[\s(]/)[0]
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");

const fullKey = (value: string) => value.toUpperCase().replace(/[^A-Z0-9]/g, "");

const labeledModel = (model: string, packageType: string) =>
  packageType ? `${model} — ${packageType}` : model;

function mergeOptions(preferred: string[], extras: string[] = []) {
  const officialKeys = new Set(preferred.map((option) => optionKey(option)));
  const options = [...preferred];
  const seen = new Set(options);
  for (const extra of extras) {
    const headKey = optionKey(extra);
    if (officialKeys.has(headKey)) continue;
    const bareCode = !/\s/.test(optionHead(extra));
    if (
      bareCode &&
      [...officialKeys].some((key) => key.startsWith(headKey) && key.length > headKey.length)
    ) {
      continue;
    }
    if (seen.has(extra)) continue;
    seen.add(extra);
    options.push(extra);
  }
  if (!options.includes("Not sure")) options.push("Not sure");
  return options;
}

export function matchQuoteOption(options: string[] | undefined, requested: string) {
  if (!options?.length || !requested.trim()) return "";
  const wanted = fullKey(optionHead(requested));
  const exact = options.filter((option) => fullKey(optionHead(option)) === wanted);
  if (exact.length === 1) return exact[0];
  const tokens = options.filter((option) => optionKey(option) === optionKey(requested));
  if (tokens.length === 1) return tokens[0];
  return tokens.find((option) => /series/i.test(optionHead(option))) ?? "";
}

const labelProducts = (products: OfficialProduct[]) =>
  products.map((product) => labeledModel(product.model, product.packageType));

const officialCrystalModels = labelProducts(productsForSection("Crystal Units"));
const officialOscillatorModels = labelProducts(productsForSection("Crystal Oscillators"));
const officialVcxoModels = labelProducts(productsForSection("VCXO"));
const officialTcxoModels = labelProducts(productsForSection("TCXO & VCTCXO"));

export const quoteTypes: QuoteTypeDef[] = [
  {
    id: "ats",
    name: "ATS Types",
    tagline: "Through-hole leaded crystal units for industrial designs.",
    examples: "ATS-49/U, ATS-25/U, HC-49/U",
    icon: CircuitBoard,
    fields: [
      {
        name: "package",
        label: "Package",
        type: "select",
        options: mergeOptions(
          [
            "ATS-49/U — 13 mm Bulk Packing",
            "ATS-49/U — 16 mm Taping T&R",
            "ATS-49/U — 16 mm Insulator-Bulk",
            "ATS-49/U — 16 mm Insulator-Taping T&R",
            "ATS-25/U",
            "HC-49/U",
          ],
          officialCrystalModels.filter((model) => /^(ATS|HC-|UM-|CH-)/i.test(model)),
        ),
      },
      {
        name: "frequency",
        label: "Frequency (MHz)",
        type: "text",
        placeholder: "e.g. 16.000",
        required: true,
      },
      {
        name: "loadCapacitance",
        label: "Load capacitance",
        type: "select",
        options: loadCapacitanceOptions,
        defaultValue: "20 pF",
      },
      {
        name: "tolerance",
        label: "Frequency tolerance",
        type: "select",
        options: toleranceOptions,
        defaultValue: "+/-30 ppm",
      },
      {
        name: "tempRange",
        label: "Operating temperature",
        type: "select",
        options: tempRangeOptions,
        defaultValue: "-20 ~ 70 C",
      },
    ],
  },
  {
    id: "smd-crystal",
    name: "SMD Crystals",
    tagline: "Surface-mount MHz crystal units, 1.6 mm to 7.0 mm sizes.",
    examples: "SX-32, SX-22, SX-21, SX-8, SX-3L1, automotive SX-A series",
    icon: Cpu,
    fields: [
      {
        name: "package",
        label: "Package / size",
        type: "select",
        options: mergeOptions(
          officialCrystalModels.filter((model) => /^SX-/i.test(model)),
          ["SX-3L1 (ATS SMD)", "SX-A22 automotive (2.5 x 2.0 mm)"],
        ),
        defaultValue: officialCrystalModels.find((model) => model.startsWith("SX-32")) ?? "SX-32",
      },
      {
        name: "frequency",
        label: "Frequency (MHz)",
        type: "text",
        placeholder: "e.g. 25.000",
        required: true,
      },
      {
        name: "loadCapacitance",
        label: "Load capacitance",
        type: "select",
        options: loadCapacitanceOptions,
        defaultValue: "12 pF",
      },
      {
        name: "tolerance",
        label: "Frequency tolerance",
        type: "select",
        options: toleranceOptions,
        defaultValue: "+/-30 ppm",
      },
      {
        name: "stability",
        label: "Frequency stability",
        type: "select",
        options: toleranceOptions,
        defaultValue: "+/-30 ppm",
      },
      {
        name: "tempRange",
        label: "Operating temperature",
        type: "select",
        options: tempRangeOptions,
        defaultValue: "-40 ~ 85 C",
      },
    ],
  },
  {
    id: "smd-oscillator",
    name: "SMD Oscillators",
    tagline: "Clock oscillators (XO) with CMOS output.",
    examples: "SCO-02, SCO-06, SCO-10, SCO-21, SCO-22, SCO-32, SCO-53",
    icon: Timer,
    fields: [
      {
        name: "series",
        label: "Series",
        type: "select",
        options: mergeOptions(officialOscillatorModels),
        defaultValue: officialOscillatorModels.find((model) => model.startsWith("SCO-32 Series")) ?? officialOscillatorModels[0],
      },
      {
        name: "frequency",
        label: "Frequency (MHz)",
        type: "text",
        placeholder: "e.g. 24.576",
        required: true,
      },
      {
        name: "supplyVoltage",
        label: "Supply voltage",
        type: "select",
        options: supplyVoltageOptions,
        defaultValue: "3.3 V",
      },
      {
        name: "stability",
        label: "Frequency stability",
        type: "select",
        options: ["+/-25 ppm", "+/-50 ppm", "+/-100 ppm"],
        defaultValue: "+/-50 ppm",
      },
      {
        name: "tempRange",
        label: "Operating temperature",
        type: "select",
        options: ["0 ~ 70 C", "-20 ~ 70 C", "-40 ~ 85 C", "-40 ~ 105 C", "-40 ~ 125 C"],
        defaultValue: "-40 ~ 85 C",
      },
    ],
  },
  {
    id: "vcxo",
    name: "VCXO",
    tagline: "Voltage-controlled oscillators with pulling range options.",
    examples: "SVH series",
    icon: Waves,
    fields: [
      {
        name: "series",
        label: "Series / package",
        type: "select",
        options: mergeOptions(officialVcxoModels),
        defaultValue: officialVcxoModels[0],
      },
      {
        name: "frequency",
        label: "Frequency (MHz)",
        type: "text",
        placeholder: "e.g. 27.000",
        required: true,
      },
      {
        name: "supplyVoltage",
        label: "Supply voltage",
        type: "select",
        options: supplyVoltageOptions,
        defaultValue: "3.3 V",
      },
      {
        name: "pullingRange",
        label: "Pulling range",
        type: "select",
        options: [
          "+/-5 ppm min",
          "+/-10 ppm min",
          "+/-25 ppm min",
          "+/-50 ppm min",
          "+/-100 ppm min",
          "Not sure",
        ],
        defaultValue: "+/-50 ppm min",
      },
      {
        name: "output",
        label: "Output",
        type: "select",
        options: ["HCMOS", "Clipped sinewave"],
        defaultValue: "HCMOS",
      },
      {
        name: "tempRange",
        label: "Operating temperature",
        type: "select",
        options: ["-20 ~ 70 C", "-30 ~ 85 C", "-40 ~ 85 C"],
        defaultValue: "-20 ~ 70 C",
      },
    ],
  },
  {
    id: "tcxo",
    name: "TCXO",
    tagline: "Temperature-compensated oscillators for tight stability.",
    examples: "TCXO and VCTCXO formats",
    icon: ThermometerSun,
    fields: [
      {
        name: "series",
        label: "Series / package",
        type: "select",
        options: mergeOptions(officialTcxoModels),
        defaultValue: officialTcxoModels[0],
      },
      {
        name: "frequency",
        label: "Frequency (MHz)",
        type: "text",
        placeholder: "e.g. 19.200",
        required: true,
      },
      {
        name: "stability",
        label: "Frequency stability",
        type: "select",
        options: ["+/-0.5 ppm", "+/-1.0 ppm", "+/-2.0 ppm", "+/-2.5 ppm", "+/-5.0 ppm"],
        defaultValue: "+/-2.5 ppm",
      },
      {
        name: "vcFunction",
        label: "Voltage control",
        type: "select",
        options: ["TCXO (no voltage control)", "VCTCXO (with voltage control)"],
        defaultValue: "TCXO (no voltage control)",
      },
      {
        name: "supplyVoltage",
        label: "Supply voltage",
        type: "select",
        options: supplyVoltageOptions,
        defaultValue: "3.3 V",
      },
      {
        name: "output",
        label: "Output",
        type: "select",
        options: ["Clipped sinewave", "HCMOS"],
        defaultValue: "Clipped sinewave",
      },
      {
        name: "tempRange",
        label: "Operating temperature",
        type: "select",
        options: ["-20 ~ 70 C", "-30 ~ 85 C", "-40 ~ 85 C"],
        defaultValue: "-30 ~ 85 C",
      },
    ],
  },
  {
    id: "tuning-fork",
    name: "Tuning Fork",
    tagline: "32.768 kHz clock crystals for RTC and timekeeping.",
    examples: "CS-1610, CS-2012, CS-3215, CS-306",
    icon: Watch,
    fields: [
      {
        name: "package",
        label: "Package",
        type: "select",
        options: mergeOptions(
          officialCrystalModels.filter((model) => /^CS-/i.test(model)),
          [
            "CS-1610 (1.6 x 1.0 mm SMD)",
            "CS-2012 (2.0 x 1.2 mm SMD)",
            "CS-405 (cylinder SMD)",
            "CS-406 (cylinder SMD)",
          ],
        ),
        defaultValue: officialCrystalModels.find((model) => model.startsWith("CS-3215")) ?? "CS-3215",
      },
      {
        name: "frequency",
        label: "Frequency",
        type: "text",
        defaultValue: "32.768 kHz",
        required: true,
      },
      {
        name: "loadCapacitance",
        label: "Load capacitance",
        type: "select",
        options: ["6.0 pF", "7.0 pF", "9.0 pF", "12.5 pF", "Not sure"],
        defaultValue: "12.5 pF",
      },
      {
        name: "tolerance",
        label: "Frequency tolerance",
        type: "select",
        options: ["+/-10 ppm", "+/-20 ppm", "+/-30 ppm"],
        defaultValue: "+/-20 ppm",
      },
      {
        name: "tempRange",
        label: "Operating temperature",
        type: "select",
        options: ["-10 ~ 60 C", "-20 ~ 70 C", "-40 ~ 85 C"],
        defaultValue: "-40 ~ 85 C",
      },
    ],
  },
  {
    id: "other",
    name: "Not Sure / Other",
    tagline: "Send what you know and Sunny will identify the right product.",
    examples: "Part number, datasheet, or a plain description",
    icon: HelpCircle,
    hidden: true,
    fields: [
      {
        name: "description",
        label: "What do you know?",
        type: "textarea",
        placeholder:
          "Example: Need a 32 MHz small crystal for industrial temperature, not sure which package. Current part number is ...",
        required: true,
      },
    ],
  },
];

export function getQuoteType(id: string): QuoteTypeDef | undefined {
  return quoteTypes.find((type) => type.id === id);
}
