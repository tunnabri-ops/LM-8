'use strict';
// Minimal MCP stdio server (JSON-RPC, newline delimited). Read/generate
// only: it never writes files, so an agent can draft a film safely.
const core = require('./core');
const TOOLS = [
  { name: 'validate_film', description: 'Score a launch-film project JSON; returns errors and reading-speed/contrast warnings.', inputSchema: { type: 'object', properties: { project: { type: 'object' } }, required: ['project'] } },
  { name: 'film_timeline', description: 'Scene start/end times and total runtime for a project.', inputSchema: { type: 'object', properties: { project: { type: 'object' } }, required: ['project'] } },
  { name: 'frame_at', description: 'Deterministic frame state (scene, opacity, transform, caption) at a second.', inputSchema: { type: 'object', properties: { project: { type: 'object' }, at: { type: 'number' } }, required: ['project', 'at'] } },
  { name: 'film_from_brief', description: `Build a project from a brief. Templates: ${core.templates.join(', ')}.`, inputSchema: { type: 'object', properties: { template: { type: 'string' }, brief: { type: 'object' } }, required: ['brief'] } },
  { name: 'film_shotlist', description: 'Markdown shot list plus WebVTT captions for a project.', inputSchema: { type: 'object', properties: { project: { type: 'object' } }, required: ['project'] } },
];
function call(name, args = {}) {
  if (name === 'validate_film') return core.validate(args.project);
  if (name === 'film_timeline') return core.timeline(args.project);
  if (name === 'frame_at') return core.sampleAt(args.project, args.at);
  if (name === 'film_from_brief') return core.fromBrief(args.template || 'product-launch', args.brief);
  if (name === 'film_shotlist') return { shotList: core.shotList(args.project), captions: core.captionsVtt(args.project) };
  throw new Error(`unknown tool ${name}`);
}
function start() {
  let buf = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk) => {
    buf += chunk;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i); buf = buf.slice(i + 1);
      if (!line.trim()) continue;
      let msg; try { msg = JSON.parse(line); } catch { continue; }
      const reply = (result) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: msg.id, result }) + '\n');
      if (msg.method === 'initialize') reply({ protocolVersion: '2024-11-05', capabilities: { tools: {} }, serverInfo: { name: 'lm8', version: '1.0.0' } });
      else if (msg.method === 'tools/list') reply({ tools: TOOLS });
      else if (msg.method === 'tools/call') {
        try { reply({ content: [{ type: 'text', text: JSON.stringify(call(msg.params.name, msg.params.arguments), null, 2) }] }); }
        catch (err) { reply({ isError: true, content: [{ type: 'text', text: err.message }] }); }
      } else if (msg.id !== undefined) reply({});
    }
  });
}
module.exports = { start, TOOLS, call };
