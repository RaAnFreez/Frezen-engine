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
