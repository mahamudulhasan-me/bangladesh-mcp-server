import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import {
  childrenOf, emergencyNumbers, emergencyVerifiedOn, findPlace,
  gaibandhaUpazilas, metadata, searchAddress,
} from "./data.js";

const placeSchema = z.object({
  id: z.string(), pcode: z.string(),
  type: z.enum(["division", "district", "upazila", "city_corporation"]),
  admin_level: z.number(), name_en: z.string(), name_bn: z.string(),
  slug: z.string(), path: z.string(), parent_id: z.string().nullable(),
  district_id: z.string().optional(), division_id: z.string().optional(),
  latitude: z.number(), longitude: z.number(), area_sqkm: z.number(),
});
const readOnly = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } as const;
const result = (structuredContent: Record<string, unknown>) => ({
  content: [{ type: "text" as const, text: JSON.stringify(structuredContent, null, 2) }],
  structuredContent,
});

export function createServer(): McpServer {
  const server = new McpServer({ name: "bangladesh-mcp-server", version: "1.0.0" });

  server.registerTool("search_address", {
    title: "Search Bangladesh address",
    description: "Search divisions, districts, upazilas and city corporations by English or Bangla name, slug, path, BBS id or P-code. Read-only, bundled data, no API key.",
    inputSchema: z.object({
      query: z.string().min(1).max(100).describe("English or Bangla name, e.g. Gobindaganj or গোবিন্দগঞ্জ"),
      limit: z.number().int().min(1).max(50).default(10),
      type: z.enum(["division", "district", "upazila", "city_corporation"]).optional(),
    }),
    outputSchema: z.object({ query: z.string(), count: z.number(), results: z.array(placeSchema) }),
    annotations: readOnly,
  }, async ({ query, limit, type }) => {
    const results = searchAddress(query, limit, type);
    return result({ query, count: results.length, results });
  });

  server.registerTool("get_place", {
    title: "Get Bangladesh place",
    description: "Get one division, district, upazila or city corporation by BBS id, P-code, slug path or exact name.",
    inputSchema: z.object({ identifier: z.string().min(1).max(150) }),
    outputSchema: z.object({ found: z.boolean(), place: placeSchema.nullable() }),
    annotations: readOnly,
  }, async ({ identifier }) => {
    const place = findPlace(identifier) ?? null;
    return result({ found: place !== null, place });
  });

  server.registerTool("get_children", {
    title: "Get child places",
    description: "List districts of a division, or upazilas and city corporations of a district. Identifier can be id, P-code, path or name.",
    inputSchema: z.object({ identifier: z.string().min(1).max(150) }),
    outputSchema: z.object({
      found: z.boolean(), parent: placeSchema.nullable(),
      count: z.number(), children: z.array(placeSchema),
    }),
    annotations: readOnly,
  }, async ({ identifier }) => {
    const { parent, children } = childrenOf(identifier);
    return result({ found: !!parent, parent: parent ?? null, count: children.length, children });
  });

  server.registerTool("emergency_numbers", {
    title: "Bangladesh emergency numbers",
    description: "Verified national emergency and helpline numbers for Bangladesh. For immediate danger call 999.",
    inputSchema: z.object({
      category: z.enum(["all", "emergency", "fire", "health", "women_children", "government"]).default("all"),
    }),
    outputSchema: z.object({
      verified_on: z.string(), count: z.number(),
      numbers: z.array(z.object({
        number: z.string(), name_en: z.string(), name_bn: z.string(),
        category: z.string(), description: z.string(), source: z.string(),
      })),
    }),
    annotations: readOnly,
  }, async ({ category }) => {
    const numbers = emergencyNumbers.filter((n) => category === "all" || n.category === category);
    return result({ verified_on: emergencyVerifiedOn, count: numbers.length, numbers: [...numbers] });
  });

  server.registerTool("gaibandha_upazilas", {
    title: "Gaibandha upazilas",
    description: "The seven upazilas of Gaibandha district with Bangla names, map centroids and bounding boxes.",
    inputSchema: z.object({}),
    outputSchema: z.object({
      district_en: z.string(), district_bn: z.string(), count: z.number(),
      upazilas: z.array(z.object({
        name_en: z.string(), name_bn: z.string(), slug: z.string(),
        admin_level: z.string(), district_en: z.string(), district_bn: z.string(),
        division_en: z.string(), centroid: z.tuple([z.number(), z.number()]),
        bbox: z.tuple([z.number(), z.number(), z.number(), z.number()]),
      })),
    }),
    annotations: readOnly,
  }, async () => result({
    district_en: "Gaibandha", district_bn: "গাইবান্ধা",
    count: gaibandhaUpazilas.length, upazilas: gaibandhaUpazilas,
  }));

  server.registerTool("dataset_info", {
    title: "Dataset information",
    description: "Counts, scope, sources and licences for the bundled Bangladesh address data.",
    inputSchema: z.object({}),
    outputSchema: z.object({ metadata: z.record(z.string(), z.unknown()) }),
    annotations: readOnly,
  }, async () => result({ metadata }));

  return server;
}
