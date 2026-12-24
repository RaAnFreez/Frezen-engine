# Island implementation plan

## Architecture

- Next.js App Router provides the page shell and metadata.
- The island is a client-only PixiJS component loaded with SSR disabled.
- PixiJS owns the canvas, scene graph, ticker, input and cleanup.
- Zustand is the shared state boundary for season, time, wind and zoom.
- React renders the glass UI only; the game loop never causes React renders.
- Tweakpane is dynamically imported in development only.

## Delivery phases

### 0 — Repository foundation
- Establish the Next.js + strict TypeScript app in this repository.
- Add CI typecheck and production build checks.
- Record style and plan contracts.

### 1 — Vertical slice (current)
- Fixed-seed 24×24 isometric patch.
- Grass/sand/water transitions, foam, one terraced cliff, rice paddy, sakura, shrine and torii.
- Integer camera pan and zoom.
- Low-resolution nearest-neighbor presentation.
- Day/time tint preview and small frame-based wind/petal motion.
- Verify lifecycle cleanup and React Strict Mode safety.
- Stop after this slice for visual review before expanding the world.

### 2 — Terrain quality
- Full 47-tile or marching-squares autotiling.
- Shoreline, paddies, cliffs and path edge variants.
- Larger terrain chunks with cache invalidation.

### 3 — Living world
- Water palette cycling, koi steering, stream, windmill, cloud shadows, birds and particles.
- Day/night, weather and four seasonal palette/crop variants.

### 4 — Item registry and decoration
- Decoration catalog with hand-drawn whole-pixel props.
- Inventory categories, placement preview, footprint validation and selection.
- Place, move and remove decorations.

### 5 — Editing and persistence
- Automatic local save and restore for placed decorations, with versioned data validation.
- Bounded 50-step undo/redo history for decoration edits.
- Versioned JSON export/import with schema, bounds, ID and footprint validation.
- Reset decorations with undo support.

### 6 — Polish and performance
- Development-only sprite gallery renders the live decoration drawing functions at 4× integer scale.
- Playwright Chromium screenshots at 2×/4×, retained as CI artifacts.
- Automated engine-startup, responsive-layout, editor-control and JSON save-flow checks.
- Keep pixel-art output aligned with STYLE.md; visual sign-off still requires reviewing the generated screenshots.
- Review renderer performance and keyboard/focus accessibility; test common desktop, tablet and mobile widths.

## Current acceptance boundary

- The active scene is the expanded 32×28 world with seasonal environment, a decoration editor and on-device decoration persistence.
- Pixel-art composition and interaction still require browser screenshot review before release sign-off.
- Keep island editing client-side; do not add unrelated backend services, databases or heavy dependencies.
