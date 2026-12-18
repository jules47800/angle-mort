import { existsSync } from "node:fs";
import path from "node:path";

/*
 * Visuel de la direction artistique (DEC-25) : l'image générée si elle existe dans
 * public/visuels/, sinon l'emplacement en pointillés qui dit ce qu'il faut générer.
 */
export function Visual({ name, alt, ratio, hint }: { name: string; alt: string; ratio: string; hint: string }) {
  const file = path.join(process.cwd(), "public", "visuels", `${name}.webp`);
  if (existsSync(file)) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- image statique déjà optimisée en WebP
      <img src={`/visuels/${name}.webp`} alt={alt} style={{ width: "100%", aspectRatio: ratio, objectFit: "cover", border: "1px solid #121212" }} />
    );
  }
  return (
    <div className="slot" style={{ width: "100%", aspectRatio: ratio }} role="img" aria-label={alt}>
      Visuel à générer · {hint}
    </div>
  );
}
