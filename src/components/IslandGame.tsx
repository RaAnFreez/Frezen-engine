"use client";

import { useEffect, useRef, useState } from "react";
import type { Application, FederatedPointerEvent } from "pixi.js";
import { useIslandStore } from "@/game/store";
import { createIslandScene } from "@/game/create-island";

type EngineStatus = "starting" | "ready" | "error";

export default function IslandGame() {
  const hostRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<EngineStatus>("starting");

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let disposed = false;
    let app: Application | null = null;
    let destroyScene: (() => void) | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let pane: { dispose: () => void } | null = null;
    let unsubscribe: (() => void) | null = null;
    let wheelHandler: ((event: WheelEvent) => void) | null = null;
    let pointerDown: ((event: FederatedPointerEvent) => void) | null = null;
    let pointerMove: ((event: FederatedPointerEvent) => void) | null = null;
    let pointerUp: (() => void) | null = null;

    const boot = async (): Promise<void> => {
      const candidate = new (await import("pixi.js")).Application();

      try {
        await candidate.init({
          resizeTo: host,
          autoStart: false,
          backgroundColor: 0x759e93,
          antialias: false,
          autoDensity: false,
          resolution: 1,
          roundPixels: true,
          preference: ["webgpu", "webgl"],
          powerPreference: "high-performance"
        });

        if (disposed) {
          candidate.destroy(
            { removeView: true },
            { children: true, texture: true, textureSource: true }
          );
          return;
        }

        app = candidate;
        const canvas = candidate.canvas;
        canvas.className = "island-canvas";
        canvas.setAttribute("aria-label", "Interactive isometric Japanese countryside island");
        canvas.style.imageRendering = "pixelated";
        host.appendChild(canvas);

        const scene = createIslandScene(candidate);
        destroyScene = scene.destroy;
        const initial = useIslandStore.getState();
        scene.applyGrade(initial.season, initial.dayPhase);
        scene.setWind(initial.wind);
        scene.renderDecorations();

        candidate.stage.eventMode = "static";
        candidate.stage.hitArea = candidate.screen;

        pointerDown = (event) => scene.onPointerDown(event);
        pointerMove = (event) => scene.onPointerMove(event);
        pointerUp = () => scene.onPointerUp();

        candidate.stage.on("pointerdown", pointerDown);
        candidate.stage.on("globalpointermove", pointerMove);
        candidate.stage.on("pointerup", pointerUp);
        candidate.stage.on("pointerupoutside", pointerUp);

        wheelHandler = (event: WheelEvent) => {
          event.preventDefault();
          const nextZoom = scene.zoom + (event.deltaY < 0 ? 1 : -1);
          const rect = canvas.getBoundingClientRect();
          scene.zoomAt(nextZoom, event.clientX - rect.left, event.clientY - rect.top);
          useIslandStore.getState().setZoom(scene.zoom);
        };
        canvas.addEventListener("wheel", wheelHandler, { passive: false });

        unsubscribe = useIslandStore.subscribe((state, previous) => {
          if (state.zoom !== previous.zoom) scene.zoomTo(state.zoom);
          if (state.season !== previous.season || state.dayPhase !== previous.dayPhase) {
            scene.applyGrade(state.season, state.dayPhase);
          }
          if (state.wind !== previous.wind) scene.setWind(state.wind);
          if (
            state.placedDecorations !== previous.placedDecorations ||
            state.selectedDecorationId !== previous.selectedDecorationId ||
            state.activeDecorationType !== previous.activeDecorationType
          ) {
            scene.renderDecorations();
          }
        });

        candidate.ticker.add(() => scene.tick());
        candidate.start();

        resizeObserver = new ResizeObserver(() => scene.resize());
        resizeObserver.observe(host);

        if (process.env.NODE_ENV === "development") {
          const { Pane } = await import("tweakpane");
          if (disposed) return;

          const params = {
            wind: useIslandStore.getState().wind,
            season: useIslandStore.getState().season,
            time: useIslandStore.getState().dayPhase
          };
          const tuningPane = new Pane({ title: "Island tuning", expanded: false });
          tuningPane.element.style.zIndex = "40";
          tuningPane.element.style.position = "fixed";
          tuningPane.element.style.right = "16px";
          tuningPane.element.style.bottom = "104px";
          tuningPane.addBinding(params, "wind", { min: 0, max: 3, step: 1 })
            .on("change", (event) => useIslandStore.getState().setWind(Number(event.value)));
          tuningPane.addBinding(params, "season", {
            options: { Spring: "spring", Summer: "summer", Autumn: "autumn", Winter: "winter" }
          }).on("change", (event) => {
            useIslandStore.getState().setSeason(event.value as typeof params.season);
          });
          tuningPane.addBinding(params, "time", {
            options: { Dawn: "dawn", Noon: "noon", Dusk: "dusk", Night: "night" }
          }).on("change", (event) => {
            useIslandStore.getState().setDayPhase(event.value as typeof params.time);
          });
          pane = tuningPane;
        }

        if (!disposed) setStatus("ready");
      } catch {
        if (!disposed) setStatus("error");
      }
    };

    void boot();

    return () => {
      disposed = true;
      unsubscribe?.();
      resizeObserver?.disconnect();
      pane?.dispose();

      if (app) {
        if (wheelHandler) app.canvas.removeEventListener("wheel", wheelHandler);
        if (pointerDown) app.stage.off("pointerdown", pointerDown);
        if (pointerMove) app.stage.off("globalpointermove", pointerMove);
        if (pointerUp) {
          app.stage.off("pointerup", pointerUp);
          app.stage.off("pointerupoutside", pointerUp);
        }
        app.stop();
        destroyScene?.();
        destroyScene = null;
        app.destroy(
          { removeView: true },
          { children: true, texture: true, textureSource: true }
        );
        app = null;
      }
    };
  }, []);

  return (
    <div className="island-game-host" ref={hostRef}>
      <div className="engine-status" data-status={status} aria-live="polite">
        <span className="engine-status-dot" />
        {status === "ready" ? "ISLAND ENGINE ONLINE" : status === "error" ? "GRAPHICS INITIALIZATION FAILED" : "PREPARING ISLAND"}
      </div>
      {status === "error" && (
        <div className="engine-error">
          This browser could not initialize a WebGPU or WebGL renderer.
        </div>
      )}
    </div>
  );
}
