# AGENTS.md

- Zero dependencies, Node.js >= 18, CommonJS. Tests: `node --test`.
- `src/core.js` is the single source of truth for scenes, timing, easing,
  validation and exports; `src/cli.js`, `src/server.js` and `src/mcp.js`
  are thin wrappers.
- The MCP server is read/generate only. Never add a tool that writes files.
- Built films are one self-contained HTML file: no external assets, ever.
  Scene text is always escaped before it reaches HTML or SVG.
- The studio binds to 127.0.0.1. There is no account system; do not present
  it as safe to expose to a network.
