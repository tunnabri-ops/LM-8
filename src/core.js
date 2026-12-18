'use strict';
// LM-8 core: a launch film as data. Scenes, timing, easing, linting and
// exports are pure functions so the CLI, studio and MCP server agree.
const LAYOUTS = ['center', 'left', 'split', 'code', 'stat'];
const TRANSITIONS = ['fade', 'slide', 'zoom', 'rise', 'none'];
const EASINGS = {
  linear: (t) => t,
  easeOutCubic: (t) => 1 - Math.pow(1 - t, 3),
  easeInOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  easeOutBack: (t) => { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
  easeOutExpo: (t) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t)),
};
const clamp01 = (n) => Math.min(1, Math.max(0, n));
const isHex = (s) => typeof s === 'string' && /^#[0-9a-fA-F]{6}$/.test(s);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const words = (s) => String(s || '').trim().split(/\s+/).filter(Boolean).length;

function luminance(hex) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function contrast(a, b) {
  if (!isHex(a) || !isHex(b)) return 0;
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
}
function readableText(bg) { return contrast(bg, '#ffffff') >= contrast(bg, '#111111') ? '#ffffff' : '#111111'; }

function normalizeScene(s, i) {
  s = s && typeof s === 'object' ? s : {};
  return {
    id: String(s.id || `scene-${i + 1}`).slice(0, 60),
    duration: Number(s.duration) > 0 ? Number(s.duration) : 3,
    background: isHex(s.background) ? s.background : '#0b1020',
    accent: isHex(s.accent) ? s.accent : '#ffb020',
    text: isHex(s.text) ? s.text : null,
    layout: LAYOUTS.includes(s.layout) ? s.layout : 'center',
    transition: TRANSITIONS.includes(s.transition) ? s.transition : 'fade',
    easing: EASINGS[s.easing] ? s.easing : 'easeOutCubic',
    kicker: String(s.kicker || '').slice(0, 80),
    headline: String(s.headline || '').slice(0, 160),
    sub: String(s.sub || '').slice(0, 280),
    caption: String(s.caption || '').slice(0, 280),
    code: String(s.code || '').slice(0, 2000),
    stat: String(s.stat || '').slice(0, 40),
    statLabel: String(s.statLabel || '').slice(0, 120),
  };
}
function normalize(p) {
  p = p && typeof p === 'object' ? p : {};
  return {
    title: String(p.title || 'Untitled launch').slice(0, 120),
    width: Math.min(3840, Math.max(320, Number(p.width) || 1280)),
    height: Math.min(2160, Math.max(240, Number(p.height) || 720)),
    scenes: (Array.isArray(p.scenes) ? p.scenes : []).slice(0, 60).map(normalizeScene),
  };
}

function validate(input) {
  const errors = [], warnings = [];
  if (!input || typeof input !== 'object') errors.push('project must be a JSON object');
  const p = normalize(input);
  if (!p.scenes.length) errors.push('project needs at least one scene');
  const seen = new Set();
  p.scenes.forEach((s, i) => {
    const at = `scene ${i + 1} (${s.id})`;
    if (seen.has(s.id)) errors.push(`${at}: duplicate scene id`);
    seen.add(s.id);
    if (!s.headline && !s.stat && !s.code) errors.push(`${at}: needs a headline, stat or code block`);
    if (s.duration < 0.8) warnings.push(`${at}: ${s.duration}s is too short to read`);
    if (s.duration > 12) warnings.push(`${at}: ${s.duration}s is long for one scene`);
    const w = words(s.headline) + words(s.sub);
    if (w / s.duration > 3.2) warnings.push(`${at}: ${w} words in ${s.duration}s is faster than comfortable reading (~3 words/s)`);
    if (s.headline.length > 72) warnings.push(`${at}: headline is ${s.headline.length} characters; launch headlines land under ~72`);
    const fg = s.text || readableText(s.background);
    const ratio = contrast(s.background, fg);
    if (ratio < 4.5) warnings.push(`${at}: text contrast ${ratio}:1 is below WCAG AA 4.5:1`);
    if (s.layout === 'code' && !s.code) warnings.push(`${at}: code layout without code`);
    if (s.layout === 'stat' && !s.stat) warnings.push(`${at}: stat layout without a stat`);
    if (!s.caption) warnings.push(`${at}: no caption (captions are exported to WebVTT)`);
  });
  const total = timeline(p).total;
  if (total > 90) warnings.push(`total runtime ${total}s is over 90s; launch films usually land in 20-60s`);
  const score = Math.max(0, 100 - errors.length * 25 - warnings.length * 5);
  return { ok: errors.length === 0, score, errors, warnings, totalSeconds: total, scenes: p.scenes.length };
}

function timeline(input) {
  const p = normalize(input);
  let t = 0;
  const scenes = p.scenes.map((s) => {
    const row = { id: s.id, headline: s.headline, start: round(t), end: round(t + s.duration), duration: s.duration, layout: s.layout, transition: s.transition };
    t += s.duration;
    return row;
  });
  return { title: p.title, total: round(t), scenes };
}
const round = (n) => Math.round(n * 1000) / 1000;

// Deterministic frame state at time t: which scene, how far in, and the
// transform a renderer should apply. Enter = first 22% of the scene,
// exit = last 14% (except the final scene, which holds).
function sampleAt(input, time) {
  const p = normalize(input);
  if (!p.scenes.length) throw new Error('project has no scenes');
  const total = timeline(p).total;
  const t = Math.min(Math.max(0, Number(time) || 0), Math.max(0, total - 0.001));
  let start = 0, index = 0;
  for (let i = 0; i < p.scenes.length; i++) {
    if (t < start + p.scenes[i].duration || i === p.scenes.length - 1) { index = i; break; }
    start += p.scenes[i].duration;
  }
  const scene = p.scenes[index];
  const local = t - start;
  const progress = clamp01(local / scene.duration);
  const enter = clamp01(progress / 0.22);
  const isLast = index === p.scenes.length - 1;
  const exit = isLast ? 0 : clamp01((progress - 0.86) / 0.14);
  const e = EASINGS[scene.easing](enter);
  let opacity = e, translateY = 0, translateX = 0, scale = 1;
  if (scene.transition === 'slide') translateX = (1 - e) * 80;
  if (scene.transition === 'rise') translateY = (1 - e) * 56;
  if (scene.transition === 'zoom') scale = 0.92 + 0.08 * e;
  if (scene.transition === 'none') opacity = 1;
  opacity = round(clamp01(opacity) * (1 - exit));
  // Slow push-in across the whole scene, the classic launch-film move.
  scale = round(scale * (1 + 0.03 * progress));
  return {
    time: round(t), total, index, sceneId: scene.id, headline: scene.headline,
    localTime: round(local), progress: round(progress), eased: round(e),
    opacity, translateX: round(translateX), translateY: round(translateY), scale,
    caption: scene.caption,
  };
}

function timecode(seconds) {
  const s = Math.max(0, Number(seconds) || 0);
  const m = Math.floor(s / 60), sec = s - m * 60;
  return `${String(m).padStart(2, '0')}:${sec.toFixed(3).padStart(6, '0')}`;
}
function captionsVtt(input) {
  const p = normalize(input);
  let t = 0;
  const cues = p.scenes.map((s) => {
    const cue = `${timecode(t)} --> ${timecode(t + s.duration)}\n${s.caption || s.headline}`;
    t += s.duration;
    return cue;
  });
  return `WEBVTT - ${p.title}\n\n${cues.join('\n\n')}\n`;
}
function shotList(input) {
  const p = normalize(input);
  const tl = timeline(p);
  const lines = [`# ${p.title} — shot list`, '', `Runtime ${tl.total}s · ${p.width}×${p.height} · ${p.scenes.length} scenes`, '',
    '| # | Time | Layout | Transition | Headline | Caption |', '|---|---|---|---|---|---|'];
  tl.scenes.forEach((s, i) => {
    const sc = p.scenes[i];
    lines.push(`| ${i + 1} | ${timecode(s.start)}–${timecode(s.end)} | ${s.layout} | ${s.transition} | ${sc.headline.replace(/\|/g, '\\|')} | ${(sc.caption || '').replace(/\|/g, '\\|')} |`);
  });
  return lines.join('\n') + '\n';
}

// SVG contact sheet: every scene as a card, readable without playing.
function storyboardSvg(input) {
  const p = normalize(input);
  const cols = Math.min(3, Math.max(1, p.scenes.length));
  const cw = 420, ch = 236, gap = 16;
  const rows = Math.ceil(p.scenes.length / cols) || 1;
  const W = cols * cw + (cols + 1) * gap, H = rows * ch + (rows + 1) * gap + 44;
  const wrap = (text, n) => {
    const out = []; let line = '';
    for (const w of String(text).split(/\s+/)) { if ((line + ' ' + w).trim().length > n) { out.push(line.trim()); line = w; } else line += ' ' + w; }
    if (line.trim()) out.push(line.trim());
    return out.slice(0, 3);
  };
  let t = 0;
  const cards = p.scenes.map((s, i) => {
    const x = gap + (i % cols) * (cw + gap), y = 44 + gap + Math.floor(i / cols) * (ch + gap);
    const fg = s.text || readableText(s.background);
    const head = wrap(s.stat ? `${s.stat} ${s.statLabel}` : s.headline, 30)
      .map((l, j) => `<text x="${x + 28}" y="${y + 104 + j * 34}" font-size="27" font-weight="700" fill="${fg}">${esc(l)}</text>`).join('');
    const sub = wrap(s.sub, 46).slice(0, 2)
      .map((l, j) => `<text x="${x + 28}" y="${y + 196 + j * 20}" font-size="15" fill="${fg}" opacity="0.75">${esc(l)}</text>`).join('');
    const card = `<g><rect x="${x}" y="${y}" width="${cw}" height="${ch}" rx="14" fill="${s.background}"/>`
      + `<rect x="${x + 28}" y="${y + 30}" width="44" height="5" rx="2" fill="${s.accent}"/>`
      + `<text x="${x + 28}" y="${y + 62}" font-size="13" letter-spacing="2" fill="${s.accent}">${esc((s.kicker || `SCENE ${i + 1}`).toUpperCase())}</text>`
      + head + sub
      + `<text x="${x + cw - 28}" y="${y + ch - 18}" font-size="12" text-anchor="end" fill="${fg}" opacity="0.6">${timecode(t)} · ${s.duration}s · ${s.layout}</text></g>`;
    t += s.duration;
    return card;
  }).join('\n');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="system-ui, sans-serif">`
    + `<rect width="${W}" height="${H}" fill="#10131c"/><text x="${gap}" y="30" font-size="19" font-weight="700" fill="#fff">${esc(p.title)} — storyboard</text>\n${cards}\n</svg>\n`;
}

// One self-contained HTML file that plays the film: no assets, no network.
function buildHtml(input) {
  const p = normalize(input);
  const data = JSON.stringify(p).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(p.title)}</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#05070d;color:#fff;font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:100vh}
#stage{position:relative;width:min(100vw,calc(100vh*${p.width}/${p.height}));aspect-ratio:${p.width}/${p.height};overflow:hidden;background:#000}
.scene{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center;padding:7%;opacity:0;pointer-events:none}
.scene.left{align-items:flex-start;text-align:left}.scene.center{align-items:center;text-align:center}
.kicker{letter-spacing:.28em;font-size:clamp(10px,1.4vw,15px);font-weight:700;text-transform:uppercase}
h1{font-size:clamp(28px,5.6vw,72px);line-height:1.04;margin:.25em 0;max-width:16em}
p.sub{font-size:clamp(15px,2vw,24px);opacity:.78;max-width:34em;margin:0}
pre{background:rgba(0,0,0,.45);padding:1em 1.2em;border-radius:12px;font-size:clamp(12px,1.7vw,20px);text-align:left;overflow:auto}
.stat{font-size:clamp(56px,11vw,150px);font-weight:800;line-height:1}
#bar{position:absolute;left:0;right:0;bottom:0;padding:14px 18px;background:linear-gradient(transparent,rgba(0,0,0,.65));display:flex;gap:12px;align-items:center}
#cap{flex:1;text-align:center;font-size:clamp(13px,1.8vw,20px);text-shadow:0 1px 6px #000}
button{background:#fff;color:#111;border:0;border-radius:999px;padding:8px 16px;font-weight:700;cursor:pointer}
input[type=range]{flex:0 0 26%}
</style></head><body>
<div id="stage"></div>
<script>
const P=${data};
const stage=document.getElementById('stage');
const E={linear:t=>t,easeOutCubic:t=>1-Math.pow(1-t,3),easeInOutCubic:t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2,
easeOutBack:t=>{const c=1.70158;return 1+(c+1)*Math.pow(t-1,3)+c*Math.pow(t-1,2)},easeOutExpo:t=>t===1?1:1-Math.pow(2,-10*t)};
const lum=h=>{const c=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4));return .2126*c[0]+.7152*c[1]+.0722*c[2]};
const fg=s=>s.text||(((Math.max(lum(s.background),1)+.05)/(Math.min(lum(s.background),1)+.05))>=((Math.max(lum(s.background),.006)+.05)/(Math.min(lum(s.background),.006)+.05))?'#fff':'#111');
const esc=s=>String(s||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const els=P.scenes.map(s=>{const d=document.createElement('section');
d.className='scene '+(s.layout==='center'||s.layout==='stat'?'center':'left');
d.style.background=s.background;d.style.color=fg(s);
d.innerHTML=(s.kicker?'<div class="kicker" style="color:'+s.accent+'">'+esc(s.kicker)+'</div>':'')
+(s.layout==='stat'?'<div class="stat">'+esc(s.stat)+'</div><p class="sub">'+esc(s.statLabel)+'</p>'
:s.layout==='code'?'<h1>'+esc(s.headline)+'</h1><pre>'+esc(s.code)+'</pre>'
:'<h1>'+esc(s.headline)+'</h1>'+(s.sub?'<p class="sub">'+esc(s.sub)+'</p>':''));
stage.appendChild(d);return d});
const bar=document.createElement('div');bar.id='bar';
bar.innerHTML='<button id="play">Pause</button><input id="seek" type="range" min="0" step="0.01" value="0"><div id="cap"></div>';
stage.appendChild(bar);
const total=P.scenes.reduce((a,s)=>a+s.duration,0);
const seek=document.getElementById('seek');seek.max=total;
let t=0,playing=true,last=performance.now();
function frame(now){const dt=Math.min(.1,(now-last)/1000);last=now;
if(playing){t+=dt;if(t>=total){t=total;playing=false;document.getElementById('play').textContent='Replay'}}
let start=0;
P.scenes.forEach((s,i)=>{const local=t-start;start+=s.duration;const el=els[i];
if(local<0||local>=s.duration){el.style.opacity=0;return}
const pr=local/s.duration,enter=Math.min(1,pr/.22),e=E[s.easing](enter);
const exit=i===P.scenes.length-1?0:Math.min(1,Math.max(0,(pr-.86)/.14));
let x=0,y=0,sc=1+0.03*pr,op=s.transition==='none'?1:e;
if(s.transition==='slide')x=(1-e)*80;if(s.transition==='rise')y=(1-e)*56;if(s.transition==='zoom')sc*=.92+.08*e;
el.style.opacity=Math.max(0,Math.min(1,op))*(1-exit);
el.style.transform='translate('+x+'px,'+y+'px) scale('+sc+')';
document.getElementById('cap').textContent=s.caption||''});
seek.value=t;requestAnimationFrame(frame)}
document.getElementById('play').onclick=e=>{if(t>=total)t=0;playing=!playing;e.target.textContent=playing?'Pause':'Play'};
seek.oninput=()=>{t=Number(seek.value)};
addEventListener('keydown',e=>{if(e.code==='Space'){e.preventDefault();document.getElementById('play').click()}});
requestAnimationFrame(frame);
</script></body></html>\n`;
}

const TEMPLATES = {
  'product-launch': (b) => ({
    title: `${b.name} — launch film`, width: 1280, height: 720,
    scenes: [
      { id: 'hook', duration: 3, background: '#0b1020', accent: '#ffb020', layout: 'center', transition: 'zoom', kicker: 'Introducing', headline: b.name, sub: b.tagline, caption: `Introducing ${b.name}. ${b.tagline}` },
      ...b.features.slice(0, 4).map((f, i) => ({
        id: `feature-${i + 1}`, duration: 3.5, background: i % 2 ? '#101828' : '#0b1020', accent: '#ffb020',
        layout: 'left', transition: i % 2 ? 'slide' : 'rise', kicker: `0${i + 1}`,
        headline: f.title || f, sub: f.sub || '', caption: `${f.title || f}. ${f.sub || ''}`.trim(),
      })),
      { id: 'cta', duration: 3, background: '#ffb020', accent: '#0b1020', layout: 'center', transition: 'fade', kicker: 'Get started', headline: b.cta || `Try ${b.name} today`, sub: b.url || '', caption: b.cta || `Try ${b.name} today.` },
    ],
  }),
  'feature-drop': (b) => ({
    title: `${b.name} — what's new`, width: 1280, height: 720,
    scenes: [
      { id: 'open', duration: 2.5, background: '#0d1117', accent: '#3fb950', layout: 'center', transition: 'fade', kicker: "What's new", headline: b.name, sub: b.tagline, caption: `What's new in ${b.name}.` },
      ...b.features.slice(0, 5).map((f, i) => ({
        id: `new-${i + 1}`, duration: 3, background: '#0d1117', accent: '#3fb950', layout: 'left', transition: 'slide',
        kicker: 'New', headline: f.title || f, sub: f.sub || '', caption: `${f.title || f}. ${f.sub || ''}`.trim(),
      })),
      { id: 'close', duration: 2.5, background: '#3fb950', accent: '#0d1117', layout: 'center', transition: 'zoom', headline: b.cta || 'Update now', sub: b.url || '', caption: b.cta || 'Update now.' },
    ],
  }),
  'stat-story': (b) => ({
    title: `${b.name} — by the numbers`, width: 1080, height: 1080,
    scenes: [
      { id: 'open', duration: 2.5, background: '#111827', accent: '#38bdf8', layout: 'center', transition: 'fade', headline: b.name, sub: b.tagline, caption: `${b.name}, by the numbers.` },
      ...b.features.slice(0, 4).map((f, i) => ({
        id: `stat-${i + 1}`, duration: 3, background: '#111827', accent: '#38bdf8', layout: 'stat', transition: 'zoom',
        stat: f.stat || f.title || f, statLabel: f.sub || f.statLabel || '', headline: f.title || '',
        caption: `${f.stat || f.title || f} ${f.sub || ''}`.trim(),
      })),
      { id: 'cta', duration: 3, background: '#38bdf8', accent: '#111827', layout: 'center', transition: 'fade', headline: b.cta || `Join ${b.name}`, sub: b.url || '', caption: b.cta || `Join ${b.name}.` },
    ],
  }),
};
function fromBrief(template, brief) {
  const make = TEMPLATES[template];
  if (!make) throw new Error(`unknown template "${template}" (have: ${Object.keys(TEMPLATES).join(', ')})`);
  const b = brief && typeof brief === 'object' ? brief : {};
  return normalize(make({
    name: String(b.name || 'Your product').slice(0, 80),
    tagline: String(b.tagline || '').slice(0, 160),
    cta: b.cta ? String(b.cta).slice(0, 100) : '',
    url: b.url ? String(b.url).slice(0, 120) : '',
    features: (Array.isArray(b.features) ? b.features : []).slice(0, 6),
  }));
}

module.exports = {
  LAYOUTS, TRANSITIONS, EASINGS, contrast, readableText, normalize, validate,
  timeline, sampleAt, timecode, captionsVtt, shotList, storyboardSvg,
  buildHtml, fromBrief, templates: Object.keys(TEMPLATES),
};
