# Changelog

## 1.1.0 — 2026-12-21

- Tool descriptions now include usage guidance and every input/output field is described, so agents can pick the right tool and parameter without guessing.
- `get_place` and `get_children` are exact-only as documented: partial or misspelled identifiers return `found: false` instead of a fuzzy neighbour. `search_address` remains the fuzzy path.
- Bundled JSON is validated with Zod at startup (schema, counts 8/64/495/12, unique id/P-code/path, parent references) and fails fast with the filename on corrupt data. Lookups use precomputed indexes.
- CI on Node 20/22/24 (lint, format check, typecheck, tests, pack dry-run) and Biome lint/format setup.
- README install section is honest about npm publish being pending; source install is the working path until publish.

## 1.0.0 — 2026-12-19

- npm packaging: `npx -y bangladesh-mcp-server` bin entry, files whitelist, public publish config.
- MCP Registry metadata: `mcpName` in `package.json` and root `server.json` (`io.github.mahamudulhasan-me/bangladesh-mcp-server`).
- README one-command install and npx-based client configuration for Claude Code, Claude Desktop, Cursor and VS Code.

## 0.1.0 — 2026-12-19

- Initial release: stdio MCP server on the official TypeScript SDK v2.
- Tools: `search_address`, `get_place`, `get_children`, `emergency_numbers`, `gaibandha_upazilas`, `dataset_info`.
- Bundled data: 8 divisions, 64 districts, 495 upazilas, 12 city corporations, Gaibandha centroids/bounding boxes.
- Read-only annotations, typed Zod input/output schemas, structured results, no API key, no network.
