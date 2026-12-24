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
npx playwright install chromium
npm run test:e2e
```

## Current vertical slice

The current scene is a deterministic 32×28 isometric countryside island. It includes expanded shore and terrace terrain, rice paddies, a winding stream, koi pond, footpaths, a wooden bridge, shrine, torii, farmhouse, windmill, season-specific terrain and sakura palettes, drifting petals, koi, birds, butterflies, wind-swaying grass, integer zoom, and pointer panning. The decoration editor supports placing, selecting, dragging, and removing six small props on validated grass tiles.

The PixiJS application is mounted client-side only. Its ticker and display objects are owned by the game component and destroyed on unmount. React renders the interface; the render loop does not update React state.

## Controls

- Drag the island to pan.
- Use the mouse wheel or the zoom controls to switch between integer zoom levels 2×–5×.
- Use the season and time controls to preview the current color grade.
- In development, a Tweakpane panel exposes wind tuning.
- Open **Decorate Island** to place, move, or remove lanterns, flowers, bamboo, rocks, benches, and fence pieces.

Decoration placements are saved automatically in browser local storage and restored when the same browser opens the island again. Data is limited to this device and browser profile; it is not cloud-synced. Undo and Redo support up to 50 decoration edits. Export creates a versioned JSON save; Import validates the file before replacing the current layout. Reset clears placed decorations and can be undone. Save files are portable, while automatic browser storage remains local to this device. During development, open `/dev/sprites` to inspect the actual decoration drawing functions at 4× scale.

Playwright runs Chromium checks for engine startup, 2×/4× screenshots, responsive layout, editor accessibility basics and JSON save actions. Screenshot artifacts are written under `test-results/`.

## Rendering constraints

- Low-resolution render texture with nearest-neighbor sampling.
- Integer camera zoom and whole-pixel camera positions.
- Antialiasing disabled.
- Frame-based environmental motion; no runtime sprite rotation or fractional scaling.
- The island seed is fixed so visual reviews are reproducible.

See [docs/STYLE.md](docs/STYLE.md) and [docs/PLAN.md](docs/PLAN.md) for the visual contract and implementation sequence.
