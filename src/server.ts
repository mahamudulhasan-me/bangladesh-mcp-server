import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import {
  childrenOf,
  emergencyCategorySchema,
  emergencyNumberSchema,
  emergencyNumbers,
  emergencyVerifiedOn,
  findPlace,
  gaibandhaUpazilaSchema,
  gaibandhaUpazilas,
  metadata,
  metadataSchema,
  placeSchema,
  placeTypeSchema,
  searchAddress,
} from "./data.js";

const readOnly = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} as const;

const result = (structuredContent: Record<string, unknown>) => ({
  content: [{ type: "text" as const, text: JSON.stringify(structuredContent, null, 2) }],
  structuredContent,
});

const identifierSchema = z
  .string()
  .min(1)
  .max(150)
  .describe(
    "Exact identifier: BBS id (e.g. BD55), P-code (e.g. BGD.055), slug path " +
      "(e.g. rangpur/gaibandha/gobindaganj), or exact English/Bangla name " +
      "(e.g. Gaibandha or গাইবান্ধা). Matching is exact, never fuzzy; use " +
      "search_address first when the name may be partial or misspelled.",
  );

export function createServer(): McpServer {
  const server = new McpServer({ name: "bangladesh-mcp-server", version: "1.1.0" });

  server.registerTool(
    "search_address",
    {
      title: "Search Bangladesh address",
      description:
        "Fuzzy-search Bangladesh divisions, districts, upazilas and city corporations " +
        "(8/64/495/12 records) by English or Bangla name, slug, path, BBS id or P-code. " +
        "Use this when the name may be partial, misspelled or an old spelling " +
        "(Chittagong resolves to Chattogram). Results are ranked exact match first, " +
        "then prefix, then substring. Returns an empty results list when nothing " +
        "matches; it never invents a place. For one known place use get_place instead. " +
        "Read-only bundled data, no API key, no network.",
      inputSchema: z.object({
        query: z
          .string()
          .min(1)
          .max(100)
          .describe(
            "Search text: English or Bangla name, slug, path, BBS id or P-code, " +
              "e.g. Gobindaganj, গোবিন্দগঞ্জ, rangpur/gaibandha or BD55. " +
              "Partial text matches by prefix/substring.",
          ),
        limit: z
          .number()
          .int()
          .min(1)
          .max(50)
          .default(10)
          .describe("Maximum results to return, 1-50. Default 10."),
        type: placeTypeSchema
          .optional()
          .describe(
            "Restrict results to one administrative level: division, district, " +
              "upazila or city_corporation. Omit to search all levels.",
          ),
      }),
      outputSchema: z.object({
        query: z.string().describe("The query exactly as supplied."),
        count: z.number().int().describe("Number of results returned, at most the limit."),
        results: z
          .array(placeSchema)
          .describe("Matching places, best match first. Empty when nothing matches."),
      }),
      annotations: readOnly,
    },
    async ({ query, limit, type }) => {
      const results = searchAddress(query, limit, type);
      return result({ query, count: results.length, results });
    },
  );

  server.registerTool(
    "get_place",
    {
      title: "Get Bangladesh place",
      description:
        "Get exactly one Bangladesh division, district, upazila or city corporation " +
        "by BBS id, P-code, slug path (e.g. rangpur/gaibandha/gobindaganj) or exact " +
        "English/Bangla name. Matching is exact only: partial or misspelled " +
        "identifiers return found=false with place=null instead of a guessed " +
        "neighbour, so use search_address first if unsure. When a name exists at " +
        "two levels (Dhaka division and district) the higher level wins; pass the " +
        "path to disambiguate. Read-only bundled data, no API key, no network.",
      inputSchema: z.object({ identifier: identifierSchema }),
      outputSchema: z.object({
        found: z.boolean().describe("True when an exact match exists."),
        place: placeSchema.nullable().describe("The matched place, or null when found is false."),
      }),
      annotations: readOnly,
    },
    async ({ identifier }) => {
      const place = findPlace(identifier) ?? null;
      return result({ found: place !== null, place });
    },
  );

  server.registerTool(
    "get_children",
    {
      title: "Get child places",
      description:
        "List the direct children of one place: districts of a division, or upazilas " +
        "and city corporations of a district, sorted by English name. The parent is " +
        "resolved with the same exact matching as get_place, so a partial or " +
        "misspelled identifier returns found=false, parent=null and an empty list; " +
        "use search_address first if unsure. Upazilas and city corporations have no " +
        "children in this dataset and return count=0. Read-only bundled data, " +
        "no API key, no network.",
      inputSchema: z.object({ identifier: identifierSchema }),
      outputSchema: z.object({
        found: z.boolean().describe("True when the parent place exists."),
        parent: placeSchema
          .nullable()
          .describe("The resolved parent place, or null when found is false."),
        count: z.number().int().describe("Number of direct children returned."),
        children: z
          .array(placeSchema)
          .describe("Direct children sorted by English name. Empty when none."),
      }),
      annotations: readOnly,
    },
    async ({ identifier }) => {
      const { parent, children } = childrenOf(identifier);
      return result({ found: !!parent, parent: parent ?? null, count: children.length, children });
    },
  );

  server.registerTool(
    "emergency_numbers",
    {
      title: "Bangladesh emergency numbers",
      description:
        "Verified national emergency and helpline numbers for Bangladesh, each with " +
        "its official source. For immediate danger the number is 999 (police, fire " +
        "service and ambulance, free, 24 hours). Use category to filter, or omit it " +
        "for all six numbers. Information only: this tool cannot place calls, send " +
        "messages or dispatch help. Read-only bundled data, no API key, no network.",
      inputSchema: z.object({
        category: z
          .enum(["all", ...emergencyCategorySchema.options])
          .default("all")
          .describe(
            "Which helplines to return: all (default), emergency, fire, health, " +
              "women_children or government.",
          ),
      }),
      outputSchema: z.object({
        verified_on: z
          .string()
          .describe("Date these numbers were last verified against official sources."),
        count: z.number().int().describe("Number of helplines returned."),
        numbers: z
          .array(emergencyNumberSchema)
          .describe("Matching helplines with English/Bangla names and official sources."),
      }),
      annotations: readOnly,
    },
    async ({ category }) => {
      const numbers = emergencyNumbers.filter(
        (entry) => category === "all" || entry.category === category,
      );
      return result({ verified_on: emergencyVerifiedOn, count: numbers.length, numbers });
    },
  );

  server.registerTool(
    "gaibandha_upazilas",
    {
      title: "Gaibandha upazilas",
      description:
        "The seven upazilas of Gaibandha district with Bangla names, map centroids " +
        "and bounding boxes, for map display. Takes no arguments and always returns " +
        "all seven. For upazilas of any other district, or Gaibandha places without " +
        "geometry, use get_children instead. Read-only bundled data, no API key, " +
        "no network.",
      inputSchema: z.object({}),
      outputSchema: z.object({
        district_en: z.string().describe("District name in English, always Gaibandha."),
        district_bn: z.string().describe("District name in Bangla, always গাইবান্ধা."),
        count: z.number().int().describe("Number of upazilas returned, always 7."),
        upazilas: z
          .array(gaibandhaUpazilaSchema)
          .describe("All seven Gaibandha upazilas with centroids and bounding boxes."),
      }),
      annotations: readOnly,
    },
    async () =>
      result({
        district_en: "Gaibandha",
        district_bn: "গাইবান্ধা",
        count: gaibandhaUpazilas.length,
        upazilas: gaibandhaUpazilas,
      }),
  );

  server.registerTool(
    "dataset_info",
    {
      title: "Dataset information",
      description:
        "Counts, scope, sources and licences of the bundled Bangladesh address data " +
        "(8 divisions, 64 districts, 495 upazilas, 12 city corporations; unions are " +
        "deliberately excluded). Takes no arguments. Use this to cite the dataset, " +
        "check coverage limits, or confirm when the data was retrieved before " +
        "relying on search results. Read-only bundled data, no API key, no network.",
      inputSchema: z.object({}),
      outputSchema: z.object({
        metadata: metadataSchema.describe(
          "Dataset name, version, retrieval date, counts, scope and licensed sources.",
        ),
      }),
      annotations: readOnly,
    },
    async () => result({ metadata }),
  );

  return server;
}
