import { create } from "zustand";
import type { DecorationType, PlacedDecoration } from "./decorations";

export type IslandSeason = "spring" | "summer" | "autumn" | "winter";
export type DayPhase = "dawn" | "noon" | "dusk" | "night";

interface IslandState {
  season: IslandSeason;
  dayPhase: DayPhase;
  wind: number;
  zoom: number;
  activeDecorationType: DecorationType | null;
  selectedDecorationId: string | null;
  placedDecorations: PlacedDecoration[];
  placementNotice: string | null;
  setSeason: (season: IslandSeason) => void;
  setDayPhase: (phase: DayPhase) => void;
  setWind: (wind: number) => void;
  setZoom: (zoom: number) => void;
  cycleSeason: () => void;
  cycleDayPhase: () => void;
  setActiveDecorationType: (type: DecorationType | null) => void;
  selectPlacedDecoration: (id: string | null) => void;
  addDecoration: (type: DecorationType, col: number, row: number) => void;
  moveDecoration: (id: string, col: number, row: number) => void;
  removeDecoration: (id: string) => void;
  setPlacementNotice: (notice: string | null) => void;
}

const seasons: IslandSeason[] = ["spring", "summer", "autumn", "winter"];
const phases: DayPhase[] = ["dawn", "noon", "dusk", "night"];

export const useIslandStore = create<IslandState>((set) => ({
  season: "spring",
  dayPhase: "dawn",
  wind: 2,
  zoom: 2,
  activeDecorationType: null,
  selectedDecorationId: null,
  placedDecorations: [],
  placementNotice: null,
  setSeason: (season) => set({ season }),
  setDayPhase: (dayPhase) => set({ dayPhase }),
  setWind: (wind) => set({ wind: Math.max(0, Math.min(3, Math.round(wind))) }),
  setZoom: (zoom) => set({ zoom: Math.max(2, Math.min(5, Math.round(zoom))) }),
  cycleSeason: () =>
    set((state) => ({
      season: seasons[(seasons.indexOf(state.season) + 1) % seasons.length]
    })),
  cycleDayPhase: () =>
    set((state) => ({
      dayPhase: phases[(phases.indexOf(state.dayPhase) + 1) % phases.length]
    })),
  setActiveDecorationType: (activeDecorationType) =>
    set({ activeDecorationType, selectedDecorationId: null, placementNotice: null }),
  selectPlacedDecoration: (selectedDecorationId) =>
    set({ selectedDecorationId, activeDecorationType: null, placementNotice: null }),
  addDecoration: (type, col, row) =>
    set((state) => {
      if (state.placedDecorations.length >= 100) {
        return { placementNotice: "The island has reached its decoration limit." };
      }
      const id = crypto.randomUUID();
      return {
        placedDecorations: [...state.placedDecorations, { id, type, col, row }],
        placementNotice: "Placed on the island."
      };
    }),
  moveDecoration: (id, col, row) =>
    set((state) => ({
      placedDecorations: state.placedDecorations.map((item) =>
        item.id === id ? { ...item, col, row } : item
      ),
      placementNotice: "Decoration moved."
    })),
  removeDecoration: (id) =>
    set((state) => ({
      placedDecorations: state.placedDecorations.filter((item) => item.id !== id),
      selectedDecorationId: state.selectedDecorationId === id ? null : state.selectedDecorationId,
      placementNotice: "Decoration removed."
    })),
  setPlacementNotice: (placementNotice) => set({ placementNotice })
}));
