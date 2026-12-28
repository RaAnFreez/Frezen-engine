import {
  Container,
  Graphics,
  RenderTexture,
  Sprite
} from "pixi.js";
import type { Application, FederatedPointerEvent } from "pixi.js";
import { useIslandStore } from "./store";
import type { DayPhase, IslandSeason } from "./store";
import { getDecorationDefinition } from "./decorations";
import type { DecorationType, PlacedDecoration } from "./decorations";
import { createPixelPbrLighting } from "./pixel-pbr";

const ART_WIDTH = 640;
const ART_HEIGHT = 400;
const TILE_HALF_WIDTH = 8;
const TILE_HALF_HEIGHT = 4;
const MAP_CENTER_X = 320;
const MAP_TOP = 32;
const GRID_COLUMNS = 32;
const GRID_ROWS = 28;

const palette = {
  oceanDeep: 0x174d58,
  oceanMid: 0x24727a,
  oceanLight: 0x348f91,
  foam: 0x9bd8c3,
  grassShadow: 0x315c4e,
  grassDark: 0x477857,
  grass: 0x63945e,
  grassLight: 0x8eae69,
  grassSun: 0xb6c47a,
  sandShadow: 0xa97d59,
  sand: 0xd5ae79,
  sandLight: 0xe7c994,
  earthDark: 0x795443,
  earth: 0x986748,
  earthLight: 0xb47f55,
  stoneDark: 0x56566a,
  stone: 0x77788a,
  stoneLight: 0xa4a49b,
  woodDark: 0x563e3d,
  wood: 0x865143,
  woodLight: 0xb56d50,
  paperShadow: 0xb8a88b,
  paper: 0xe8d8b4,
  paperLight: 0xf3e7ca,
  roofDark: 0x42445e,
  roof: 0x62647b,
  redDark: 0x873d43,
  red: 0xb64e4c,
  redLight: 0xd36e5d,
  sakuraDark: 0x9d627c,
  sakura: 0xd78da0,
  sakuraLight: 0xf0b7b7,
  leaf: 0x668c62,
  leafLight: 0x9fb875,
  koi: 0xf1d7b2,
  autumnLeaf: 0xc77c4f,
  autumnShadow: 0x92584b,
  snow: 0xd8e3dc,
  ice: 0x91bdc0,
  bird: 0x334d50
};



type Point = { x: number; y: number };

export interface IslandScene {
  sprite: Sprite;
  zoom: number;
  panBy: (dx: number, dy: number) => void;
  zoomAt: (zoom: number, anchorX: number, anchorY: number) => void;
  zoomTo: (zoom: number) => void;
  resize: () => void;
  applyGrade: (season: IslandSeason, phase: DayPhase) => void;
  setWind: (value: number) => void;
  renderDecorations: () => void;
  tick: () => void;
  onPointerDown: (event: FederatedPointerEvent) => void;
  onPointerMove: (event: FederatedPointerEvent) => void;
  onPointerUp: () => void;
  destroy: () => void;
}

function seededNoise(x: number, y: number): number {
  const value = Math.sin(x * 127.1 + y * 311.7 + 41.73) * 43758.5453;
  return value - Math.floor(value);
}

function tilePoint(col: number, row: number, elevation = 0): Point {
  return {
    x: MAP_CENTER_X + (col - row) * TILE_HALF_WIDTH,
    y: MAP_TOP + (col + row) * TILE_HALF_HEIGHT - elevation * 8
  };
}

function addPixel(graphics: Graphics, x: number, y: number, color: number): void {
  graphics.rect(Math.round(x), Math.round(y), 1, 1).fill(color);
}

function isIsland(col: number, row: number): boolean {
  const dx = (col - 15.5) / 14.4;
  const dy = (row - 13.5) / 12.4;
  const edge = 1 + (seededNoise(col, row) - 0.5) * 0.1;
  return dx * dx + dy * dy < edge;
}

function elevationAt(col: number, row: number): number {
  if (!isIsland(col, row)) return 0;
  const upperTerrace = col >= 11 && col <= 23 && row >= 7 && row <= 17;
  const terraceCut = (col === 11 && row < 9) || (col === 23 && row > 14);
  return upperTerrace && !terraceCut ? 1 : 0;
}

function isPaddy(col: number, row: number): boolean {
  return col >= 4 && col <= 9 && row >= 16 && row <= 21;
}

function isKoiPond(col: number, row: number): boolean {
  const dx = col - 23;
  const dy = row - 7.5;
  return dx * dx / 5.8 + dy * dy / 3.6 < 1.1;
}

function isStream(col: number, row: number): boolean {
  if (row < 5 || row > 23) return false;
  const streamColumn = 19.5 + Math.sin(row * 0.48) * 1.25;
  return Math.abs(col - streamColumn) < 0.72;
}

type TerrainSurface = "ocean" | "grass" | "sand" | "paddy" | "pond" | "stream" | "cliff";

function terrainSurfaceAt(col: number, row: number): TerrainSurface {
  if (!isIsland(col, row)) return "ocean";
  const shore = !isIsland(col - 1, row) || !isIsland(col + 1, row) ||
    !isIsland(col, row - 1) || !isIsland(col, row + 1);
  if (shore) return "sand";
  if (isPaddy(col, row)) return "paddy";
  if (isKoiPond(col, row)) return "pond";
  if (isStream(col, row)) return "stream";
  return "grass";
}

function smoothNoise(x: number, y: number): number {
  const left = Math.floor(x);
  const top = Math.floor(y);
  const horizontal = x - left;
  const vertical = y - top;
  const smoothX = horizontal * horizontal * (3 - 2 * horizontal);
  const smoothY = vertical * vertical * (3 - 2 * vertical);
  const topLeft = seededNoise(left, top);
  const topRight = seededNoise(left + 1, top);
  const bottomLeft = seededNoise(left, top + 1);
  const bottomRight = seededNoise(left + 1, top + 1);
  const topValue = topLeft + (topRight - topLeft) * smoothX;
  const bottomValue = bottomLeft + (bottomRight - bottomLeft) * smoothX;
  return topValue + (bottomValue - topValue) * smoothY;
}

function createTerrainMaterialMaps(): { normal: Uint8Array; material: Uint8Array } {
  const pixelCount = ART_WIDTH * ART_HEIGHT;
  const heights = new Float32Array(pixelCount);
  const material = new Uint8Array(pixelCount * 4);

  const surfaceMaterial: Record<TerrainSurface, {
    roughness: number;
    specular: number;
    occlusion: number;
  }> = {
    ocean: { roughness: 0.18, specular: 0.60, occlusion: 1.0 },
    grass: { roughness: 0.92, specular: 0.045, occlusion: 0.96 },
    sand: { roughness: 0.82, specular: 0.065, occlusion: 0.90 },
    paddy: { roughness: 0.30, specular: 0.38, occlusion: 0.96 },
    pond: { roughness: 0.14, specular: 0.70, occlusion: 0.99 },
    stream: { roughness: 0.14, specular: 0.62, occlusion: 0.98 },
    cliff: { roughness: 0.88, specular: 0.05, occlusion: 0.84 }
  };

  for (let y = 0; y < ART_HEIGHT; y += 1) {
    for (let x = 0; x < ART_WIDTH; x += 1) {
      const screenX = x + 0.5;
      const screenY = y + 0.5;
      const projectedX = (screenX - MAP_CENTER_X) / TILE_HALF_WIDTH;
      const baseProjectedY = (screenY - MAP_TOP) / TILE_HALF_HEIGHT;
      const baseCol = (projectedX + baseProjectedY) / 2;
      const baseRow = (baseProjectedY - projectedX) / 2;

      const upperProjectedY = (screenY - MAP_TOP + 8) / TILE_HALF_HEIGHT;
      const upperCol = (projectedX + upperProjectedY) / 2;
      const upperRow = (upperProjectedY - projectedX) / 2;

      const baseDx = (baseCol - 15.5) / 14.4;
      const baseDy = (baseRow - 13.5) / 12.4;
      const baseField = baseDx * baseDx + baseDy * baseDy;
      const upperDx = (upperCol - 15.5) / 14.4;
      const upperDy = (upperRow - 13.5) / 12.4;
      const upperField = upperDx * upperDx + upperDy * upperDy;

      const noise = smoothNoise(screenX / 18, screenY / 12);
      const islandEdge = 1 + (noise - 0.5) * 0.045;
      const baseInside = baseField < islandEdge;
      const upperInside = upperField < islandEdge;
      const upperTerrace = upperInside &&
        upperCol >= 10.5 && upperCol <= 23.5 &&
        upperRow >= 6.5 && upperRow <= 17.5;
      const terraceFace = baseInside &&
        baseCol >= 10.5 && baseCol <= 23.5 &&
        baseRow >= 6.5 && baseRow <= 17.5 && !upperTerrace;

      let surface: TerrainSurface = "ocean";
      let height = (noise - 0.5) * 0.28;

      if (upperTerrace) {
        const pondDx = (upperCol - 23) / 2.2;
        const pondDy = (upperRow - 7.5) / 1.05;
        const pond = pondDx * pondDx + pondDy * pondDy < 1;
        const streamColumn = 19.5 + Math.sin(upperRow * 0.48) * 1.25;
        const stream = upperRow >= 5 && upperRow <= 23 &&
          Math.abs(upperCol - streamColumn) < 0.42;
        surface = pond ? "pond" : stream ? "stream" : "grass";
        height = 14 + (noise - 0.5) * (surface === "grass" ? 2.4 : 0.42);
      } else if (terraceFace) {
        surface = "cliff";
        height = 10 + (noise - 0.5) * 0.7;
      } else if (baseInside) {
        const col = baseCol;
        const row = baseRow;
        const paddy = col >= 3.7 && col <= 9.3 && row >= 15.7 && row <= 21.3;
        const pondDx = (col - 23) / 2.2;
        const pondDy = (row - 7.5) / 1.05;
        const pond = pondDx * pondDx + pondDy * pondDy < 1;
        const streamColumn = 19.5 + Math.sin(row * 0.48) * 1.25;
        const stream = row >= 5 && row <= 23 && Math.abs(col - streamColumn) < 0.42;

        if (paddy) {
          surface = "paddy";
          height = 4 + (noise - 0.5) * 0.6;
        } else if (pond) {
          surface = "pond";
          height = 3 + (noise - 0.5) * 0.38;
        } else if (stream) {
          surface = "stream";
          height = 3 + (noise - 0.5) * 0.42;
        } else if (baseField > 0.91) {
          surface = "sand";
          height = 5 + (noise - 0.5) * 0.9;
        } else {
          surface = "grass";
          height = 7 + (noise - 0.5) * 2.4;
        }
      }

      const index = y * ART_WIDTH + x;
      const materialIndex = index * 4;
      const properties = surfaceMaterial[surface];
      heights[index] = height;
      material[materialIndex] = Math.round(properties.roughness * 255);
      material[materialIndex + 1] = Math.round(properties.specular * 255);
      material[materialIndex + 2] = Math.round(properties.occlusion * 255);
      material[materialIndex + 3] = 255;
    }
  }

  const normal = new Uint8Array(pixelCount * 4);
  for (let y = 0; y < ART_HEIGHT; y += 1) {
    for (let x = 0; x < ART_WIDTH; x += 1) {
      const left = heights[y * ART_WIDTH + Math.max(0, x - 1)];
      const right = heights[y * ART_WIDTH + Math.min(ART_WIDTH - 1, x + 1)];
      const top = heights[Math.max(0, y - 1) * ART_WIDTH + x];
      const bottom = heights[Math.min(ART_HEIGHT - 1, y + 1) * ART_WIDTH + x];
      const nx = (left - right) * 0.20;
      const ny = (top - bottom) * 0.20;
      const length = Math.sqrt(nx * nx + ny * ny + 1);
      const index = (y * ART_WIDTH + x) * 4;
      normal[index] = Math.round((nx / length * 0.5 + 0.5) * 255);
      normal[index + 1] = Math.round((ny / length * 0.5 + 0.5) * 255);
      normal[index + 2] = Math.round((1 / length * 0.5 + 0.5) * 255);
      normal[index + 3] = 255;
    }
  }

  return { normal, material };
}

function islandContour(expansion: number, offsetY = 0): number[] {
  const points: number[] = [];
  for (let step = 0; step < 64; step += 1) {
    const angle = (step / 64) * Math.PI * 2;
    const irregularity = (seededNoise(step + 101, 47) - 0.5) * 0.58;
    const col = 15.5 + (14.4 + expansion + irregularity) * Math.cos(angle);
    const row = 13.5 + (12.4 + expansion + irregularity * 0.8) * Math.sin(angle);
    const point = tilePoint(col, row);
    points.push(Math.round(point.x), Math.round(point.y + offsetY));
  }
  return points;
}

function gridQuad(
  minCol: number,
  minRow: number,
  maxCol: number,
  maxRow: number,
  elevation = 0
): number[] {
  const points = [
    tilePoint(minCol, minRow, elevation),
    tilePoint(maxCol, minRow, elevation),
    tilePoint(maxCol, maxRow, elevation),
    tilePoint(minCol, maxRow, elevation)
  ];
  return points.flatMap((point) => [Math.round(point.x), Math.round(point.y)]);
}

function isometricEllipse(
  centerCol: number,
  centerRow: number,
  radiusCol: number,
  radiusRow: number,
  elevation = 0
): number[] {
  const points: number[] = [];
  for (let step = 0; step < 32; step += 1) {
    const angle = (step / 32) * Math.PI * 2;
    const point = tilePoint(
      centerCol + Math.cos(angle) * radiusCol,
      centerRow + Math.sin(angle) * radiusRow,
      elevation
    );
    points.push(Math.round(point.x), Math.round(point.y));
  }
  return points;
}

function drawIslandBase(graphics: Graphics, season: IslandSeason): void {
  const topContour = islandContour(0.25);
  graphics.poly(islandContour(0.90, 8)).fill(palette.earthDark);
  graphics.poly(islandContour(0.68, 4)).fill(palette.earth);
  graphics.poly(topContour).fill(palette.sand);

  const grassColor = season === "winter" ? palette.grassDark :
    season === "summer" ? palette.grassLight : palette.grass;
  graphics.poly(islandContour(-0.42)).fill(grassColor);

  for (let index = 0; index < 64; index += 3) {
    if (seededNoise(index + 60, index + 91) < 0.62) continue;
    addPixel(graphics, topContour[index * 2], topContour[index * 2 + 1], palette.sandLight);
  }
}

function drawUpperTerrace(graphics: Graphics, season: IslandSeason): void {
  graphics.poly(gridQuad(10.5, 6.5, 23.5, 17.5)).fill(palette.earthDark);
  const color = season === "winter" ? palette.snow :
    season === "summer" ? palette.grassLight :
      season === "autumn" ? palette.grass : palette.grassLight;
  graphics.poly(gridQuad(10.5, 6.5, 23.5, 17.5, 1)).fill(color);
}

function drawPaddyPatch(graphics: Graphics, season: IslandSeason): void {
  const water = season === "winter" ? palette.ice : palette.oceanLight;
  graphics.poly(gridQuad(3.5, 15.5, 9.5, 21.5)).fill(palette.grassShadow);
  graphics.poly(gridQuad(3.7, 15.7, 9.3, 21.3)).fill(water);
  for (let row = 17; row <= 20; row += 2) {
    const start = tilePoint(4.1, row + 0.5);
    const middle = tilePoint(6.4, row + 0.5);
    const end = tilePoint(8.8, row + 0.5);
    graphics.rect(Math.round(start.x), Math.round(start.y), 4, 1).fill(palette.grassLight);
    graphics.rect(Math.round(middle.x), Math.round(middle.y), 4, 1).fill(palette.oceanMid);
    graphics.rect(Math.round(end.x), Math.round(end.y), 3, 1).fill(palette.grassLight);
  }
}

function drawKoiPond(graphics: Graphics): void {
  const centerRow = 7.5;
  const elevation = 1;
  graphics.poly(isometricEllipse(23, centerRow, 2.55, 1.35, elevation)).fill(palette.oceanDeep);
  graphics.poly(isometricEllipse(23, centerRow, 2.20, 1.05, elevation)).fill(palette.oceanMid);
  const highlight = tilePoint(22.2, 7.1, elevation);
  graphics.rect(Math.round(highlight.x), Math.round(highlight.y), 4, 1).fill(palette.foam);
  graphics.rect(Math.round(highlight.x + 5), Math.round(highlight.y + 2), 2, 1)
    .fill(palette.oceanLight);
}

function drawStream(graphics: Graphics): void {
  for (let row = 5; row <= 23; row += 1) {
    const col = 19.5 + Math.sin(row * 0.48) * 1.25;
    const point = tilePoint(col, row, elevationAt(Math.round(col), row));
    const x = Math.round(point.x);
    const y = Math.round(point.y);
    graphics.rect(x - 2, y - 1, 5, 2).fill(palette.oceanLight);
    graphics.rect(x - 1, y, 3, 1).fill(palette.oceanMid);
    if (row % 3 === 0) {
      graphics.rect(x + 1, y - 1, 2, 1).fill(palette.foam);
    }
  }
}

function drawOceanSurface(graphics: Graphics): void {
  for (let y = 42; y < ART_HEIGHT; y += 12) {
    for (let x = 8; x < ART_WIDTH; x += 16) {
      const variation = seededNoise(Math.floor(x / 16), Math.floor(y / 12));
      if (variation < 0.63) continue;
      const startX = x + Math.floor(variation * 7);
      graphics.rect(startX, y, 3, 1).fill({
        color: variation > 0.86 ? palette.oceanLight : palette.oceanMid,
        alpha: 0.72
      });
      if (variation > 0.82) {
        graphics.rect(startX + 2, y - 1, 1, 1).fill(palette.foam);
      }
    }
  }
}

function addGrassCluster(
  graphics: Graphics,
  center: Point,
  seed: number,
  season: IslandSeason
): void {
  const offsetX = Math.round(seededNoise(seed, seed + 17) * 6) - 3;
  const offsetY = Math.round(seededNoise(seed + 5, seed + 29) * 3) - 1;
  const x = Math.round(center.x + offsetX);
  const y = Math.round(center.y + offsetY);
  const highlight = season === "autumn" ? palette.autumnLeaf :
    season === "winter" ? palette.snow :
      season === "summer" ? palette.grassSun : palette.grassLight;

  graphics.rect(x - 2, y, 4, 1).fill(palette.grassLight);
  graphics.rect(x - 1, y - 1, 2, 1).fill(highlight);
  graphics.rect(x + 1, y + 1, 2, 1).fill(palette.grassDark);
  graphics.rect(x + 2, y - 2, 1, 1).fill(highlight);
}

function drawTerrain(graphics: Graphics, season: IslandSeason): void {
  drawIslandBase(graphics, season);
  drawUpperTerrace(graphics, season);
  drawPaddyPatch(graphics, season);
  drawKoiPond(graphics);
  drawStream(graphics);

  for (let diagonal = 0; diagonal < GRID_COLUMNS + GRID_ROWS - 1; diagonal += 1) {
    for (let col = 0; col < GRID_COLUMNS; col += 1) {
      const row = diagonal - col;
      if (row < 0 || row >= GRID_ROWS || !isIsland(col, row)) continue;

      const surface = terrainSurfaceAt(col, row);
      if (surface === "grass" && seededNoise(col * 11, row * 7) > 0.68) {
        const elevation = elevationAt(col, row);
        addGrassCluster(
          graphics,
          tilePoint(col, row, elevation),
          col * 97 + row * 31,
          season
        );
      }

      if (surface === "sand" && (col + row) % 3 === 0 &&
          seededNoise(col + 60, row + 60) > 0.55) {
        const center = tilePoint(col, row, elevationAt(col, row));
        addPixel(graphics, center.x - 2, center.y, palette.sandLight);
        addPixel(graphics, center.x + 2, center.y + 1, palette.oceanLight);
      }
    }
  }
}

function drawPath(graphics: Graphics): void {
  const stones = [
    [300, 190], [308, 194], [316, 198], [324, 202], [332, 206],
    [340, 210], [348, 214], [356, 218], [364, 222], [372, 226]
  ];
  for (const [x, y] of stones) {
    graphics.rect(x, y, 5, 2).fill(palette.stoneDark);
    graphics.rect(x, y, 4, 1).fill(palette.stoneLight);
  }
}

function drawSakura(
  graphics: Graphics,
  x: number,
  y: number,
  season: IslandSeason
): void {
  graphics.rect(x - 2, y - 16, 5, 20).fill(palette.woodDark);
  graphics.rect(x - 1, y - 17, 3, 17).fill(palette.wood);

  if (season === "winter") {
    graphics.rect(x - 12, y - 20, 3, 2).fill(palette.woodDark);
    graphics.rect(x + 7, y - 22, 3, 2).fill(palette.woodDark);
    graphics.rect(x - 8, y - 25, 3, 2).fill(palette.wood);
    graphics.rect(x + 1, y - 28, 3, 2).fill(palette.wood);
    graphics.rect(x - 13, y - 21, 2, 1).fill(palette.snow);
    graphics.rect(x + 6, y - 23, 2, 1).fill(palette.snow);
  } else {
    const shadow = season === "autumn" ? palette.autumnShadow :
      season === "summer" ? palette.grassDark : palette.sakuraDark;
    const mid = season === "autumn" ? palette.autumnLeaf :
      season === "summer" ? palette.leaf : palette.sakura;
    const highlight = season === "autumn" ? 0xe4ad66 :
      season === "summer" ? palette.leafLight : palette.sakuraLight;
    graphics.rect(x - 10, y - 13, 7, 5).fill(shadow);
    graphics.rect(x - 14, y - 18, 10, 8).fill(mid);
    graphics.rect(x - 7, y - 24, 11, 10).fill(highlight);
    graphics.rect(x + 2, y - 19, 11, 9).fill(mid);
    graphics.rect(x + 7, y - 13, 9, 6).fill(shadow);
    graphics.rect(x - 5, y - 9, 10, 5).fill(mid);
    graphics.rect(x - 9, y - 18, 4, 3).fill(palette.paperLight);
    graphics.rect(x + 1, y - 24, 4, 3).fill(highlight);
    graphics.rect(x + 8, y - 16, 3, 2).fill(mid);
  }
  graphics.rect(x - 1, y + 2, 9, 2).fill(palette.grassShadow);
}

function drawShrine(graphics: Graphics, x: number, y: number): void {
  graphics.rect(x - 19, y - 2, 38, 5).fill(palette.stoneDark);
  graphics.rect(x - 17, y - 4, 34, 3).fill(palette.stoneLight);
  graphics.rect(x - 13, y - 25, 26, 22).fill(palette.paper);
  graphics.rect(x - 13, y - 25, 3, 22).fill(palette.paperShadow);
  graphics.rect(x + 10, y - 25, 3, 22).fill(palette.paperShadow);
  graphics.rect(x - 3, y - 19, 6, 16).fill(palette.woodDark);
  graphics.rect(x - 2, y - 17, 4, 13).fill(palette.red);
  graphics.rect(x - 16, y - 29, 32, 5).fill(palette.roofDark);
  graphics.rect(x - 13, y - 32, 26, 3).fill(palette.roof);
  graphics.rect(x - 10, y - 35, 20, 3).fill(palette.roofDark);
  graphics.rect(x - 20, y - 28, 5, 3).fill(palette.redDark);
  graphics.rect(x + 15, y - 28, 5, 3).fill(palette.redDark);
  graphics.rect(x - 17, y - 3, 34, 2).fill(palette.wood);
  graphics.rect(x - 7, y - 1, 14, 4).fill(palette.woodDark);
  graphics.rect(x - 5, y - 1, 10, 2).fill(palette.woodLight);
}

function drawTorii(graphics: Graphics, x: number, y: number): void {
  graphics.rect(x - 12, y - 20, 3, 20).fill(palette.redDark);
  graphics.rect(x + 9, y - 20, 3, 20).fill(palette.redDark);
  graphics.rect(x - 17, y - 23, 34, 4).fill(palette.redDark);
  graphics.rect(x - 19, y - 25, 38, 3).fill(palette.red);
  graphics.rect(x - 13, y - 17, 26, 3).fill(palette.red);
  graphics.rect(x - 10, y - 14, 2, 2).fill(palette.paperLight);
  graphics.rect(x + 8, y - 14, 2, 2).fill(palette.paperLight);
  graphics.rect(x - 15, y, 32, 2).fill(palette.grassShadow);
}

function drawBridge(graphics: Graphics, x: number, y: number): void {
  graphics.rect(x - 19, y - 3, 38, 8).fill(palette.woodDark);
  graphics.rect(x - 17, y - 4, 34, 4).fill(palette.woodLight);
  graphics.rect(x - 16, y - 1, 32, 2).fill(palette.wood);
  graphics.rect(x - 18, y - 9, 3, 7).fill(palette.woodDark);
  graphics.rect(x + 15, y - 9, 3, 7).fill(palette.woodDark);
  graphics.rect(x - 19, y - 10, 38, 2).fill(palette.wood);
  for (let plank = -12; plank <= 12; plank += 8) {
    graphics.rect(x + plank, y - 3, 1, 5).fill(palette.woodDark);
  }
}

function drawFarmhouse(graphics: Graphics, x: number, y: number): void {
  graphics.rect(x - 18, y - 3, 36, 5).fill(palette.stoneDark);
  graphics.rect(x - 15, y - 21, 30, 19).fill(palette.paper);
  graphics.rect(x - 15, y - 21, 4, 19).fill(palette.paperShadow);
  graphics.rect(x + 11, y - 21, 4, 19).fill(palette.paperShadow);
  graphics.rect(x - 4, y - 14, 8, 12).fill(palette.woodDark);
  graphics.rect(x - 3, y - 12, 6, 10).fill(palette.wood);
  graphics.rect(x - 12, y - 16, 4, 4).fill(palette.oceanMid);
  graphics.rect(x + 8, y - 16, 4, 4).fill(palette.oceanMid);
  graphics.rect(x - 22, y - 25, 44, 6).fill(palette.roofDark);
  graphics.rect(x - 18, y - 29, 36, 4).fill(palette.roof);
  graphics.rect(x - 14, y - 32, 28, 3).fill(palette.roofDark);
  graphics.rect(x - 25, y - 22, 5, 3).fill(palette.woodDark);
  graphics.rect(x + 20, y - 22, 5, 3).fill(palette.woodDark);
}

function drawWindmill(graphics: Graphics, x: number, y: number): void {
  graphics.rect(x - 3, y - 21, 6, 23).fill(palette.wood);
  graphics.rect(x - 1, y - 19, 2, 18).fill(palette.paper);
  graphics.rect(x - 17, y - 24, 34, 3).fill(palette.woodDark);
  graphics.rect(x - 15, y - 26, 30, 2).fill(palette.wood);
  graphics.rect(x - 2, y - 43, 4, 42).fill(palette.paperLight);
  graphics.rect(x - 1, y - 45, 2, 4).fill(palette.woodDark);
  graphics.rect(x - 3, y - 65, 6, 18).fill(palette.paperLight);
  graphics.rect(x - 22, y - 44, 19, 6).fill(palette.paperLight);
  graphics.rect(x + 3, y - 44, 19, 6).fill(palette.paperLight);
  graphics.rect(x - 1, y - 42, 2, 3).fill(palette.woodDark);
}


type GridTile = { col: number; row: number };

const protectedAreas = [
  { left: 248, top: 101, right: 289, bottom: 140 },
  { left: 445, top: 157, right: 486, bottom: 194 },
  { left: 318, top: 116, right: 364, bottom: 160 },
  { left: 273, top: 165, right: 315, bottom: 199 },
  { left: 346, top: 157, right: 390, bottom: 184 },
  { left: 393, top: 172, right: 449, bottom: 213 },
  { left: 436, top: 98, right: 493, bottom: 174 },
  { left: 294, top: 187, right: 383, bottom: 231 }
];

function tileAtWorld(x: number, y: number): GridTile | null {
  let best: GridTile | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;

  for (let row = 0; row < GRID_ROWS; row += 1) {
    for (let col = 0; col < GRID_COLUMNS; col += 1) {
      if (!isIsland(col, row)) continue;
      const center = tilePoint(col, row, elevationAt(col, row));
      const distance = Math.abs(x - center.x) / TILE_HALF_WIDTH +
        Math.abs(y - center.y) / TILE_HALF_HEIGHT;
      if (distance < bestDistance) {
        bestDistance = distance;
        best = { col, row };
      }
    }
  }

  return bestDistance <= 1.15 ? best : null;
}

function footprintsOverlap(
  a: GridTile,
  aType: DecorationType,
  b: GridTile,
  bType: DecorationType
): boolean {
  const aSize = getDecorationDefinition(aType).footprint;
  const bSize = getDecorationDefinition(bType).footprint;
  return a.col < b.col + bSize.width &&
    a.col + aSize.width > b.col &&
    a.row < b.row + bSize.height &&
    a.row + aSize.height > b.row;
}

function canPlaceDecoration(
  type: DecorationType,
  col: number,
  row: number,
  decorations: PlacedDecoration[],
  ignoredId?: string
): boolean {
  const footprint = getDecorationDefinition(type).footprint;
  let footprintElevation: number | null = null;

  for (let rowOffset = 0; rowOffset < footprint.height; rowOffset += 1) {
    for (let colOffset = 0; colOffset < footprint.width; colOffset += 1) {
      const tileCol = col + colOffset;
      const tileRow = row + rowOffset;
      if (
        tileCol < 0 || tileCol >= GRID_COLUMNS ||
        tileRow < 0 || tileRow >= GRID_ROWS ||
        !isIsland(tileCol, tileRow) ||
        isPaddy(tileCol, tileRow) ||
        isKoiPond(tileCol, tileRow) ||
        isStream(tileCol, tileRow)
      ) return false;

      const shore = !isIsland(tileCol - 1, tileRow) ||
        !isIsland(tileCol + 1, tileRow) ||
        !isIsland(tileCol, tileRow - 1) ||
        !isIsland(tileCol, tileRow + 1);
      if (shore) return false;

      const elevation = elevationAt(tileCol, tileRow);
      if (footprintElevation !== null && elevation !== footprintElevation) return false;
      footprintElevation = elevation;

      const center = tilePoint(tileCol, tileRow, elevation);
      if (protectedAreas.some((area) =>
        center.x >= area.left && center.x <= area.right &&
        center.y >= area.top && center.y <= area.bottom
      )) return false;
    }
  }

  const candidate = { col, row };
  return !decorations.some((item) =>
    item.id !== ignoredId &&
    footprintsOverlap(candidate, type, { col: item.col, row: item.row }, item.type)
  );
}

function decorationAtPoint(
  x: number,
  y: number,
  decorations: PlacedDecoration[]
): PlacedDecoration | null {
  for (let index = decorations.length - 1; index >= 0; index -= 1) {
    const item = decorations[index];
    const footprint = getDecorationDefinition(item.type).footprint;
    const center = tilePoint(item.col, item.row, elevationAt(item.col, item.row));
    const left = center.x - 9;
    const right = center.x + footprint.width * 16 + 5;
    if (x >= left && x <= right && y >= center.y - 25 && y <= center.y + 7) {
      return item;
    }
  }
  return null;
}

function drawDecoration(
  graphics: Graphics,
  type: DecorationType,
  x: number,
  y: number,
  alpha = 1,
  selected = false,
  valid = true
): void {
  const fill = (color: number) => ({ color, alpha });
  graphics
    .poly([x, y + 1, x + 7, y + 4, x, y + 7, x - 7, y + 4])
    .fill(fill(0x294c43));

  if (type === "stone_lantern") {
    graphics.rect(x - 4, y - 1, 8, 3).fill(fill(palette.stoneDark));
    graphics.rect(x - 3, y - 4, 6, 4).fill(fill(palette.stone));
    graphics.rect(x - 2, y - 12, 4, 8).fill(fill(palette.stoneLight));
    graphics.rect(x - 5, y - 16, 10, 3).fill(fill(palette.stoneDark));
    graphics.rect(x - 4, y - 18, 8, 2).fill(fill(palette.stoneLight));
    graphics.rect(x - 2, y - 15, 4, 5).fill(fill(palette.paperLight));
    graphics.rect(x - 1, y - 14, 2, 3).fill(fill(0xe3bd79));
  } else if (type === "flower_patch") {
    const flowers = [-4, 0, 4];
    for (let index = 0; index < flowers.length; index += 1) {
      const offset = flowers[index];
      const top = y - 5 - (index % 2) * 2;
      graphics.rect(x + offset, top + 2, 1, 5).fill(fill(palette.grassDark));
      graphics.rect(x + offset - 2, top, 2, 2).fill(fill(index === 1 ? palette.sakuraLight : palette.redLight));
      graphics.rect(x + offset + 1, top, 2, 2).fill(fill(index === 1 ? palette.sakura : palette.paperLight));
      graphics.rect(x + offset - 1, top - 1, 2, 2).fill(fill(palette.paperLight));
      graphics.rect(x + offset, top, 1, 1).fill(fill(palette.sandLight));
    }
    graphics.rect(x - 6, y + 1, 12, 2).fill(fill(palette.grassShadow));
  } else if (type === "bamboo_cluster") {
    graphics.rect(x - 5, y - 16, 2, 17).fill(fill(palette.grassDark));
    graphics.rect(x - 1, y - 19, 2, 20).fill(fill(0x567f52));
    graphics.rect(x + 3, y - 14, 2, 15).fill(fill(palette.leaf));
    graphics.rect(x - 6, y - 12, 4, 1).fill(fill(palette.leafLight));
    graphics.rect(x - 3, y - 16, 4, 1).fill(fill(palette.leafLight));
    graphics.rect(x + 1, y - 10, 4, 1).fill(fill(palette.leafLight));
    graphics.rect(x - 8, y - 17, 4, 2).fill(fill(palette.leaf));
    graphics.rect(x + 2, y - 21, 5, 2).fill(fill(palette.leafLight));
    graphics.rect(x + 3, y - 13, 4, 2).fill(fill(palette.leaf));
    graphics.rect(x - 5, y + 1, 11, 2).fill(fill(palette.grassShadow));
  } else if (type === "garden_rock") {
    graphics.rect(x - 7, y - 3, 4, 3).fill(fill(palette.stoneDark));
    graphics.rect(x - 5, y - 6, 8, 6).fill(fill(palette.stone));
    graphics.rect(x - 1, y - 8, 5, 7).fill(fill(palette.stoneLight));
    graphics.rect(x + 3, y - 4, 4, 4).fill(fill(palette.stoneDark));
    graphics.rect(x - 3, y - 5, 3, 2).fill(fill(palette.paperLight));
  } else if (type === "wooden_bench") {
    graphics.rect(x - 7, y - 7, 22, 3).fill(fill(palette.woodDark));
    graphics.rect(x - 6, y - 8, 20, 2).fill(fill(palette.woodLight));
    graphics.rect(x - 5, y - 4, 2, 5).fill(fill(palette.woodDark));
    graphics.rect(x + 9, y - 4, 2, 5).fill(fill(palette.woodDark));
    graphics.rect(x - 7, y - 12, 3, 7).fill(fill(palette.wood));
    graphics.rect(x + 10, y - 12, 3, 7).fill(fill(palette.wood));
    graphics.rect(x - 7, y - 12, 20, 2).fill(fill(palette.woodLight));
  } else if (type === "wood_fence") {
    graphics.rect(x - 6, y - 12, 3, 14).fill(fill(palette.woodDark));
    graphics.rect(x + 4, y - 12, 3, 14).fill(fill(palette.woodDark));
    graphics.rect(x - 7, y - 10, 14, 2).fill(fill(palette.woodLight));
    graphics.rect(x - 7, y - 5, 14, 2).fill(fill(palette.wood));
    graphics.rect(x - 5, y - 13, 2, 2).fill(fill(palette.paperLight));
    graphics.rect(x + 5, y - 13, 2, 2).fill(fill(palette.paperLight));
  }

  if (selected || !valid) {
    graphics
      .poly([x, y - 1, x + 9, y + 4, x, y + 9, x - 9, y + 4])
      .stroke({ color: valid ? palette.sandLight : palette.redLight, width: 1, alpha });
  }
}

export function drawDecorationPreview(
  graphics: Graphics,
  type: DecorationType,
  x: number,
  y: number
): void {
  drawDecoration(graphics, type, x, y);
}

function drawWorld(season: IslandSeason): Container {
  const world = new Container();
  const ground = new Graphics();
  ground.rect(0, 0, ART_WIDTH, ART_HEIGHT).fill(palette.oceanDeep);
  ground.rect(0, 0, ART_WIDTH, 32).fill(palette.oceanMid);
  drawOceanSurface(ground);
  world.addChild(ground);

  const terrain = new Graphics();
  drawTerrain(terrain, season);
  world.addChild(terrain);

  const props = new Graphics();
  drawPath(props);
  drawBridge(props, 368, 174);
  drawTorii(props, 294, 194);
  drawSakura(props, 269, 132, season);
  drawSakura(props, 464, 188, season);
  drawShrine(props, 341, 155);
  drawFarmhouse(props, 420, 208);
  drawWindmill(props, 464, 168);

  props.rect(249, 151, 5, 2).fill(palette.leaf);
  props.rect(251, 149, 3, 2).fill(palette.leafLight);
  props.rect(378, 174, 5, 2).fill(palette.leaf);
  props.rect(380, 172, 3, 2).fill(palette.leafLight);
  props.rect(224, 179, 3, 2).fill(palette.grassLight);
  props.rect(399, 139, 3, 2).fill(palette.grassLight);
  props.rect(326, 245, 3, 2).fill(palette.grassLight);
  props.rect(339, 249, 3, 2).fill(palette.leaf);
  world.addChild(props);


  return world;
}

function gradeFor(season: IslandSeason, phase: DayPhase): number {
  const grades: Record<IslandSeason, Record<DayPhase, number>> = {
    spring: { dawn: 0xf4dfc4, noon: 0xffffff, dusk: 0xe7bda2, night: 0x93a5bd },
    summer: { dawn: 0xe9e0c0, noon: 0xfff7d9, dusk: 0xdba786, night: 0x7e93aa },
    autumn: { dawn: 0xe6c5a2, noon: 0xf2dfb6, dusk: 0xc88d73, night: 0x8490a7 },
    winter: { dawn: 0xd3d6d0, noon: 0xe5e9df, dusk: 0xb8a9a6, night: 0x798ba4 }
  };
  return grades[season][phase];
}

export function createIslandScene(app: Application): IslandScene {
  const materialMaps = createTerrainMaterialMaps();
  const texture = RenderTexture.create({
    width: ART_WIDTH,
    height: ART_HEIGHT,
    resolution: 1
  });
  texture.source.scaleMode = "nearest";
  let currentSeason: IslandSeason = "spring";

  const renderWorld = (season: IslandSeason): void => {
    const world = drawWorld(season);
    app.renderer.render({ container: world, target: texture, clear: true });
    world.destroy({ children: true });
  };
  renderWorld(currentSeason);

  const sprite = new Sprite(texture);
  sprite.texture.source.scaleMode = "nearest";
  sprite.eventMode = "none";
  const pixelPbr = createPixelPbrLighting(
    materialMaps.normal,
    materialMaps.material,
    ART_WIDTH,
    ART_HEIGHT
  );
  sprite.filters = [pixelPbr.filter];
  app.stage.addChild(sprite);

  const decorationLayer = new Graphics();
  decorationLayer.eventMode = "none";
  app.stage.addChild(decorationLayer);

  const motion = new Graphics();
  motion.eventMode = "none";
  app.stage.addChild(motion);

  let zoom = 2;
  let cameraX = 0;
  let cameraY = 0;
  let wind = 2;
  let frame = 0;
  let hasMoved = false;
  let dragPoint: Point | null = null;
  let pointerTile: GridTile | null = null;
  let draggingDecorationId: string | null = null;
  let dragOffset: GridTile = { col: 0, row: 0 };
  let dragCandidate: GridTile | null = null;

  const renderDecorations = (): void => {
    decorationLayer.clear();
    const state = useIslandStore.getState();
    const sorted = [...state.placedDecorations].sort((a, b) =>
      tilePoint(a.col, a.row, elevationAt(a.col, a.row)).y -
      tilePoint(b.col, b.row, elevationAt(b.col, b.row)).y
    );

    for (const item of sorted) {
      const center = tilePoint(item.col, item.row, elevationAt(item.col, item.row));
      drawDecoration(
        decorationLayer,
        item.type,
        center.x,
        center.y,
        1,
        item.id === state.selectedDecorationId
      );
    }

    if (state.activeDecorationType && pointerTile) {
      const center = tilePoint(
        pointerTile.col,
        pointerTile.row,
        elevationAt(pointerTile.col, pointerTile.row)
      );
      const valid = canPlaceDecoration(
        state.activeDecorationType,
        pointerTile.col,
        pointerTile.row,
        state.placedDecorations
      );
      drawDecoration(decorationLayer, state.activeDecorationType, center.x, center.y, 0.58, false, valid);
    } else if (draggingDecorationId && dragCandidate) {
      const item = state.placedDecorations.find((entry) => entry.id === draggingDecorationId);
      if (item) {
        const center = tilePoint(
          dragCandidate.col,
          dragCandidate.row,
          elevationAt(dragCandidate.col, dragCandidate.row)
        );
        const valid = canPlaceDecoration(
          item.type,
          dragCandidate.col,
          dragCandidate.row,
          state.placedDecorations,
          item.id
        );
        drawDecoration(decorationLayer, item.type, center.x, center.y, 0.68, false, valid);
      }
    }
  };

  const sync = (): void => {
    sprite.position.set(Math.round(cameraX), Math.round(cameraY));
    sprite.scale.set(zoom);
    decorationLayer.position.set(Math.round(cameraX), Math.round(cameraY));
    decorationLayer.scale.set(zoom);
    motion.position.set(Math.round(cameraX), Math.round(cameraY));
    motion.scale.set(zoom);
  };

  const center = (): void => {
    cameraX = Math.round((app.screen.width - ART_WIDTH * zoom) / 2);
    cameraY = Math.round((app.screen.height - ART_HEIGHT * zoom) / 2);
    sync();
  };

  center();

  const drawMotion = (): void => {
    motion.clear();

    const sway = wind === 0 ? 0 : Math.floor(frame / 5) % (wind + 1);
    const grassTufts = [
      [242, 167], [254, 183], [277, 172], [362, 181], [390, 164],
      [409, 178], [311, 219], [334, 224], [225, 192], [459, 207], [472, 219]
    ];

    for (let index = 0; index < grassTufts.length; index += 1) {
      const [x, y] = grassTufts[index];
      const lean = ((index + sway) % 3) - 1;
      motion.rect(x, y, 1, 3).fill(palette.grassLight);
      motion.rect(x + lean, y - 1, 1, 2).fill(palette.leafLight);
      motion.rect(x + lean * 2, y - 2, 1, 1).fill(palette.grassLight);
    }

    if (wind > 0) {
      for (let index = 0; index < 7; index += 1) {
        const phase = frame + index * 13;
        const x = 266 + ((phase * wind) % 186);
        const y = 82 + ((index * 19 + Math.floor(frame / 3)) % 128);
        const petal = currentSeason === "autumn" ? palette.autumnLeaf :
          currentSeason === "winter" ? palette.snow : palette.sakuraLight;
        motion.rect(x, y, 2, 1).fill(petal);
        motion.rect(x + 1, y - 1, 1, 1).fill(palette.paperLight);
      }
    }

    for (let index = 0; index < 4; index += 1) {
      const x = 430 + ((frame * (index + 1)) % 34);
      const y = 147 + index * 5 + (Math.floor(frame / 4) % 2);
      motion.rect(x, y, 3, 1).fill(palette.oceanLight);
    }

    const fishX = 430 + ((frame * 2) % 34);
    const fishY = 151 + (Math.floor(frame / 8) % 5);
    motion.rect(fishX, fishY, 4, 2).fill(palette.koi);
    motion.rect(fishX - 2, fishY, 2, 1).fill(palette.redLight);
    motion.rect(fishX + 3, fishY, 1, 1).fill(palette.woodDark);

    const butterflyX = 332 + ((frame * 3) % 76);
    const butterflyY = 206 + (Math.floor(frame / 6) % 9);
    motion.rect(butterflyX - 2, butterflyY, 2, 1).fill(palette.sakuraLight);
    motion.rect(butterflyX + 1, butterflyY, 2, 1).fill(palette.sakuraLight);
    motion.rect(butterflyX, butterflyY, 1, 2).fill(palette.woodDark);

    const birdX = 405 + ((frame * 2) % 72);
    const birdY = 65 + (Math.floor(frame / 9) % 10);
    motion.rect(birdX, birdY, 2, 1).fill(palette.bird);
    motion.rect(birdX + 3, birdY - 1, 2, 1).fill(palette.bird);

    const cloudX = 180 + (Math.floor(frame / 2) % 220);
    motion.rect(cloudX, 48, 15, 1).fill({ color: palette.paperLight, alpha: 0.2 });
    motion.rect(cloudX + 4, 46, 8, 1).fill({ color: palette.paperLight, alpha: 0.2 });
  };

  return {
    sprite,
    get zoom() {
      return zoom;
    },
    panBy(dx, dy) {
      hasMoved = true;
      cameraX = Math.round(cameraX + dx);
      cameraY = Math.round(cameraY + dy);
      sync();
    },
    zoomAt(nextZoom, anchorX, anchorY) {
      const bounded = Math.max(2, Math.min(5, Math.round(nextZoom)));
      if (bounded === zoom) return;
      const ratio = bounded / zoom;
      cameraX = Math.round(anchorX - (anchorX - cameraX) * ratio);
      cameraY = Math.round(anchorY - (anchorY - cameraY) * ratio);
      zoom = bounded;
      sync();
    },
    zoomTo(nextZoom) {
      const bounded = Math.max(2, Math.min(5, Math.round(nextZoom)));
      if (bounded === zoom) return;
      const anchorX = app.screen.width / 2;
      const anchorY = app.screen.height / 2;
      const ratio = bounded / zoom;
      cameraX = Math.round(anchorX - (anchorX - cameraX) * ratio);
      cameraY = Math.round(anchorY - (anchorY - cameraY) * ratio);
      zoom = bounded;
      sync();
    },
    resize() {
      if (!hasMoved) center();
    },
    applyGrade(season, phase) {
      if (season !== currentSeason) {
        currentSeason = season;
        renderWorld(currentSeason);
      }
      pixelPbr.applyPhase(phase);
      sprite.tint = gradeFor(season, phase);
    },
    destroy() {
      sprite.filters = null;
      pixelPbr.destroy();
    },
    setWind(value) {
      wind = Math.max(0, Math.min(3, Math.round(value)));
      drawMotion();
    },
    tick() {
      frame += 1;
      if (frame % 5 === 0) drawMotion();
    },
    renderDecorations,

    onPointerDown(event) {
      const worldX = (event.global.x - cameraX) / zoom;
      const worldY = (event.global.y - cameraY) / zoom;
      const tile = tileAtWorld(worldX, worldY);
      pointerTile = tile;
      const state = useIslandStore.getState();

      if (state.activeDecorationType) {
        if (tile && canPlaceDecoration(
          state.activeDecorationType,
          tile.col,
          tile.row,
          state.placedDecorations
        )) {
          state.addDecoration(state.activeDecorationType, tile.col, tile.row);
        } else {
          state.setPlacementNotice("Choose a clear grass tile away from paths and buildings.");
        }
        renderDecorations();
        return;
      }

      const picked = decorationAtPoint(worldX, worldY, state.placedDecorations);
      if (picked) {
        state.selectPlacedDecoration(picked.id);
        draggingDecorationId = picked.id;
        const anchorTile = tile ?? { col: picked.col, row: picked.row };
        dragOffset = {
          col: anchorTile.col - picked.col,
          row: anchorTile.row - picked.row
        };
        dragCandidate = { col: picked.col, row: picked.row };
        renderDecorations();
        return;
      }

      state.selectPlacedDecoration(null);
      dragPoint = { x: event.global.x, y: event.global.y };
      renderDecorations();
    },
    onPointerMove(event) {
      const activeTool = useIslandStore.getState().activeDecorationType;
      if (draggingDecorationId || activeTool) {
        const worldX = (event.global.x - cameraX) / zoom;
        const worldY = (event.global.y - cameraY) / zoom;
        const tile = tileAtWorld(worldX, worldY);

        if (draggingDecorationId) {
          dragCandidate = tile
            ? { col: tile.col - dragOffset.col, row: tile.row - dragOffset.row }
            : null;
        } else {
          pointerTile = tile;
        }
        renderDecorations();
        return;
      }

      if (!dragPoint) return;
      const next = { x: event.global.x, y: event.global.y };
      const dx = Math.round(next.x - dragPoint.x);
      const dy = Math.round(next.y - dragPoint.y);
      if (dx !== 0 || dy !== 0) {
        this.panBy(dx, dy);
        dragPoint = next;
      }
    },
    onPointerUp() {
      const state = useIslandStore.getState();
      if (draggingDecorationId && dragCandidate) {
        const item = state.placedDecorations.find((entry) => entry.id === draggingDecorationId);
        if (item && (dragCandidate.col !== item.col || dragCandidate.row !== item.row)) {
          if (canPlaceDecoration(
            item.type,
            dragCandidate.col,
            dragCandidate.row,
            state.placedDecorations,
            item.id
          )) {
            state.moveDecoration(item.id, dragCandidate.col, dragCandidate.row);
          } else {
            state.setPlacementNotice("That spot is occupied or cannot be built on.");
          }
        }
      }
      draggingDecorationId = null;
      dragCandidate = null;
      dragPoint = null;
      pointerTile = null;
      renderDecorations();
    }
  };
}
