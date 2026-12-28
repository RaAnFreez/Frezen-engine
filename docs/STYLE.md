# Pixel-art style contract

This file is the source of truth for the island's pixel language.

## Projection and scale

- Use a strict 2:1 isometric projection.
- The vertical-slice tile diamond is 16×8 art pixels.
- The first review patch is 24×24 tiles.
- Render world art into a low-resolution texture; one texture texel equals one art pixel.
- Display the texture only at integer zoom levels (2×–5×).
- All world positions, camera offsets, and animation offsets are rounded to whole art pixels.
- The diamond grid defines placement and depth only; terrain surfaces must read as continuous shapes without per-tile outlines.

## Palette

Use a compact, shared palette of roughly 48 colors, arranged into hue-shifted ramps. Generators store palette indices or named ramp roles, not independent ad-hoc colors.

- Ocean: deep teal → turquoise → pale foam.
- Grass and foliage: forest green → leaf green → warm sunlit green.
- Sakura: muted plum shadow → rose → pale peach-pink highlight.
- Soil, sand and cliff: umber → warm earth → pale sand.
- Shrine and torii: lacquer red → vermilion → warm paper.
- Stone and roof: blue-violet shadow → slate → cool highlight.

Shadows lean blue or purple. Highlights lean warm yellow. Never use pure black for outlines.

## Light and clusters

- One sun from the top-left.
- Isometric tops are brightest; left and right faces use consistent darker ramp steps.
- Use readable pixel clusters, not random single-pixel noise.
- Remove orphan pixels and broken diagonal edges.
- No pillow shading.
- Dithering is reserved for readable water depth, soft shadows and sky transitions. Use a structured 4×4 Bayer pattern, never random speckles.

## Stylized 2D material lighting

- Keep albedo, normal, roughness/specular and ambient-occlusion data aligned to the low-resolution art texture.
- Evaluate lighting at one texel per art pixel and use nearest-neighbor sampling for every material map.
- Grass and dry soil stay rough with restrained specular response; water and wet paddies use lower roughness and brighter, small pixel highlights.
- Use a stable top-left directional light with phase-based energy and ambient contribution.
- Material lighting must strengthen pixel clusters, not smooth their edges or turn the scene into filtered 3D.

## Objects

- Trees use overlapping irregular foliage clusters, not circles.
- Each foliage cluster has a top-left highlight and bottom-right dark core.
- Buildings are assembled from stone bases, paper/plaster walls, wood beams, lattice details and layered roof shapes.
- Every placed object needs a stable ground anchor and footprint before it becomes editable.
- Shadows fall toward the bottom-right, with a darker contact edge.

## Motion

- Environmental movement is frame-based.
- Wind uses a small set of pre-baked whole-pixel poses and is phase-shifted by local wind strength.
- Water uses palette cycling, shoreline foam frames and integer ripples.
- Petals and leaves use short frame loops; no fractional positions, blur or runtime rotation.

## Do

- Keep silhouettes clear at 2× and 4× zoom.
- Keep terrain transitions organic and consistent.
- Preserve hard pixel edges.
- Keep palette ramps coherent across terrain, plants and buildings.

## Do not

- Do not rotate or fractionally scale pixel sprites at runtime.
- Do not enable antialiasing or smooth filtering.
- Do not use gradients, blur, bloom or noisy dithering to hide weak clusters.
- Do not add detailed clutter that harms silhouettes.
