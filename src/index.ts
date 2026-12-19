#!/usr/bin/env node
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { createServer } from "./server.js";

// Stdout is the MCP protocol channel. Never log to stdout; use stderr only.
serveStdio(createServer);
