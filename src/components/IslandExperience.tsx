"use client";

import dynamic from "next/dynamic";
import { useIslandStore } from "@/game/store";

const IslandGame = dynamic(() => import("@/components/IslandGame"), { ssr: false });

const seasonNames = {
  spring: "Spring",
  summer: "Summer",
  autumn: "Autumn",
  winter: "Winter"
};

const phaseNames = {
  dawn: "Dawn",
  noon: "Noon",
  dusk: "Dusk",
  night: "Night"
};

export default function IslandExperience() {
  const season = useIslandStore((state) => state.season);
  const dayPhase = useIslandStore((state) => state.dayPhase);
  const zoom = useIslandStore((state) => state.zoom);
  const cycleSeason = useIslandStore((state) => state.cycleSeason);
  const cycleDayPhase = useIslandStore((state) => state.cycleDayPhase);
  const setZoom = useIslandStore((state) => state.setZoom);

  return (
    <main className="island-shell">
      <IslandGame />

      <div className="ambient-vignette" aria-hidden="true" />
      <header className="topbar">
        <a className="brand" href="/" aria-label="Komorebi Island home">
          <span className="brand-mark" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          <span className="brand-copy">
            <strong>KOMOREBI</strong>
            <small>ISLAND JOURNAL</small>
          </span>
        </a>

        <div className="topbar-center">
          <span className="eyebrow">FIELD STUDY</span>
          <span className="topbar-divider" />
          <span>SHIRAKAWA COAST</span>
        </div>

        <div className="topbar-weather">
          <span className="weather-icon" aria-hidden="true">◌</span>
          <span>
            <strong>SOFT BREEZE</strong>
            <small>NW · 06 KM/H</small>
          </span>
        </div>
      </header>

      <section className="island-intro" aria-label="Island introduction">
        <span className="intro-kicker"><i /> A QUIET PLACE TO GROW</span>
        <h1>Somewhere,<br /><em>life moves slowly.</em></h1>
        <p>A little island shaped by tide, wind and the changing seasons.</p>
      </section>

      <aside className="map-note">
        <span className="note-index">01 / 32 × 28</span>
        <strong>SHIRAKAWA VILLAGE</strong>
        <span>Rice terraces · Stream bridge · Windmill</span>
      </aside>

      <div className="world-caption" aria-hidden="true">
        <span className="caption-line" />
        <span>JAPANESE COUNTRYSIDE</span>
        <span className="caption-line" />
      </div>

      <footer className="bottom-dock">
        <div className="dock-context">
          <span className="dock-swatch" />
          <span>
            <small>THE ISLAND IS IN</small>
            <strong>{seasonNames[season].toUpperCase()}</strong>
          </span>
        </div>

        <div className="dock-divider" />

        <button className="dock-control" onClick={cycleSeason} type="button">
          <span className="control-glyph season-glyph" aria-hidden="true">✿</span>
          <span><small>SEASON</small><strong>{seasonNames[season]}</strong></span>
          <span className="control-chevron" aria-hidden="true">⌄</span>
        </button>

        <button className="dock-control" onClick={cycleDayPhase} type="button">
          <span className="control-glyph time-glyph" aria-hidden="true">☼</span>
          <span><small>TIME OF DAY</small><strong>{phaseNames[dayPhase]}</strong></span>
          <span className="control-chevron" aria-hidden="true">⌄</span>
        </button>

        <div className="dock-divider zoom-divider" />

        <div className="zoom-control" aria-label="Island zoom">
          <button
            type="button"
            aria-label="Zoom out"
            disabled={zoom <= 2}
            onClick={() => setZoom(zoom - 1)}
          >−</button>
          <span>{zoom}×</span>
          <button
            type="button"
            aria-label="Zoom in"
            disabled={zoom >= 5}
            onClick={() => setZoom(zoom + 1)}
          >+</button>
        </div>
      </footer>

      <div className="interaction-hint">
        <span className="hint-mouse" aria-hidden="true"><i /></span>
        <span>DRAG TO EXPLORE</span>
        <span className="hint-separator">·</span>
        <span>SCROLL TO ZOOM</span>
      </div>

      <div className="corner-coordinate" aria-hidden="true">
        <span>35° 41' N</span>
        <span>136° 54' E</span>
      </div>
    </main>
  );
}
