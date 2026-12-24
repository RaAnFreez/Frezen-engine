"use client";

import dynamic from "next/dynamic";
import { useIslandStore } from "@/game/store";
import { DECORATION_CATALOG } from "@/game/decorations";
import { useEffect, useState } from "react";
import type { ChangeEvent } from "react";
import {
  createIslandDecorationSave,
  MAX_SAVE_FILE_BYTES,
  parseIslandDecorationSave
} from "@/game/decorations";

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
  const hasHydrated = useIslandStore((state) => state.hasHydrated);
  const activeDecorationType = useIslandStore((state) => state.activeDecorationType);
  const selectedDecorationId = useIslandStore((state) => state.selectedDecorationId);
  const placedDecorations = useIslandStore((state) => state.placedDecorations);
  const placementNotice = useIslandStore((state) => state.placementNotice);
  const setActiveDecorationType = useIslandStore((state) => state.setActiveDecorationType);
  const removeDecoration = useIslandStore((state) => state.removeDecoration);
  const undo = useIslandStore((state) => state.undo);
  const redo = useIslandStore((state) => state.redo);
  const resetDecorations = useIslandStore((state) => state.resetDecorations);
  const historyPastCount = useIslandStore((state) => state.historyPast.length);
  const historyFutureCount = useIslandStore((state) => state.historyFuture.length);
  const [buildOpen, setBuildOpen] = useState(false);
  const [fileNotice, setFileNotice] = useState<string | null>(null);
  const [fileNoticeError, setFileNoticeError] = useState(false);

  useEffect(() => {
    void useIslandStore.persist.rehydrate().catch(() => {
      useIslandStore.getState().setHasHydrated(true);
    });
  }, []);

  const exportIsland = () => {
    const save = createIslandDecorationSave(useIslandStore.getState().placedDecorations);
    const blob = new Blob([JSON.stringify(save, null, 2)], {
      type: "application/json"
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `komorebi-island-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
    setFileNotice("Island layout exported.");
    setFileNoticeError(false);
  };

  const importIsland = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;

    try {
      if (file.size > MAX_SAVE_FILE_BYTES) {
        throw new Error("The save file is larger than 512 KB.");
      }
      const decorations = parseIslandDecorationSave(await file.text());
      useIslandStore.getState().replaceDecorations(decorations);
      setFileNotice(`Imported ${decorations.length} decorations.`);
      setFileNoticeError(false);
    } catch (error) {
      setFileNotice(error instanceof Error ? error.message : "Could not read this save file.");
      setFileNoticeError(true);
    } finally {
      input.value = "";
    }
  };

  const resetIsland = () => {
    if (!window.confirm("Remove every decoration from this island? This can be undone.")) return;
    resetDecorations();
    setFileNotice("Island decorations cleared. Use Undo to restore them.");
    setFileNoticeError(false);
  };
  const selectedDecoration = placedDecorations.find((item) => item.id === selectedDecorationId);
  const selectedDefinition = selectedDecoration
    ? DECORATION_CATALOG.find((item) => item.id === selectedDecoration.type)
    : null;

  const toggleBuildPanel = () => {
    if (buildOpen) setActiveDecorationType(null);
    setBuildOpen(!buildOpen);
  };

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

      <button
        className={`build-toggle ${buildOpen ? "is-open" : ""}`}
        type="button"
        aria-expanded={buildOpen}
        aria-controls="decoration-panel"
        disabled={!hasHydrated}
        onClick={toggleBuildPanel}
      >
        <span aria-hidden="true">✿</span>
        <strong>{buildOpen ? "CLOSE EDITOR" : "DECORATE ISLAND"}</strong>
        <small>{hasHydrated ? `${placedDecorations.length} · SAVED` : "RESTORING..."}</small>
      </button>

      {buildOpen && (
        <aside className="build-panel" id="decoration-panel" aria-label="Island decoration editor">
          <div className="build-panel-heading">
            <div>
              <span className="build-panel-kicker">ISLAND EDITOR</span>
              <strong>Little details</strong>
            </div>
            <button
              type="button"
              className="build-close"
              aria-label="Close decoration editor"
              onClick={toggleBuildPanel}
            >×</button>
          </div>

          <div className="decoration-grid">
            {DECORATION_CATALOG.map((item) => (
              <button
                className={`decoration-choice ${activeDecorationType === item.id ? "is-active" : ""}`}
                type="button"
                key={item.id}
                aria-pressed={activeDecorationType === item.id}
                onClick={() => {
                  setActiveDecorationType(activeDecorationType === item.id ? null : item.id);
                }}
              >
                <span className={`decoration-glyph ${item.category}`} aria-hidden="true">{item.glyph}</span>
                <span>{item.name}</span>
              </button>
            ))}
          </div>

          <div className="edit-history">
            <button type="button" onClick={undo} disabled={historyPastCount === 0}>
              <span aria-hidden="true">↶</span> Undo
            </button>
            <button type="button" onClick={redo} disabled={historyFutureCount === 0}>
              <span aria-hidden="true">↷</span> Redo
            </button>
            <span>{historyPastCount} / 50 steps</span>
          </div>

          <div className="save-tools">
            <button type="button" onClick={exportIsland}>Export JSON</button>
            <label className="import-save">
              Import JSON
              <input
                type="file"
                accept=".json,application/json"
                aria-label="Import island JSON save"
                onChange={importIsland}
              />
            </label>
            <button type="button" className="reset-save" onClick={resetIsland}>
              Reset
            </button>
          </div>

          <div className="build-panel-footer">
            {activeDecorationType ? (
              <>
                <p>Tap a clear grass tile to place. Your island saves automatically on this device.</p>
                <button
                  type="button"
                  className="build-secondary"
                  onClick={() => setActiveDecorationType(null)}
                >Stop placing</button>
              </>
            ) : selectedDecoration && selectedDefinition ? (
              <>
                <p><strong>{selectedDefinition.name}</strong> · Drag it on the island to move.</p>
                <button
                  type="button"
                  className="build-danger"
                  onClick={() => removeDecoration(selectedDecoration.id)}
                >Remove decoration</button>
              </>
            ) : (
              <p>Select an item, then tap the island. Drag placed items to move them. Changes save automatically on this device.</p>
            )}
            {placementNotice && <span className="placement-notice" role="status">{placementNotice}</span>}
            {fileNotice && (
              <span className={`placement-notice ${fileNoticeError ? "is-error" : ""}`} role="status">
                {fileNotice}
              </span>
            )}
          </div>
        </aside>
      )}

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
