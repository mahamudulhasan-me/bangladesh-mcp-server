# Contributing

Thanks for helping. This server is read-only by design: please do not add tools that write, call the network, or need credentials without discussing it first in an issue.

- Data corrections need a source (official publication or dataset) and the exact record id/path.
- Emergency number changes need an official source URL and verification date.
- Run `npm run typecheck` and `npm test` before opening a pull request. Protocol tests must keep passing through a real MCP client.
- Keep stdout protocol-only: never `console.log` in server code.
