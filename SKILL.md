---
name: lm-8
description: Draft, validate and export a cinematic product launch film from a JSON scene list — timeline, frame sampling, captions, storyboard and shot list. Use when an agent needs to plan a launch/feature video or check one for reading speed and contrast.
---

# LM-8

A launch film is data: scenes with duration, layout, transition, easing,
headline, sub and caption. Work through the MCP server (`node src/cli.js mcp`)
or the CLI; both share one core.

1. Start from a brief: `film_from_brief` with template `product-launch`,
   `feature-drop` or `stat-story`, or
   `node src/cli.js template product-launch --name X --feature "Title|Sub"`.
2. Edit scenes in the JSON. Layouts: center, left, split, code, stat.
   Transitions: fade, slide, zoom, rise, none.
3. Validate before showing anyone: `validate_film` scores reading speed
   (~3 words/second), headline length, WCAG contrast and captions.
4. Check timing with `film_timeline` and any moment with `frame_at`.
5. Export for humans: `node src/cli.js build film.json` (one playable HTML
   file), `storyboard` (SVG contact sheet), `captions` (WebVTT),
   `shotlist` (Markdown).

Limits: this renders typography and motion in the browser; it is not a
video encoder and produces no MP4. Screen-record the built HTML if a video
file is required.
