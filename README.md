# Frezen Engine — Komorebi Island

A client-side isometric pixel-art island playground built with Next.js App Router, TypeScript, PixiJS 8 and Zustand.

## Requirements

- Node.js 20.9 or newer
- npm 10 or newer

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Checks

```bash
npm run typecheck
npm run build
```

## Current vertical slice

The first slice is intentionally limited to a deterministic 24×24 island patch. It includes grass, sand, shallow/deep water, shoreline foam, one terraced cliff, rice paddy water, a sakura tree, a shrine, a torii gate, drifting petals, wind-swaying grass, integer zoom, and pointer panning.

The PixiJS application is mounted client-side only. Its ticker and display objects are owned by the game component and destroyed on unmount. React renders the interface; the render loop does not update React state.

## Controls

- Drag the island to pan.
- Use the mouse wheel or the zoom controls to switch between integer zoom levels 2×–5×.
- Use the season and time controls to preview the current color grade.
- In development, a Tweakpane panel exposes wind tuning.

## Rendering constraints

- Low-resolution render texture with nearest-neighbor sampling.
- Integer camera zoom and whole-pixel camera positions.
- Antialiasing disabled.
- Frame-based environmental motion; no runtime sprite rotation or fractional scaling.
- The island seed is fixed so visual reviews are reproducible.

See [docs/STYLE.md](docs/STYLE.md) and [docs/PLAN.md](docs/PLAN.md) for the visual contract and implementation sequence.
