#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const core = require('./core');

const [cmd, arg, ...rest] = process.argv.slice(2);
const flag = (name, fallback) => {
  const all = [arg, ...rest];
  const i = all.indexOf(name);
  return i >= 0 && all[i + 1] !== undefined ? all[i + 1] : fallback;
};
const readProject = (file) => JSON.parse(fs.readFileSync(file || 'film.json', 'utf8'));
const out = (text, file) => { if (file) { fs.writeFileSync(file, text); console.log(`wrote ${file} (${text.length} bytes)`); } else process.stdout.write(text); };

function help() {
  console.log(`LM-8 — a launch film from a JSON file. Zero dependencies.

  lm8 template <${core.templates.join('|')}> [--name X] [--tagline Y] [--feature "Title|Sub"]... [--cta Z] [--url U] [--out film.json]
  lm8 validate <film.json>        score, errors and reading-speed/contrast warnings
  lm8 timeline <film.json>        scene start/end times
  lm8 frame <film.json> --at 4.2  deterministic frame state at a second
  lm8 build <film.json> [--out film.html]       one self-contained playable HTML file
  lm8 storyboard <film.json> [--out board.svg]  SVG contact sheet of every scene
  lm8 captions <film.json> [--out film.vtt]     WebVTT captions
  lm8 shotlist <film.json> [--out shots.md]     Markdown shot list
  lm8 serve [--port 4178]         local studio on 127.0.0.1
  lm8 mcp                         MCP stdio server for AI agents`);
}

try {
  if (!cmd || cmd === 'help' || cmd === '--help') help();
  else if (cmd === 'template') {
    const features = [];
    for (let i = 0; i < rest.length; i++) if (rest[i] === '--feature' && rest[i + 1]) {
      const [title, sub] = rest[i + 1].split('|');
      features.push({ title: title.trim(), sub: (sub || '').trim() });
    }
    const project = core.fromBrief(arg || 'product-launch', {
      name: flag('--name', 'Your product'), tagline: flag('--tagline', ''),
      cta: flag('--cta', ''), url: flag('--url', ''), features,
    });
    out(JSON.stringify(project, null, 2) + '\n', flag('--out', null));
  } else if (cmd === 'validate') {
    const r = core.validate(readProject(arg));
    console.log(`score ${r.score}/100 · ${r.scenes} scenes · ${r.totalSeconds}s`);
    r.errors.forEach((e) => console.log(`  ERROR ${e}`));
    r.warnings.forEach((w) => console.log(`  warn  ${w}`));
    if (r.ok && !r.warnings.length) console.log('  clean');
    process.exitCode = r.ok ? 0 : 1;
  } else if (cmd === 'timeline') {
    const tl = core.timeline(readProject(arg));
    tl.scenes.forEach((s, i) => console.log(`${String(i + 1).padStart(2)} ${core.timecode(s.start)}–${core.timecode(s.end)}  ${s.layout.padEnd(6)} ${s.headline}`));
    console.log(`total ${tl.total}s`);
  } else if (cmd === 'frame') console.log(JSON.stringify(core.sampleAt(readProject(arg), Number(flag('--at', 0))), null, 2));
  else if (cmd === 'build') out(core.buildHtml(readProject(arg)), flag('--out', 'film.html'));
  else if (cmd === 'storyboard') out(core.storyboardSvg(readProject(arg)), flag('--out', 'storyboard.svg'));
  else if (cmd === 'captions') out(core.captionsVtt(readProject(arg)), flag('--out', null));
  else if (cmd === 'shotlist') out(core.shotList(readProject(arg)), flag('--out', null));
  else if (cmd === 'serve') require('./server').start(Number(flag('--port', 4178)));
  else if (cmd === 'mcp') require('./mcp').start();
  else { console.error(`unknown command "${cmd}"`); help(); process.exitCode = 1; }
} catch (err) { console.error(`lm8: ${err.message}`); process.exitCode = 1; }
