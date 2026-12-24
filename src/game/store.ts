import { create } from "zustand";

export type IslandSeason = "spring" | "summer" | "autumn" | "winter";
export type DayPhase = "dawn" | "noon" | "dusk" | "night";

interface IslandState {
  season: IslandSeason;
  dayPhase: DayPhase;
  wind: number;
  zoom: number;
  setSeason: (season: IslandSeason) => void;
  setDayPhase: (phase: DayPhase) => void;
  setWind: (wind: number) => void;
  setZoom: (zoom: number) => void;
  cycleSeason: () => void;
  cycleDayPhase: () => void;
}

const seasons: IslandSeason[] = ["spring", "summer", "autumn", "winter"];
const phases: DayPhase[] = ["dawn", "noon", "dusk", "night"];

export const useIslandStore = create<IslandState>((set) => ({
  season: "spring",
  dayPhase: "dawn",
  wind: 2,
  zoom: 2,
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
    }))
}));
