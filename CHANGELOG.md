# Changelog

## 1.0.0 — 2026-12-18

- Scene-based launch films as JSON: five layouts (center, left, split, code,
  stat), five transitions, five easings, slow push-in on every scene.
- Validator with a 0–100 score: duplicate ids, reading speed, headline
  length, WCAG text contrast, missing captions, runtime guidance.
- Deterministic frame sampler (`frame --at`) shared by CLI, studio and MCP.
- Exports: one self-contained playable HTML film, SVG storyboard contact
  sheet, WebVTT captions, Markdown shot list.
- Three brief templates: product-launch, feature-drop, stat-story.
- Local web studio (127.0.0.1) and a read/generate-only MCP stdio server.
