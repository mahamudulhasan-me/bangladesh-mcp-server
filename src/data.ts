import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export type PlaceType = "division" | "district" | "upazila" | "city_corporation";
export interface Place {
  id: string; pcode: string; type: PlaceType; admin_level: number;
  name_en: string; name_bn: string; slug: string; path: string;
  parent_id: string | null; district_id?: string; division_id?: string;
  latitude: number; longitude: number; area_sqkm: number;
}
export interface GaibandhaUpazila {
  name_en: string; name_bn: string; slug: string; admin_level: string;
  district_en: string; district_bn: string; division_en: string;
  centroid: [number, number]; bbox: [number, number, number, number];
}
const dataDir = join(dirname(fileURLToPath(import.meta.url)), "..", "data");
const load = <T>(name: string): T => JSON.parse(readFileSync(join(dataDir, name), "utf8")) as T;

export const divisions = load<Place[]>("divisions.json");
export const districts = load<Place[]>("districts.json");
export const upazilas = load<Place[]>("upazilas.json");
export const cityCorporations = load<Place[]>("city_corporations.json");
export const gaibandhaUpazilas = load<GaibandhaUpazila[]>("gaibandha-upazilas.json");
export const metadata = load<Record<string, unknown>>("metadata.json");
export const places: Place[] = [...divisions, ...districts, ...upazilas, ...cityCorporations];

const aliases: Record<string, string> = {
  chittagong: "chattogram", comilla: "cumilla", barisal: "barishal",
  jessore: "jashore", bogra: "bogura", gaibandha: "gaibandha",
};
export const normalize = (s: string) =>
  s.toLowerCase().trim().replace(/[\u200c\u200d]/g, "").replace(/\s+/g, " ");

export function searchAddress(query: string, limit = 10, type?: PlaceType): Place[] {
  const q0 = normalize(query);
  const q = aliases[q0] ?? q0;
  const scored = places.map((p) => {
    const fields = [p.name_en, p.name_bn, p.slug, p.path, p.id, p.pcode].map(normalize);
    let score = -1;
    for (const f of fields) {
      if (f === q) score = Math.max(score, 100);
      else if (f.startsWith(q)) score = Math.max(score, 80);
      else if (f.includes(q)) score = Math.max(score, 50);
    }
    return { p, score };
  }).filter((x) => x.score >= 0 && (!type || x.p.type === type));
  scored.sort((a, b) => b.score - a.score || a.p.admin_level - b.p.admin_level || a.p.path.localeCompare(b.p.path));
  return scored.slice(0, limit).map((x) => x.p);
}

export function findPlace(identifier: string): Place | undefined {
  const q = normalize(identifier);
  return places.find((p) => [p.id, p.pcode, p.path].some((f) => normalize(f) === q))
    ?? searchAddress(identifier, 1)[0];
}
export function childrenOf(identifier: string): { parent?: Place; children: Place[] } {
  const parent = findPlace(identifier);
  if (!parent) return { children: [] };
  return { parent, children: places.filter((p) => p.parent_id === parent.id)
    .sort((a, b) => a.name_en.localeCompare(b.name_en)) };
}

export const emergencyNumbers = [
  { number: "999", name_en: "National Emergency Service", name_bn: "জাতীয় জরুরি সেবা", category: "emergency", description: "Police, fire service and ambulance. Free, 24 hours.", source: "https://www.999.gov.bd" },
  { number: "102", name_en: "Fire Service and Civil Defence", name_bn: "ফায়ার সার্ভিস ও সিভিল ডিফেন্স", category: "fire", description: "Fire and rescue hotline.", source: "https://fireservice.gov.bd" },
  { number: "16263", name_en: "Shasthyo Batayon health line", name_bn: "স্বাস্থ্য বাতায়ন", category: "health", description: "24-hour health advice line run by DGHS. Advice line, not an ambulance dispatch service.", source: "https://16263.dghs.gov.bd" },
  { number: "109", name_en: "National helpline for violence against women and children", name_bn: "নারী ও শিশু নির্যাতন প্রতিরোধ হেল্পলাইন", category: "women_children", description: "National helpline for women and children facing violence.", source: "https://www.police.gov.bd" },
  { number: "1098", name_en: "Child Helpline", name_bn: "শিশু হেল্পলাইন", category: "women_children", description: "Helpline for children and anyone concerned about a child.", source: "https://www.police.gov.bd" },
  { number: "333", name_en: "National information and services helpline", name_bn: "জাতীয় তথ্য ও সেবা হেল্পলাইন", category: "government", description: "Government information and citizen services.", source: "https://www.bangladesh.gov.bd" },
] as const;
export const emergencyVerifiedOn = "2026-12-19";
