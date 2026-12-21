# Bangladesh MCP Server

A read-only [Model Context Protocol](https://modelcontextprotocol.io) server that gives AI agents verified Bangladesh place data: search divisions, districts, upazilas and city corporations in **English or Bangla**, walk the hierarchy, get Gaibandha's seven upazilas with map centroids, and look up national emergency numbers.

No API key. No network calls. No writes. The data is bundled (244 KB) and every tool is annotated read-only, so an agent can use it safely without approval prompts for side effects.

Built on the official MCP TypeScript SDK v2 (`@modelcontextprotocol/server` 2.6.0, 2026-07-28 spec) with `serveStdio`, typed Zod input/output schemas and structured tool results. Node.js 20+.

## Tools

| Tool | What it does | Example |
|---|---|---|
| `search_address` | Search 8 divisions, 64 districts, 495 upazilas, 12 city corporations by English/Bangla name, slug, path, BBS id or P-code. Old spellings work (`Chittagong` → Chattogram). | `query: "গোবিন্দগঞ্জ"` |
| `get_place` | One place by id, P-code, path or exact English/Bangla name. Exact only: partial or misspelled identifiers return `found: false`, never a guessed neighbour. | `identifier: "rangpur/gaibandha/gobindaganj"` |
| `get_children` | Districts of a division; upazilas + city corporations of a district. | `identifier: "Gaibandha"` → 7 upazilas |
| `emergency_numbers` | National emergency/helpline numbers with sources. Immediate danger: **999**. | `category: "health"` → 16263 |
| `gaibandha_upazilas` | Gaibandha's 7 upazilas with Bangla names, centroids and bounding boxes. | — |
| `dataset_info` | Counts, scope, sources and licences of the bundled data. | — |

Every result includes both a text block and `structuredContent` matching the tool's output schema.

## Install

> **npm publish pending.** The package is not on npm yet, so
> `npx -y bangladesh-mcp-server` does not work today. Until it is
> published, install from source below. This section will be updated
> in the same release that publishes to npm.

From source (Node.js 20+):

```bash
git clone https://github.com/mahamudulhasan-me/bangladesh-mcp-server.git
cd bangladesh-mcp-server
npm install
npm run build
npm start
```

`npm start` starts the stdio MCP server and waits silently for an MCP
host; that is correct.

After npm publish, the one-command install will be:

```bash
npx -y bangladesh-mcp-server
```

## Configure your agent

The `npx` configurations below apply after npm publish. From a source
clone today, use the `node` + `dist/index.js` form noted at the end of
this section.

### Claude Code

```bash
claude mcp add bangladesh -- npx -y bangladesh-mcp-server
```

### Claude Desktop / Cursor

Add to `claude_desktop_config.json` (Claude Desktop) or `.cursor/mcp.json` (Cursor):

```json
{
  "mcpServers": {
    "bangladesh": {
      "command": "npx",
      "args": ["-y", "bangladesh-mcp-server"]
    }
  }
}
```

### VS Code

Add to `.vscode/mcp.json`:

```json
{
  "servers": {
    "bangladesh": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "bangladesh-mcp-server"]
    }
  }
}
```

From a source clone, replace the `npx` command above with `node` and the absolute path to `dist/index.js`.

Then ask your agent, for example: *"গাইবান্ধা জেলার উপজেলাগুলো কী কী?"* or *"Which district is Gobindaganj in, and what is the fire service number?"*

## Security model

- **Read-only by design.** No tool writes files, calls the network, or needs a credential. All six tools declare `readOnlyHint: true`, `destructiveHint: false`, `openWorldHint: false`.
- **Bundled data only.** Answers come from JSON files in `data/`, validated with Zod schemas at startup (counts, unique ids/P-codes/paths and parent references checked; corrupt data fails fast with the filename). Nothing is fetched at runtime, so there is no SSRF or prompt-injection surface from remote content.
- **Strict inputs.** Zod schemas bound every argument (query length, limit 1–50, fixed category/type enums). Invalid input returns a tool error, never a crash.
- **Stdout is protocol-only.** The server never logs to stdout; diagnostics would go to stderr.
- Emergency numbers are information only; the server cannot place calls. Numbers were verified on 2026-12-19 against the official sources listed in each result. For immediate danger, call **999** yourself.

## Data and licences

- Administrative names, BBS codes, P-codes, parents, area: Bangladesh Bureau of Statistics (BBS) via OCHA COD-AB v03 on HDX, **CC BY 3.0 IGO**. From [bangladesh-address-data](https://github.com/mahamudulhasan-me/bangladesh-address-data).
- Bangla names and reference-point coordinates: [nuhil/bangladesh-geocode](https://github.com/nuhil/bangladesh-geocode), MIT.
- Gaibandha centroids/bounding boxes: BBS / OCHA ROAP via geoBoundaries gbOpen, **CC BY 3.0 IGO**. From [gaibandha-map-data](https://github.com/mahamudulhasan-me/gaibandha-map-data).
- Unions are intentionally excluded: published union counts disagree and ADM4 is not officially confirmed. See `dataset_info`.
- This project is not endorsed by BBS, OCHA or the United Nations and is not an official or legal boundary product. Full credits in [NOTICE.md](NOTICE.md).

## Develop

```bash
npm install
npm run lint          # Biome lint
npm run format:check  # Biome format check (npm run format to apply)
npm run typecheck
npm test              # builds, then unit + protocol tests through a real MCP client over stdio
npm run check         # lint + format check + typecheck + tests, same as CI
npm run dev           # run from TypeScript source (waits silently for a host; that is correct)
```

Tests cover the data layer directly (counts, exact vs fuzzy semantics, startup validation failures) and spawn the built server to talk to it with `@modelcontextprotocol/client`: tool listing, annotations and parameter descriptions, Bangla/English search, hierarchy children, emergency categories, Gaibandha data, unknown-place and invalid-input handling. CI runs lint, format check, typecheck, tests and a pack dry-run on Node 20, 22 and 24.

## Licence

MIT for code and documentation. Bundled data keeps its own licences above; keep [NOTICE.md](NOTICE.md) with any redistribution.
