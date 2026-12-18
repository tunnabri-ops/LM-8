# Contributing

Zero dependencies, Node.js >= 18, CommonJS. Run `node --test` before and
after your change; every behaviour change needs a test in `test/`.

`src/core.js` holds all film logic. The CLI, studio server and MCP server
are thin wrappers — add behaviour to the core first so all three agree.
Keep exports self-contained: a built film must never load network assets.
