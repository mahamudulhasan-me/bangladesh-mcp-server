import assert from "node:assert/strict";
import test from "node:test";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";

async function withClient(fn) {
  const transport = new StdioClientTransport({ command: process.execPath, args: ["dist/index.js"] });
  const client = new Client({ name: "bangladesh-mcp-server-test", version: "0.1.0" });
  await client.connect(transport);
  try { return await fn(client); } finally { await client.close(); }
}
const data = (r) => r.structuredContent;

test("lists six read-only tools", async () => withClient(async (client) => {
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((t) => t.name).sort(), [
    "dataset_info", "emergency_numbers", "gaibandha_upazilas",
    "get_children", "get_place", "search_address",
  ]);
  for (const t of tools) assert.equal(t.annotations?.readOnlyHint, true, t.name);
}));

test("searches Bangla and English, children of Gaibandha = 7 upazilas", async () => withClient(async (client) => {
  const bn = data(await client.callTool({ name: "search_address", arguments: { query: "গোবিন্দগঞ্জ" } }));
  assert.equal(bn.results[0].name_en, "Gobindaganj");
  assert.equal(bn.results[0].path, "rangpur/gaibandha/gobindaganj");
  const en = data(await client.callTool({ name: "search_address", arguments: { query: "Chittagong", type: "division" } }));
  assert.equal(en.results[0].name_en, "Chattogram");
  const kids = data(await client.callTool({ name: "get_children", arguments: { identifier: "Gaibandha" } }));
  assert.equal(kids.count, 7);
  assert.ok(kids.children.every((c) => c.type === "upazila"));
}));

test("emergency numbers and Gaibandha map data", async () => withClient(async (client) => {
  const em = data(await client.callTool({ name: "emergency_numbers", arguments: {} }));
  assert.deepEqual(em.numbers.map((n) => n.number), ["999", "102", "16263", "109", "1098", "333"]);
  const g = data(await client.callTool({ name: "gaibandha_upazilas", arguments: {} }));
  assert.equal(g.count, 7);
  assert.ok(g.upazilas.some((u) => u.slug === "gobindaganj" && u.centroid.length === 2));
}));

test("unknown place is found=false, invalid input rejected", async () => withClient(async (client) => {
  const missing = data(await client.callTool({ name: "get_place", arguments: { identifier: "zzzz-not-a-place" } }));
  assert.equal(missing.found, false);
  const bad = await client.callTool({ name: "search_address", arguments: { query: "" } });
  assert.equal(bad.isError, true);
}));
