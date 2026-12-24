"use client";

import { useEffect, useRef, useState } from "react";
import { Application, Container, Graphics } from "pixi.js";
import { DECORATION_CATALOG } from "@/game/decorations";
import { drawDecorationPreview } from "@/game/create-island";

type GalleryStatus = "loading" | "ready" | "error";

export default function SpriteGallery() {
  const hostRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<GalleryStatus>("loading");

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let disposed = false;
    let app: Application | null = null;

    const boot = async () => {
      const candidate = new Application();
      try {
        await candidate.init({
          width: 720,
          height: 340,
          autoStart: false,
          backgroundColor: 0x132f30,
          antialias: false,
          autoDensity: false,
          resolution: 1,
          roundPixels: true,
          preference: ["webgpu", "webgl"]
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
        canvas.className = "sprite-gallery-canvas";
        canvas.setAttribute(
          "aria-label",
          "Six in-game decorations rendered at four-times pixel zoom"
        );
        host.appendChild(canvas);

        const cards = new Graphics();
        for (let index = 0; index < DECORATION_CATALOG.length; index += 1) {
          const col = index % 3;
          const row = Math.floor(index / 3);
          const x = col * 240 + 12;
          const y = row * 170 + 10;
          cards.roundRect(x, y, 216, 150, 9)
            .fill(0x1d403e)
            .stroke({ color: 0x46655a, width: 1 });
          cards.rect(x + 10, y + 112, 196, 1).fill(0x35564d);
        }
        candidate.stage.addChild(cards);

        DECORATION_CATALOG.forEach((item, index) => {
          const col = index % 3;
          const row = Math.floor(index / 3);
          const sample = new Container();
          sample.position.set(col * 240 + 0, row * 170 + 0);
          sample.scale.set(4);

          const art = new Graphics();
          drawDecorationPreview(art, item.id, 27, 30);
          sample.addChild(art);
          candidate.stage.addChild(sample);
        });

        candidate.renderer.render({ container: candidate.stage });
        if (!disposed) setStatus("ready");
      } catch {
        candidate.destroy(
          { removeView: true },
          { children: true, texture: true, textureSource: true }
        );
        if (!disposed) setStatus("error");
      }
    };

    void boot();

    return () => {
      disposed = true;
      if (app) {
        app.destroy(
          { removeView: true },
          { children: true, texture: true, textureSource: true }
        );
        app = null;
      }
    };
  }, []);

  return (
    <section className="sprite-gallery-preview" aria-label="Pixel sprite previews">
      <div className="sprite-gallery-canvas-wrap" ref={hostRef} />
      <div className="sprite-gallery-labels">
        {DECORATION_CATALOG.map((item) => (
          <div className="sprite-gallery-label" key={item.id}>
            <strong>{item.name}</strong>
            <span>{item.footprint.width} × {item.footprint.height} tile</span>
          </div>
        ))}
      </div>
      <p className="sprite-gallery-status" role="status">
        {status === "ready"
          ? "PREVIEW RENDERED · 4× INTEGER SCALE · NEAREST PIXEL EDGES"
          : status === "error"
            ? "PIXEL PREVIEW COULD NOT INITIALIZE"
            : "PREPARING PIXEL PREVIEW"}
      </p>
    </section>
  );
}
