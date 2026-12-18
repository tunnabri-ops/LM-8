'use strict';
const test = require('node:test');
const assert = require('node:assert');
const core = require('../src/core');
const example = require('../examples/launch.json');

test('example project validates clean with a high score', () => {
  const r = core.validate(example);
  assert.equal(r.ok, true);
  assert.ok(r.score >= 90, `score ${r.score}`);
  assert.equal(r.scenes, 5);
});
test('empty project is an error, not a crash', () => {
  const r = core.validate({});
  assert.equal(r.ok, false);
  assert.match(r.errors.join(' '), /at least one scene/);
});
test('duplicate scene ids are errors', () => {
  const r = core.validate({ scenes: [{ id: 'a', headline: 'One' }, { id: 'a', headline: 'Two' }] });
  assert.match(r.errors.join(' '), /duplicate/);
});
test('fast reading and low contrast warn', () => {
  const r = core.validate({ scenes: [{ id: 'x', duration: 1, background: '#888888', text: '#999999', headline: 'one two three four five six seven eight' }] });
  assert.match(r.warnings.join(' '), /reading/);
  assert.match(r.warnings.join(' '), /contrast/);
});
test('timeline adds durations in order', () => {
  const tl = core.timeline(example);
  assert.equal(tl.total, 16.5);
  assert.equal(tl.scenes[1].start, 3);
  assert.equal(tl.scenes[4].end, 16.5);
});
test('sampleAt finds the right scene and caption', () => {
  const f = core.sampleAt(example, 4);
  assert.equal(f.sceneId, 'capture');
  assert.match(f.caption, /keystroke/);
});
test('sampleAt clamps before and after the film', () => {
  assert.equal(core.sampleAt(example, -5).index, 0);
  assert.equal(core.sampleAt(example, 999).index, 4);
});
test('enter animation eases opacity from 0 to 1', () => {
  assert.equal(core.sampleAt(example, 0).opacity, 0);
  const mid = core.sampleAt(example, 3 + 1.5);
  assert.equal(mid.opacity, 1);
});
test('slide and zoom transitions move the frame', () => {
  const slide = core.sampleAt({ scenes: [{ headline: 'A', duration: 4, transition: 'slide' }] }, 0.1);
  assert.ok(slide.translateX > 0);
  const zoom = core.sampleAt({ scenes: [{ headline: 'A', duration: 4, transition: 'zoom' }] }, 0.1);
  assert.ok(zoom.scale < 1);
});
test('final scene holds instead of fading out', () => {
  const f = core.sampleAt(example, 16.4);
  assert.equal(f.opacity, 1);
});
test('contrast and readable text follow WCAG maths', () => {
  assert.equal(core.contrast('#000000', '#ffffff'), 21);
  assert.equal(core.readableText('#0b1020'), '#ffffff');
  assert.equal(core.readableText('#ffb020'), '#111111');
});
test('captions export as WebVTT with timecodes', () => {
  const vtt = core.captionsVtt(example);
  assert.match(vtt, /^WEBVTT/);
  assert.match(vtt, /00:03\.000 --> 00:06\.500/);
});
test('shot list is a markdown table with every scene', () => {
  const md = core.shotList(example);
  assert.match(md, /Runtime 16\.5s/);
  assert.equal((md.match(/^\| \d/gm) || []).length, 5);
});
test('storyboard is one SVG card per scene, escaped', () => {
  const svg = core.storyboardSvg({ title: 'A <B>', scenes: [{ headline: 'Hi <script>', duration: 2 }] });
  assert.match(svg, /^<svg/);
  assert.doesNotMatch(svg, /<script>/);
  assert.match(svg, /&lt;script&gt;/);
});
test('built HTML is self-contained and escapes scene text', () => {
  const html = core.buildHtml({ title: 'T', scenes: [{ headline: '<img onerror=x>', duration: 2, caption: 'c' }] });
  assert.match(html, /<!doctype html>/i);
  assert.doesNotMatch(html, /<img onerror/);
  assert.doesNotMatch(html, /https?:\/\//);
});
test('templates build valid films from a brief', () => {
  for (const name of core.templates) {
    const p = core.fromBrief(name, { name: 'Aurora', tagline: 'Fast notes', features: [{ title: 'One', sub: 'First' }, { title: 'Two', sub: 'Second' }], cta: 'Try it' });
    assert.equal(core.validate(p).ok, true, name);
    assert.ok(p.scenes.length >= 4, name);
  }
});
test('unknown template throws with the list', () => {
  assert.throws(() => core.fromBrief('nope', {}), /product-launch/);
});
test('normalize caps scenes and repairs bad values', () => {
  const p = core.normalize({ width: 99999, scenes: Array.from({ length: 80 }, () => ({ duration: -1, background: 'red', layout: 'wild' })) });
  assert.equal(p.width, 3840);
  assert.equal(p.scenes.length, 60);
  assert.equal(p.scenes[0].duration, 3);
  assert.equal(p.scenes[0].layout, 'center');
});
test('MCP tools answer without writing files', () => {
  const mcp = require('../src/mcp');
  assert.equal(mcp.TOOLS.length, 5);
  assert.equal(mcp.call('film_timeline', { project: example }).total, 16.5);
  assert.throws(() => mcp.call('nope', {}), /unknown tool/);
});
