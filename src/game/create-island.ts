import {
  Application,
  Container,
  Graphics,
  RenderTexture,
  Sprite
} from "pixi.js";
import type { Application, FederatedPointerEvent } from "pixi.js";
import type { DayPhase, IslandSeason } from "./store";

const ART_WIDTH = 512;
const ART_HEIGHT = 320;
const TILE_HALF_WIDTH = 8;
const TILE_HALF_HEIGHT = 4;
const MAP_CENTER_X = 256;
const MAP_TOP = 40;
const GRID_SIZE = 24;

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
  koi: 0xf1d7b2
};

const bayer4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5]
];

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
  tick: () => void;
  onPointerDown: (event: FederatedPointerEvent) => void;
  onPointerMove: (event: FederatedPointerEvent) => void;
  onPointerUp: () => void;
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

function addDiamond(
  graphics: Graphics,
  center: Point,
  color: number,
  outline: number
): void {
  graphics
    .poly([
      center.x, center.y - TILE_HALF_HEIGHT,
      center.x + TILE_HALF_WIDTH, center.y,
      center.x, center.y + TILE_HALF_HEIGHT,
      center.x - TILE_HALF_WIDTH, center.y
    ])
    .fill(color)
    .stroke({ color: outline, width: 1 });
}

function addPixel(graphics: Graphics, x: number, y: number, color: number): void {
  graphics.rect(Math.round(x), Math.round(y), 1, 1).fill(color);
}

function isIsland(col: number, row: number): boolean {
  const dx = (col - 11.5) / 10.2;
  const dy = (row - 11.5) / 9.1;
  const edge = 1.02 + (seededNoise(col, row) - 0.5) * 0.16;
  return dx * dx + dy * dy < edge;
}

function elevationAt(col: number, row: number): number {
  if (!isIsland(col, row)) return 0;
  const terrace = col >= 8 && col <= 17 && row >= 8 && row <= 15;
  const terraceCut = (col === 8 && row < 10) || (col === 17 && row > 13);
  return terrace && !terraceCut ? 1 : 0;
}

function isPaddy(col: number, row: number): boolean {
  return col >= 4 && col <= 7 && row >= 14 && row <= 17;
}

function isKoiPond(col: number, row: number): boolean {
  const dx = col - 16.5;
  const dy = row - 6.5;
  return dx * dx / 4.8 + dy * dy / 3.2 < 1.1;
}

function drawCliffFace(graphics: Graphics, center: Point, variant: number): void {
  const faceColor = variant % 2 === 0 ? palette.earth : palette.earthDark;
  graphics
    .poly([
      center.x - 8, center.y,
      center.x, center.y + 4,
      center.x, center.y + 12,
      center.x - 8, center.y + 8
    ])
    .fill(faceColor)
    .stroke({ color: palette.earthDark, width: 1 });
  graphics
    .poly([
      center.x, center.y + 4,
      center.x + 8, center.y,
      center.x + 8, center.y + 8,
      center.x, center.y + 12
    ])
    .fill(variant % 2 === 0 ? palette.earthLight : palette.earth)
    .stroke({ color: palette.earthDark, width: 1 });
  graphics.rect(center.x - 2, center.y + 8, 3, 1).fill(palette.earthDark);
}

function addDitherPatch(graphics: Graphics, center: Point, seed: number): void {
  for (let y = 0; y < 4; y += 1) {
    for (let x = 0; x < 4; x += 1) {
      const threshold = bayer4[(y + seed) % 4][(x + seed * 3) % 4];
      if (threshold < 5 && (x + y + seed) % 2 === 0) {
        addPixel(
          graphics,
          center.x - 5 + x * 2,
          center.y - 1 + y,
          palette.sandLight
        );
      }
    }
  }
}

function drawTerrain(graphics: Graphics): void {
  for (let diagonal = 0; diagonal <= (GRID_SIZE - 1) * 2; diagonal += 1) {
    for (let col = 0; col < GRID_SIZE; col += 1) {
      const row = diagonal - col;
      if (row < 0 || row >= GRID_SIZE) continue;

      const waterCenter = tilePoint(col, row);
      const waterTone = seededNoise(col + 12, row + 9) > 0.52
        ? palette.oceanMid
        : palette.oceanDeep;
      addDiamond(graphics, waterCenter, waterTone, palette.oceanDeep);

      if (!isIsland(col, row)) continue;

      const elevation = elevationAt(col, row);
      const top = tilePoint(col, row, elevation);
      const shore = [
        !isIsland(col - 1, row),
        !isIsland(col + 1, row),
        !isIsland(col, row - 1),
        !isIsland(col, row + 1)
      ].some(Boolean);

      if (
        elevation > elevationAt(col, row + 1) ||
        elevation > elevationAt(col + 1, row)
      ) {
        drawCliffFace(graphics, top, col + row);
      }

      let color = palette.grass;
      let outline = palette.grassShadow;

      if (shore) {
        color = palette.sand;
        outline = palette.sandShadow;
      } else if (isPaddy(col, row)) {
        color = palette.oceanLight;
        outline = palette.grassShadow;
      } else if (isKoiPond(col, row)) {
        color = palette.oceanMid;
        outline = palette.oceanDeep;
      } else {
        const variation = seededNoise(col * 2, row * 3);
        color = variation > 0.72
          ? palette.grassLight
          : variation < 0.2
            ? palette.grassDark
            : palette.grass;
      }

      addDiamond(graphics, top, color, outline);

      if (shore && (col + row) % 2 === 0) {
        addPixel(graphics, top.x - 3, top.y - 1, palette.foam);
        addPixel(graphics, top.x - 2, top.y - 1, palette.foam);
        addPixel(graphics, top.x + 3, top.y + 1, palette.oceanLight);
      }

      if (shore && seededNoise(col + 60, row + 60) > 0.55) {
        addDitherPatch(graphics, top, col + row);
      }

      if (isPaddy(col, row)) {
        addPixel(graphics, top.x - 3, top.y - 1, palette.grassLight);
        addPixel(graphics, top.x + 2, top.y + 1, palette.grassLight);
      }

      if (isKoiPond(col, row) && (col + row) % 3 === 0) {
        addPixel(graphics, top.x - 2, top.y - 1, palette.foam);
        addPixel(graphics, top.x + 2, top.y, palette.oceanLight);
      }
    }
  }
}

function drawPath(graphics: Graphics): void {
  const stones = [
    [236, 190], [244, 194], [252, 198], [260, 202], [268, 206],
    [276, 210], [284, 214], [292, 218]
  ];
  for (const [x, y] of stones) {
    graphics.rect(x, y, 5, 2).fill(palette.stoneDark);
    graphics.rect(x, y, 4, 1).fill(palette.stoneLight);
  }
}

function drawSakura(graphics: Graphics, x: number, y: number): void {
  graphics.rect(x - 2, y - 16, 5, 20).fill(palette.woodDark);
  graphics.rect(x - 1, y - 17, 3, 17).fill(palette.wood);
  graphics.rect(x - 10, y - 13, 7, 5).fill(palette.sakuraDark);
  graphics.rect(x - 14, y - 18, 10, 8).fill(palette.sakura);
  graphics.rect(x - 7, y - 24, 11, 10).fill(palette.sakuraLight);
  graphics.rect(x + 2, y - 19, 11, 9).fill(palette.sakura);
  graphics.rect(x + 7, y - 13, 9, 6).fill(palette.sakuraDark);
  graphics.rect(x - 5, y - 9, 10, 5).fill(palette.sakura);
  graphics.rect(x - 9, y - 18, 4, 3).fill(palette.paperLight);
  graphics.rect(x + 1, y - 24, 4, 3).fill(palette.paperLight);
  graphics.rect(x + 8, y - 16, 3, 2).fill(palette.sakuraLight);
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

function drawWorld(): Container {
  const world = new Container();
  const ground = new Graphics();
  ground.rect(0, 0, ART_WIDTH, ART_HEIGHT).fill(0x77aaa0);
  ground.rect(0, 0, ART_WIDTH, 32).fill(0x82b6a8);
  world.addChild(ground);

  const terrain = new Graphics();
  drawTerrain(terrain);
  world.addChild(terrain);

  const props = new Graphics();
  drawPath(props);
  drawTorii(props, 230, 194);
  drawSakura(props, 205, 132);
  drawShrine(props, 277, 155);

  props.rect(185, 151, 4, 2).fill(palette.leaf);
  props.rect(187, 149, 3, 2).fill(palette.leafLight);
  props.rect(314, 174, 5, 2).fill(palette.leaf);
  props.rect(316, 172, 3, 2).fill(palette.leafLight);
  props.rect(160, 179, 3, 2).fill(palette.grassLight);
  props.rect(335, 139, 3, 2).fill(palette.grassLight);
  world.addChild(props);

  const cloudShadow = new Graphics();
  for (let y = 54; y < 190; y += 4) {
    for (let x = 136; x < 375; x += 4) {
      const sample = bayer4[Math.floor(y / 4) % 4][Math.floor(x / 4) % 4];
      const inShadow = x > 150 + (y - 54) * 0.18 &&
        x < 310 + (y - 54) * 0.22 &&
        y < 160;
      if (inShadow && sample < 4) {
        cloudShadow.rect(x, y, 1, 1).fill({ color: palette.grassShadow, alpha: 0.24 });
      }
    }
  }
  world.addChild(cloudShadow);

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
  const texture = RenderTexture.create({
    width: ART_WIDTH,
    height: ART_HEIGHT,
    resolution: 1
  });
  texture.source.scaleMode = "nearest";

  const world = drawWorld();
  app.renderer.render({ container: world, target: texture, clear: true });
  world.destroy({ children: true });

  const sprite = new Sprite(texture);
  sprite.texture.source.scaleMode = "nearest";
  sprite.eventMode = "none";
  app.stage.addChild(sprite);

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

  const sync = (): void => {
    sprite.position.set(Math.round(cameraX), Math.round(cameraY));
    sprite.scale.set(zoom);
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
      [178, 167], [190, 183], [213, 172], [298, 181], [326, 164],
      [345, 178], [247, 219], [270, 224], [161, 192]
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
        const x = 202 + ((phase * wind) % 134);
        const y = 82 + ((index * 19 + Math.floor(frame / 3)) % 75);
        motion.rect(x, y, 2, 1).fill(palette.sakuraLight);
        motion.rect(x + 1, y - 1, 1, 1).fill(palette.paperLight);
      }
    }

    for (let index = 0; index < 3; index += 1) {
      const x = 328 + ((frame * (index + 1)) % 26);
      const y = 92 + index * 8 + (Math.floor(frame / 4) % 2);
      motion.rect(x, y, 3, 1).fill(palette.oceanLight);
    }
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
      sprite.tint = gradeFor(season, phase);
    },
    setWind(value) {
      wind = Math.max(0, Math.min(3, Math.round(value)));
      drawMotion();
    },
    tick() {
      frame += 1;
      if (frame % 5 === 0) drawMotion();
    },
    onPointerDown(event) {
      dragPoint = { x: event.global.x, y: event.global.y };
    },
    onPointerMove(event) {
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
      dragPoint = null;
    }
  };
}
