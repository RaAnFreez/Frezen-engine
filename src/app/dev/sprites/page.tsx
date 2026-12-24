import { notFound } from "next/navigation";
import SpriteGallery from "@/components/SpriteGallery";

export default function DevelopmentSpriteGalleryPage() {
  if (process.env.NODE_ENV !== "development") notFound();

  return (
    <main className="sprite-gallery-page">
      <header className="sprite-gallery-header">
        <a href="/" className="sprite-gallery-back">← Back to island</a>
        <span className="sprite-gallery-kicker">DEVELOPMENT TOOL · PIXEL REVIEW</span>
        <h1>Sprite gallery</h1>
        <p>Live previews from the same PixiJS drawing functions used by the island renderer.</p>
      </header>
      <SpriteGallery />
      <footer className="sprite-gallery-footnote">
        Preview scale is fixed at 4×. Keep silhouettes, shading and outlines crisp at both 2× and 4× in the game.
      </footer>
    </main>
  );
}
