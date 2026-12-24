export type DecorationCategory = "garden" | "nature" | "village";

export const ISLAND_GRID = { columns: 32, rows: 28 } as const;
export const MAX_DECORATIONS = 100;
export const MAX_SAVE_FILE_BYTES = 512 * 1024;

export const DECORATION_CATALOG = [
  {
    id: "stone_lantern",
    name: "Stone lantern",
    category: "village",
    glyph: "灯",
    footprint: { width: 1, height: 1 }
  },
  {
    id: "flower_patch",
    name: "Flower patch",
    category: "garden",
    glyph: "✿",
    footprint: { width: 1, height: 1 }
  },
  {
    id: "bamboo_cluster",
    name: "Bamboo",
    category: "nature",
    glyph: "竹",
    footprint: { width: 1, height: 1 }
  },
  {
    id: "garden_rock",
    name: "Garden rock",
    category: "nature",
    glyph: "◇",
    footprint: { width: 1, height: 1 }
  },
  {
    id: "wooden_bench",
    name: "Wooden bench",
    category: "village",
    glyph: "▤",
    footprint: { width: 2, height: 1 }
  },
  {
    id: "wood_fence",
    name: "Wood fence",
    category: "garden",
    glyph: "╫",
    footprint: { width: 1, height: 1 }
  }
] as const;

export type DecorationType = (typeof DECORATION_CATALOG)[number]["id"];

export interface PlacedDecoration {
  id: string;
  type: DecorationType;
  col: number;
  row: number;
}

export interface IslandDecorationSave {
  format: "komorebi-island";
  version: 1;
  grid: { columns: 32; rows: 28 };
  decorations: PlacedDecoration[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function getDecorationDefinition(type: DecorationType) {
  return DECORATION_CATALOG.find((item) => item.id === type)!;
}

export function isDecorationType(value: unknown): value is DecorationType {
  return DECORATION_CATALOG.some((item) => item.id === value);
}

function footprintsOverlap(a: PlacedDecoration, b: PlacedDecoration): boolean {
  const aSize = getDecorationDefinition(a.type).footprint;
  const bSize = getDecorationDefinition(b.type).footprint;
  return a.col < b.col + bSize.width &&
    a.col + aSize.width > b.col &&
    a.row < b.row + bSize.height &&
    a.row + aSize.height > b.row;
}

export function normalizePlacedDecorations(value: unknown): PlacedDecoration[] {
  if (!Array.isArray(value)) return [];

  const normalized: PlacedDecoration[] = [];
  const seenIds = new Set<string>();

  for (const entry of value) {
    if (!isRecord(entry)) continue;
    const { id, type, col, row } = entry;

    if (
      typeof id !== "string" ||
      id.length === 0 ||
      id.length > 80 ||
      seenIds.has(id) ||
      !isDecorationType(type) ||
      !Number.isInteger(col) ||
      !Number.isInteger(row)
    ) continue;

    const footprint = getDecorationDefinition(type).footprint;
    if (
      (col as number) < 0 ||
      (row as number) < 0 ||
      (col as number) + footprint.width > ISLAND_GRID.columns ||
      (row as number) + footprint.height > ISLAND_GRID.rows
    ) continue;

    const candidate: PlacedDecoration = {
      id,
      type,
      col: col as number,
      row: row as number
    };

    if (normalized.some((item) => footprintsOverlap(candidate, item))) continue;
    normalized.push(candidate);
    seenIds.add(id);

    if (normalized.length === MAX_DECORATIONS) break;
  }

  return normalized;
}

export function createIslandDecorationSave(
  decorations: PlacedDecoration[]
): IslandDecorationSave {
  return {
    format: "komorebi-island",
    version: 1,
    grid: ISLAND_GRID,
    decorations: decorations.map((item) => ({ ...item }))
  };
}

export function parseIslandDecorationSave(source: string): PlacedDecoration[] {
  let value: unknown;
  try {
    value = JSON.parse(source);
  } catch {
    throw new Error("The selected file is not valid JSON.");
  }

  if (!isRecord(value) || value.format !== "komorebi-island") {
    throw new Error("This file is not a Komorebi Island save.");
  }
  if (value.version !== 1) {
    throw new Error("This save uses an unsupported version.");
  }
  if (
    !isRecord(value.grid) ||
    value.grid.columns !== ISLAND_GRID.columns ||
    value.grid.rows !== ISLAND_GRID.rows
  ) {
    throw new Error("The save grid does not match this island.");
  }
  if (!Array.isArray(value.decorations)) {
    throw new Error("The save does not contain a decorations array.");
  }
  if (value.decorations.length > MAX_DECORATIONS) {
    throw new Error(`A save can contain at most ${MAX_DECORATIONS} decorations.`);
  }

  const decorations = normalizePlacedDecorations(value.decorations);
  if (decorations.length !== value.decorations.length) {
    throw new Error("The save contains invalid, duplicated, overlapping or out-of-bounds decorations.");
  }

  return decorations;
}
