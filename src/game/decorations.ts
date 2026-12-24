export type DecorationCategory = "garden" | "nature" | "village";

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

export function getDecorationDefinition(type: DecorationType) {
  return DECORATION_CATALOG.find((item) => item.id === type)!;
}

export function isDecorationType(value: unknown): value is DecorationType {
  return DECORATION_CATALOG.some((item) => item.id === value);
}


export function normalizePlacedDecorations(value: unknown): PlacedDecoration[] {
  if (!Array.isArray(value)) return [];

  const normalized: PlacedDecoration[] = [];
  const seenIds = new Set<string>();

  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const candidate = entry as Record<string, unknown>;

    if (
      typeof candidate.id !== "string" ||
      candidate.id.length === 0 ||
      candidate.id.length > 80 ||
      seenIds.has(candidate.id) ||
      !isDecorationType(candidate.type) ||
      !Number.isInteger(candidate.col) ||
      !Number.isInteger(candidate.row)
    ) continue;

    const footprint = getDecorationDefinition(candidate.type).footprint;
    const col = candidate.col as number;
    const row = candidate.row as number;

    if (
      col < 0 || row < 0 ||
      col + footprint.width > 32 ||
      row + footprint.height > 28
    ) continue;

    seenIds.add(candidate.id);
    normalized.push({
      id: candidate.id,
      type: candidate.type,
      col,
      row
    });

    if (normalized.length === 100) break;
  }

  return normalized;
}
