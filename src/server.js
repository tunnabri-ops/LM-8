'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const core = require('./core');

function start(port = 4178) {
  const page = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');
  const server = http.createServer((req, res) => {
    const send = (code, type, body) => { res.writeHead(code, { 'content-type': type }); res.end(body); };
    if (req.method === 'GET' && req.url === '/') return send(200, 'text/html; charset=utf-8', page);
    if (req.method !== 'POST' || !req.url.startsWith('/api/')) return send(404, 'text/plain', 'not found');
    let body = '';
    req.on('data', (c) => { body += c; if (body.length > 1_000_000) req.destroy(); });
    req.on('end', () => {
      try {
        const input = JSON.parse(body || '{}');
        if (req.url === '/api/validate') return send(200, 'application/json', JSON.stringify(core.validate(input.project)));
        if (req.url === '/api/build') return send(200, 'text/html; charset=utf-8', core.buildHtml(input.project));
        if (req.url === '/api/storyboard') return send(200, 'image/svg+xml', core.storyboardSvg(input.project));
        if (req.url === '/api/template') return send(200, 'application/json', JSON.stringify(core.fromBrief(input.template || 'product-launch', input.brief || {})));
        return send(404, 'text/plain', 'not found');
      } catch (err) { return send(400, 'application/json', JSON.stringify({ error: err.message })); }
    });
  });
  server.listen(port, '127.0.0.1', () => console.log(`LM-8 studio at http://127.0.0.1:${port} (local only, no accounts)`));
  return server;
}
module.exports = { start };
