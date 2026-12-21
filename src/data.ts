import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as z from "zod/v4";

/**
 * Bundled Bangladesh administrative data.
 *
 * Every JSON file is validated with Zod at startup and the process fails
 * fast with the offending filename if the data is corrupt, renamed or
 * truncated. Nothing is fetched at runtime: answers come only from the
 * files in `data/`, loaded and indexed exactly once.
 */

export const placeTypeSchema = z
  .enum(["division", "district", "upazila", "city_corporation"])
  .describe("Administrative level of the place.");
export type PlaceType = z.infer<typeof placeTypeSchema>;

export const placeSchema = z.object({
  id: z.string().min(1).describe("BBS administrative code, e.g. BD55 for Gaibandha district."),
  pcode: z.string().min(1).describe("HDX P-code, e.g. BGD.055 for Gaibandha district."),
  type: placeTypeSchema,
  admin_level: z
    .number()
    .int()
    .min(1)
    .max(3)
    .describe("Administrative depth: 1 division, 2 district, 3 upazila or city corporation."),
  name_en: z.string().min(1).describe("English name, e.g. Gobindaganj."),
  name_bn: z.string().min(1).describe("Bangla name, e.g. গোবিন্দগঞ্জ."),
  slug: z.string().min(1).describe("Lowercase URL slug of the English name, e.g. gobindaganj."),
  path: z
    .string()
    .min(1)
    .describe("Full slug path from division down, e.g. rangpur/gaibandha/gobindaganj."),
  parent_id: z.string().nullable().describe("BBS code of the parent place, or null for divisions."),
  district_id: z
    .string()
    .optional()
    .describe("BBS code of the containing district. Present for upazilas and city corporations."),
  division_id: z
    .string()
    .optional()
    .describe("BBS code of the containing division. Present below division level."),
  latitude: z.number().min(-90).max(90).describe("Reference-point latitude in decimal degrees."),
  longitude: z
    .number()
    .min(-180)
    .max(180)
    .describe("Reference-point longitude in decimal degrees."),
  area_sqkm: z.number().nonnegative().describe("Area in square kilometres."),
});
export type Place = z.infer<typeof placeSchema>;

export const gaibandhaUpazilaSchema = z.object({
  name_en: z.string().min(1).describe("English name of the upazila."),
  name_bn: z.string().min(1).describe("Bangla name of the upazila."),
  slug: z.string().min(1).describe("Lowercase URL slug of the English name."),
  admin_level: z.string().min(1).describe("Administrative level label, always ADM3 here."),
  district_en: z.string().min(1).describe("Containing district in English, always Gaibandha."),
  district_bn: z.string().min(1).describe("Containing district in Bangla, always গাইবান্ধা."),
  division_en: z.string().min(1).describe("Containing division in English, always Rangpur."),
  centroid: z
    .tuple([z.number(), z.number()])
    .describe("Map centroid as [longitude, latitude] in decimal degrees."),
  bbox: z
    .tuple([z.number(), z.number(), z.number(), z.number()])
    .describe("Bounding box as [west, south, east, north] in decimal degrees."),
});
export type GaibandhaUpazila = z.infer<typeof gaibandhaUpazilaSchema>;

export const metadataSchema = z.object({
  name: z.string().min(1).describe("Dataset package name."),
  version: z.string().min(1).describe("Dataset version."),
  retrieved: z.string().min(1).describe("Date the source data was retrieved, ISO format."),
  counts: z
    .object({
      divisions: z.number().int().nonnegative(),
      districts: z.number().int().nonnegative(),
      upazilas: z.number().int().nonnegative(),
      city_corporations: z.number().int().nonnegative(),
      adm3_total: z.number().int().nonnegative(),
    })
    .describe("Record counts per administrative level."),
  scope: z.string().min(1).describe("What the dataset covers and deliberately excludes."),
  sources: z
    .array(
      z.object({
        name: z.string().min(1),
        publisher: z.string().min(1).optional(),
        source: z.string().min(1).optional(),
        url: z.string().min(1),
        licence: z.string().min(1),
        xlsx_sha256: z.string().min(1).optional(),
        used_for: z.string().min(1),
      }),
    )
    .describe("Upstream sources with licences and what each was used for."),
});
export type DatasetMetadata = z.infer<typeof metadataSchema>;

export const emergencyCategorySchema = z
  .enum(["emergency", "fire", "health", "women_children", "government"])
  .describe("Helpline category.");
export type EmergencyCategory = z.infer<typeof emergencyCategorySchema>;

export const emergencyNumberSchema = z.object({
  number: z.string().min(1).describe("Number to dial from inside Bangladesh, e.g. 999."),
  name_en: z.string().min(1).describe("Service name in English."),
  name_bn: z.string().min(1).describe("Service name in Bangla."),
  category: emergencyCategorySchema,
  description: z.string().min(1).describe("What the service covers and any limits."),
  source: z.string().min(1).describe("Official source URL the number was verified against."),
});
export type EmergencyNumber = z.infer<typeof emergencyNumberSchema>;

/**
 * Parse and validate one bundled JSON file. Exported for tests; the
 * server itself only ever calls it through {@link load} at startup.
 * Throws with the filename on invalid JSON or schema mismatch instead
 * of letting a corrupt dataset surface as a cryptic runtime error.
 */
export function parseBundledData<T>(name: string, text: string, schema: z.ZodType<T>): T {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (error) {
    throw new Error(`Invalid bundled data in data/${name}: not valid JSON (${String(error)})`);
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .slice(0, 5)
      .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid bundled data in data/${name}: ${issues}`);
  }
  return parsed.data;
}

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "..", "data");
const load = <T>(name: string, schema: z.ZodType<T>): T =>
  parseBundledData(name, readFileSync(join(dataDir, name), "utf8"), schema);

const placeListSchema = z.array(placeSchema);

export const divisions = load("divisions.json", placeListSchema);
export const districts = load("districts.json", placeListSchema);
export const upazilas = load("upazilas.json", placeListSchema);
export const cityCorporations = load("city_corporations.json", placeListSchema);
export const gaibandhaUpazilas = load("gaibandha-upazilas.json", z.array(gaibandhaUpazilaSchema));
export const metadata = load("metadata.json", metadataSchema);
export const places: Place[] = [...divisions, ...districts, ...upazilas, ...cityCorporations];

/** Counts the bundled dataset must contain; anything else is corrupt. */
export const expectedCounts = {
  divisions: 8,
  districts: 64,
  upazilas: 495,
  city_corporations: 12,
  gaibandha_upazilas: 7,
} as const;

function assertDatasetIntegrity(): void {
  const counts: Array<[string, number, number]> = [
    ["divisions.json", divisions.length, expectedCounts.divisions],
    ["districts.json", districts.length, expectedCounts.districts],
    ["upazilas.json", upazilas.length, expectedCounts.upazilas],
    ["city_corporations.json", cityCorporations.length, expectedCounts.city_corporations],
    ["gaibandha-upazilas.json", gaibandhaUpazilas.length, expectedCounts.gaibandha_upazilas],
  ];
  for (const [file, actual, expected] of counts) {
    if (actual !== expected) {
      throw new Error(
        `Invalid bundled data in data/${file}: expected ${expected} records, found ${actual}`,
      );
    }
  }
  const byType: Array<[string, Place[], PlaceType]> = [
    ["divisions.json", divisions, "division"],
    ["districts.json", districts, "district"],
    ["upazilas.json", upazilas, "upazila"],
    ["city_corporations.json", cityCorporations, "city_corporation"],
  ];
  for (const [file, list, type] of byType) {
    const wrong = list.find((place) => place.type !== type);
    if (wrong) {
      throw new Error(
        `Invalid bundled data in data/${file}: record ${wrong.id} has type ${wrong.type}, expected ${type}`,
      );
    }
  }
  for (const field of ["id", "pcode", "path"] as const) {
    const seen = new Set<string>();
    for (const place of places) {
      const key = place[field];
      if (seen.has(key)) {
        throw new Error(`Invalid bundled data: duplicate ${field} "${key}"`);
      }
      seen.add(key);
    }
  }
  const ids = new Set(places.map((place) => place.id));
  for (const place of places) {
    if (place.parent_id !== null && !ids.has(place.parent_id)) {
      throw new Error(
        `Invalid bundled data: ${place.path} references missing parent ${place.parent_id}`,
      );
    }
  }
}
assertDatasetIntegrity();

/** Old English spellings that must still resolve to the current name. */
const aliases: Record<string, string> = {
  chittagong: "chattogram",
  comilla: "cumilla",
  barisal: "barishal",
  jessore: "jashore",
  bogra: "bogura",
};

export const normalize = (s: string): string =>
  s
    .toLowerCase()
    .trim()
    .replace(/[\u200c\u200d]/g, "")
    .replace(/\s+/g, " ");

const resolveAlias = (normalized: string): string => aliases[normalized] ?? normalized;

/**
 * Indexes built once at startup so every lookup is a map hit or a scan
 * over pre-normalized fields, never repeated normalization per call.
 */
const byExactKey = new Map<string, Place>();
const byExactName = new Map<string, Place[]>();
const childrenByParentId = new Map<string, Place[]>();
const searchIndex: Array<{ place: Place; fields: string[] }> = [];

const byLevelThenPath = (a: Place, b: Place): number =>
  a.admin_level - b.admin_level || a.path.localeCompare(b.path);

for (const place of places) {
  for (const key of [place.id, place.pcode, place.path]) {
    byExactKey.set(normalize(key), place);
  }
  for (const name of [place.name_en, place.name_bn, place.slug]) {
    const key = normalize(name);
    const bucket = byExactName.get(key);
    if (bucket) bucket.push(place);
    else byExactName.set(key, [place]);
  }
  if (place.parent_id !== null) {
    const siblings = childrenByParentId.get(place.parent_id);
    if (siblings) siblings.push(place);
    else childrenByParentId.set(place.parent_id, [place]);
  }
  searchIndex.push({
    place,
    fields: [place.name_en, place.name_bn, place.slug, place.path, place.id, place.pcode].map(
      normalize,
    ),
  });
}
for (const bucket of byExactName.values()) bucket.sort(byLevelThenPath);
for (const children of childrenByParentId.values()) {
  children.sort((a, b) => a.name_en.localeCompare(b.name_en));
}

/**
 * Fuzzy ranked search: exact field match beats prefix beats substring,
 * ties broken by administrative level then path. This is the only
 * fuzzy path; {@link findPlace} is exact-only.
 */
export function searchAddress(query: string, limit = 10, type?: PlaceType): Place[] {
  const q = resolveAlias(normalize(query));
  const scored: Array<{ place: Place; score: number }> = [];
  for (const { place, fields } of searchIndex) {
    if (type && place.type !== type) continue;
    let score = -1;
    for (const field of fields) {
      if (field === q) score = Math.max(score, 100);
      else if (field.startsWith(q)) score = Math.max(score, 80);
      else if (field.includes(q)) score = Math.max(score, 50);
    }
    if (score >= 0) scored.push({ place, score });
  }
  scored.sort((a, b) => b.score - a.score || byLevelThenPath(a.place, b.place));
  return scored.slice(0, limit).map(({ place }) => place);
}

/**
 * Exact lookup only: BBS id, P-code, slug path, or exact English/Bangla
 * name or slug (old-spelling aliases such as Chittagong resolve first).
 * Partial or misspelled identifiers return undefined, never a guessed
 * neighbour; use {@link searchAddress} for fuzzy matching. When a name
 * exists at two levels (e.g. Dhaka division and district) the higher
 * level wins; pass the path to disambiguate.
 */
export function findPlace(identifier: string): Place | undefined {
  const q = resolveAlias(normalize(identifier));
  return byExactKey.get(q) ?? byExactName.get(q)?.[0];
}

export function childrenOf(identifier: string): { parent?: Place; children: Place[] } {
  const parent = findPlace(identifier);
  if (!parent) return { children: [] };
  return { parent, children: [...(childrenByParentId.get(parent.id) ?? [])] };
}

const emergencyNumberListSchema = z.array(emergencyNumberSchema);

export const emergencyNumbers: EmergencyNumber[] = emergencyNumberListSchema.parse([
  {
    number: "999",
    name_en: "National Emergency Service",
    name_bn: "জাতীয় জরুরি সেবা",
    category: "emergency",
    description: "Police, fire service and ambulance. Free, 24 hours.",
    source: "https://www.999.gov.bd",
  },
  {
    number: "102",
    name_en: "Fire Service and Civil Defence",
    name_bn: "ফায়ার সার্ভিস ও সিভিল ডিফেন্স",
    category: "fire",
    description: "Fire and rescue hotline.",
    source: "https://fireservice.gov.bd",
  },
  {
    number: "16263",
    name_en: "Shasthyo Batayon health line",
    name_bn: "স্বাস্থ্য বাতায়ন",
    category: "health",
    description:
      "24-hour health advice line run by DGHS. Advice line, not an ambulance dispatch service.",
    source: "https://16263.dghs.gov.bd",
  },
  {
    number: "109",
    name_en: "National helpline for violence against women and children",
    name_bn: "নারী ও শিশু নির্যাতন প্রতিরোধ হেল্পলাইন",
    category: "women_children",
    description: "National helpline for women and children facing violence.",
    source: "https://www.police.gov.bd",
  },
  {
    number: "1098",
    name_en: "Child Helpline",
    name_bn: "শিশু হেল্পলাইন",
    category: "women_children",
    description: "Helpline for children and anyone concerned about a child.",
    source: "https://www.police.gov.bd",
  },
  {
    number: "333",
    name_en: "National information and services helpline",
    name_bn: "জাতীয় তথ্য ও সেবা হেল্পলাইন",
    category: "government",
    description: "Government information and citizen services.",
    source: "https://www.bangladesh.gov.bd",
  },
]);
export const emergencyVerifiedOn = "2026-12-19";
