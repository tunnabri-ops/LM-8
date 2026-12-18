# LM-8

**A cinematic launch film from a JSON file.** Describe scenes — headline,
layout, transition, timing, caption — and LM-8 validates the cut, then
exports one self-contained HTML file that plays it anywhere. No video
editor, no render queue, no dependencies.

Inspired by [Leonxlnx/cinetic](https://github.com/Leonxlnx/cinetic), which
showed how far code-directed launch films can go. LM-8 is an original,
smaller take: typography and motion as data, checked like code.

## Quick start

```bash
git clone https://github.com/tunnabri-ops/LM-8.git
cd LM-8

# Start from a brief
node src/cli.js template product-launch --name "Aurora Notes" \
  --tagline "Notes that organise themselves." \
  --feature "Capture in one keystroke|From any app, without breaking flow." \
  --feature "Sorted before you ask|Projects, people and dates, filed automatically." \
  --cta "Try Aurora Notes free" --url example.com --out film.json

node src/cli.js validate film.json     # score, reading speed, contrast
node src/cli.js build film.json        # -> film.html, plays anywhere
node src/cli.js serve                  # local studio on 127.0.0.1:4178
```

Or open the bundled example: `node src/cli.js build examples/launch.json`
scores 100/100 — 5 scenes, 16.5 seconds.

## The scene model

```json
{
  "title": "Aurora Notes — launch film",
  "width": 1280, "height": 720,
  "scenes": [
    { "id": "hook", "duration": 3, "background": "#0b1020", "accent": "#ffb020",
      "layout": "center", "transition": "zoom", "easing": "easeOutCubic",
      "kicker": "Introducing", "headline": "Aurora Notes",
      "sub": "Notes that organise themselves.",
      "caption": "Introducing Aurora Notes." }
  ]
}
```

- **Layouts:** `center`, `left`, `split`, `code` (terminal block), `stat`
  (one huge number).
- **Transitions:** `fade`, `slide`, `zoom`, `rise`, `none`. Every scene
  also gets a slow push-in, and the final scene holds instead of fading.
- **Easings:** `linear`, `easeOutCubic`, `easeInOutCubic`, `easeOutBack`,
  `easeOutExpo`.
- Text colour is picked for contrast automatically unless a scene sets
  `text` explicitly.

## Commands

| Command | What it does |
|---|---|
| `template <name>` | Build a project from a brief (`product-launch`, `feature-drop`, `stat-story`) |
| `validate <film.json>` | 0–100 score; errors for broken projects, warnings for fast reading (~3 words/s), long headlines, WCAG contrast below 4.5:1, missing captions, over-long runtime |
| `timeline <film.json>` | Scene start/end timecodes |
| `frame <film.json> --at 4.2` | Deterministic frame state at a second: scene, opacity, transform, caption |
| `build <film.json>` | One self-contained playable HTML film (play/pause, seek, captions, spacebar) |
| `storyboard <film.json>` | SVG contact sheet of every scene |
| `captions <film.json>` | WebVTT captions |
| `shotlist <film.json>` | Markdown shot list |
| `serve [--port 4178]` | Local studio: brief form, JSON editor, live preview, downloads |
| `mcp` | MCP stdio server for AI agents (validate, timeline, frame, brief, shot list) |

## For AI agents

`SKILL.md` describes the workflow, and the MCP server exposes five
read/generate-only tools — an agent can draft and check a film but cannot
write files through it. Because timing is a pure function
(`frame --at`), an agent can verify exactly what is on screen at any
second before a human ever presses play.

## Honest limits

- This is typography and motion rendered in the browser, **not a video
  encoder**: there is no MP4 export. Screen-record the built HTML, or
  record the studio preview, if a video file is required.
- No images, audio, voiceover or music tracks. Scenes are text, colour
  and code blocks by design.
- The studio binds to `127.0.0.1` and has no accounts; do not expose it
  to a network.
- Reading-speed and contrast checks are heuristics (words per second,
  WCAG luminance), not a substitute for watching the cut.

## Development

Zero dependencies, Node.js >= 18.

```bash
node --test   # 19 tests
```

`src/core.js` holds all film logic; the CLI, studio and MCP server are
thin wrappers over it, so every surface agrees on timing and validation.

## License

MIT
