import assert from "node:assert/strict";
import test from "node:test";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";

async function withClient(fn) {
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: ["dist/index.js"],
  });
  const client = new Client({ name: "bangladesh-mcp-server-test", version: "0.1.0" });
  await client.connect(transport);
  try {
    return await fn(client);
  } finally {
    await client.close();
  }
}
const data = (r) => r.structuredContent;

test("lists six read-only tools with described parameters", async () =>
  withClient(async (client) => {
    const { tools } = await client.listTools();
    assert.deepEqual(tools.map((t) => t.name).sort(), [
      "dataset_info",
      "emergency_numbers",
      "gaibandha_upazilas",
      "get_children",
      "get_place",
      "search_address",
    ]);
    for (const tool of tools) {
      assert.equal(tool.annotations?.readOnlyHint, true, tool.name);
      assert.equal(tool.annotations?.destructiveHint, false, tool.name);
      assert.equal(tool.annotations?.idempotentHint, true, tool.name);
      assert.equal(tool.annotations?.openWorldHint, false, tool.name);
      assert.ok(tool.description.length > 120, `${tool.name} description guides usage`);
      for (const [param, schema] of Object.entries(tool.inputSchema.properties ?? {})) {
        assert.ok(schema.description, `${tool.name}.${param} has a description`);
      }
    }
  }));

test("searches Bangla and English, children of Gaibandha = 7 upazilas", async () =>
  withClient(async (client) => {
    const bn = data(
      await client.callTool({ name: "search_address", arguments: { query: "গোবিন্দগঞ্জ" } }),
    );
    assert.equal(bn.results[0].name_en, "Gobindaganj");
    assert.equal(bn.results[0].path, "rangpur/gaibandha/gobindaganj");
    const en = data(
      await client.callTool({
        name: "search_address",
        arguments: { query: "Chittagong", type: "division" },
      }),
    );
    assert.equal(en.results[0].name_en, "Chattogram");
    const limited = data(
      await client.callTool({ name: "search_address", arguments: { query: "a", limit: 2 } }),
    );
    assert.equal(limited.count, 2);
    const kids = data(
      await client.callTool({ name: "get_children", arguments: { identifier: "Gaibandha" } }),
    );
    assert.equal(kids.count, 7);
    assert.ok(kids.children.every((c) => c.type === "upazila"));
    const rangpur = data(
      await client.callTool({ name: "get_children", arguments: { identifier: "Rangpur" } }),
    );
    assert.equal(rangpur.count, 8);
    assert.ok(rangpur.children.every((c) => c.type === "district"));
  }));

test("get_place is exact-only, never a fuzzy guess", async () =>
  withClient(async (client) => {
    const exact = data(
      await client.callTool({
        name: "get_place",
        arguments: { identifier: "rangpur/gaibandha/gobindaganj" },
      }),
    );
    assert.equal(exact.found, true);
    assert.equal(exact.place.name_bn, "গোবিন্দগঞ্জ");
    const dhaka = data(
      await client.callTool({ name: "get_place", arguments: { identifier: "Dhaka" } }),
    );
    assert.equal(dhaka.place.type, "division");
    for (const identifier of ["Gobind", "Gobindaganjj", "zzzz-not-a-place"]) {
      const missing = data(await client.callTool({ name: "get_place", arguments: { identifier } }));
      assert.equal(missing.found, false, identifier);
      assert.equal(missing.place, null, identifier);
    }
    const partialParent = data(
      await client.callTool({ name: "get_children", arguments: { identifier: "Gobind" } }),
    );
    assert.equal(partialParent.found, false);
    assert.equal(partialParent.count, 0);
  }));

test("emergency numbers by category and Gaibandha map data", async () =>
  withClient(async (client) => {
    const em = data(await client.callTool({ name: "emergency_numbers", arguments: {} }));
    assert.deepEqual(
      em.numbers.map((n) => n.number),
      ["999", "102", "16263", "109", "1098", "333"],
    );
    const expected = {
      emergency: ["999"],
      fire: ["102"],
      health: ["16263"],
      women_children: ["109", "1098"],
      government: ["333"],
    };
    for (const [category, numbers] of Object.entries(expected)) {
      const filtered = data(
        await client.callTool({ name: "emergency_numbers", arguments: { category } }),
      );
      assert.deepEqual(
        filtered.numbers.map((n) => n.number),
        numbers,
        category,
      );
      assert.ok(
        filtered.numbers.every((n) => n.category === category),
        category,
      );
    }
    const bad = await client.callTool({
      name: "emergency_numbers",
      arguments: { category: "police" },
    });
    assert.equal(bad.isError, true);
    const g = data(await client.callTool({ name: "gaibandha_upazilas", arguments: {} }));
    assert.equal(g.count, 7);
    assert.deepEqual(g.upazilas.map((u) => u.slug).sort(), [
      "fulchhari",
      "gaibandha-sadar",
      "gobindaganj",
      "palashbari",
      "sadullapur",
      "saghatta",
      "sundarganj",
    ]);
    assert.ok(g.upazilas.some((u) => u.slug === "gobindaganj" && u.centroid.length === 2));
  }));

test("dataset_info counts and invalid input rejected", async () =>
  withClient(async (client) => {
    const info = data(await client.callTool({ name: "dataset_info", arguments: {} }));
    assert.deepEqual(info.metadata.counts, {
      divisions: 8,
      districts: 64,
      upazilas: 495,
      city_corporations: 12,
      adm3_total: 507,
    });
    const bad = await client.callTool({ name: "search_address", arguments: { query: "" } });
    assert.equal(bad.isError, true);
    const badLimit = await client.callTool({
      name: "search_address",
      arguments: { query: "dhaka", limit: 51 },
    });
    assert.equal(badLimit.isError, true);
  }));
