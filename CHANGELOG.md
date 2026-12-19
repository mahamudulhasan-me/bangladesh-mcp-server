# Changelog

## 1.0.0 — 2026-12-19

- npm packaging: `npx -y bangladesh-mcp-server` bin entry, files whitelist, public publish config.
- MCP Registry metadata: `mcpName` in `package.json` and root `server.json` (`io.github.mahamudulhasan-me/bangladesh-mcp-server`).
- README one-command install and npx-based client configuration for Claude Code, Claude Desktop, Cursor and VS Code.

## 0.1.0 — 2026-12-19

- Initial release: stdio MCP server on the official TypeScript SDK v2.
- Tools: `search_address`, `get_place`, `get_children`, `emergency_numbers`, `gaibandha_upazilas`, `dataset_info`.
- Bundled data: 8 divisions, 64 districts, 495 upazilas, 12 city corporations, Gaibandha centroids/bounding boxes.
- Read-only annotations, typed Zod input/output schemas, structured results, no API key, no network.
