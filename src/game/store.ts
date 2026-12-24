import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { DecorationType, PlacedDecoration } from "./decorations";
import { normalizePlacedDecorations } from "./decorations";

export type IslandSeason = "spring" | "summer" | "autumn" | "winter";
export type DayPhase = "dawn" | "noon" | "dusk" | "night";

const HISTORY_LIMIT = 50;

interface IslandState {
  season: IslandSeason;
  dayPhase: DayPhase;
  wind: number;
  zoom: number;
  activeDecorationType: DecorationType | null;
  selectedDecorationId: string | null;
  placedDecorations: PlacedDecoration[];
  historyPast: PlacedDecoration[][];
  historyFuture: PlacedDecoration[][];
  placementNotice: string | null;
  hasHydrated: boolean;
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
  replaceDecorations: (decorations: PlacedDecoration[]) => void;
  resetDecorations: () => void;
  undo: () => void;
  redo: () => void;
  setPlacementNotice: (notice: string | null) => void;
  setHasHydrated: (hydrated: boolean) => void;
}

const seasons: IslandSeason[] = ["spring", "summer", "autumn", "winter"];
const phases: DayPhase[] = ["dawn", "noon", "dusk", "night"];

function cloneDecorations(items: PlacedDecoration[]): PlacedDecoration[] {
  return items.map((item) => ({ ...item }));
}

function recordDecorationChange(
  state: IslandState,
  placedDecorations: PlacedDecoration[],
  placementNotice: string
) {
  return {
    placedDecorations,
    historyPast: [
      ...state.historyPast,
      cloneDecorations(state.placedDecorations)
    ].slice(-HISTORY_LIMIT),
    historyFuture: [],
    selectedDecorationId: null,
    placementNotice
  };
}

export const useIslandStore = create<IslandState>()(
  persist(
    (set) => ({
      season: "spring",
      dayPhase: "dawn",
      wind: 2,
      zoom: 2,
      activeDecorationType: null,
      selectedDecorationId: null,
      placedDecorations: [],
      historyPast: [],
      historyFuture: [],
      placementNotice: null,
      hasHydrated: false,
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
          return recordDecorationChange(
            state,
            [...state.placedDecorations, { id, type, col, row }],
            "Placed on the island."
          );
        }),
      moveDecoration: (id, col, row) =>
        set((state) => {
          const current = state.placedDecorations.find((item) => item.id === id);
          if (!current || (current.col === col && current.row === row)) return {};
          return recordDecorationChange(
            state,
            state.placedDecorations.map((item) =>
              item.id === id ? { ...item, col, row } : item
            ),
            "Decoration moved."
          );
        }),
      removeDecoration: (id) =>
        set((state) => {
          if (!state.placedDecorations.some((item) => item.id === id)) return {};
          return recordDecorationChange(
            state,
            state.placedDecorations.filter((item) => item.id !== id),
            "Decoration removed."
          );
        }),
      replaceDecorations: (decorations) =>
        set((state) => recordDecorationChange(
          state,
          cloneDecorations(decorations),
          "Island layout imported."
        )),
      resetDecorations: () =>
        set((state) => {
          if (state.placedDecorations.length === 0) {
            return { placementNotice: "The island is already empty." };
          }
          return recordDecorationChange(state, [], "Island decorations cleared.");
        }),
      undo: () =>
        set((state) => {
          const previous = state.historyPast[state.historyPast.length - 1];
          if (!previous) return {};
          return {
            placedDecorations: cloneDecorations(previous),
            historyPast: state.historyPast.slice(0, -1),
            historyFuture: [
              ...state.historyFuture,
              cloneDecorations(state.placedDecorations)
            ].slice(-HISTORY_LIMIT),
            selectedDecorationId: null,
            activeDecorationType: null,
            placementNotice: "Last change undone."
          };
        }),
      redo: () =>
        set((state) => {
          const next = state.historyFuture[state.historyFuture.length - 1];
          if (!next) return {};
          return {
            placedDecorations: cloneDecorations(next),
            historyPast: [
              ...state.historyPast,
              cloneDecorations(state.placedDecorations)
            ].slice(-HISTORY_LIMIT),
            historyFuture: state.historyFuture.slice(0, -1),
            selectedDecorationId: null,
            activeDecorationType: null,
            placementNotice: "Change restored."
          };
        }),
      setPlacementNotice: (placementNotice) => set({ placementNotice }),
      setHasHydrated: (hasHydrated) => set({ hasHydrated })
    }),
    {
      name: "komorebi-island-decorations",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (state) => ({ placedDecorations: state.placedDecorations }),
      migrate: (persistedState) => {
        const saved = persistedState as { placedDecorations?: unknown } | null;
        return { placedDecorations: normalizePlacedDecorations(saved?.placedDecorations) };
      },
      merge: (persistedState, currentState) => {
        const saved = persistedState as { placedDecorations?: unknown } | null;
        return {
          ...currentState,
          placedDecorations: normalizePlacedDecorations(saved?.placedDecorations)
        };
      },
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      }
    }
  )
);
