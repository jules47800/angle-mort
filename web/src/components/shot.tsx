import type { CSSProperties, ReactNode } from "react";
import type { Format, Point, Rect } from "@/lib/types";
import { Reticle } from "./icons";

export const mediaUrl = (file: string) => `/api/media/${encodeURIComponent(file)}`;

/** La maquette testée, avec des calques positionnés en pourcentage (ils suivent la taille d'affichage). */
export function Shot({
  image,
  imageW,
  imageH,
  format,
  width,
  children,
  className = "",
  style,
  alt = "Maquette testée",
}: {
  image: string;
  imageW: number;
  imageH: number;
  format: Format;
  width: number | string;
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
  alt?: string;
}) {
  return (
    <div className={`shot ${format} ${className}`} style={{ width, maxWidth: "100%", aspectRatio: `${imageW} / ${imageH}`, ...style }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- dimensions exactes nécessaires pour les calques */}
      <img src={mediaUrl(image)} alt={alt} width={imageW} height={imageH} draggable={false} />
      {children}
    </div>
  );
}

export const rectStyle = (r: Rect): CSSProperties => ({
  left: `${r.x * 100}%`,
  top: `${r.y * 100}%`,
  width: `${r.w * 100}%`,
  height: `${r.h * 100}%`,
});

export function ZoneBox({ rect, kind, tag, tagBelow }: { rect: Rect; kind: "correct" | "correct-faint" | "risk" | "fix" | "draft" | "snap"; tag?: string; tagBelow?: boolean }) {
  return (
    <>
      <div className={`zone ${kind}`} style={rectStyle(rect)} aria-hidden="true" />
      {tag && (
        <span
          className="ztag"
          aria-hidden="true"
          style={{
            left: `${rect.x * 100}%`,
            top: tagBelow ? `calc(${(rect.y + rect.h) * 100}% + 6px)` : `calc(${rect.y * 100}% - 4px)`,
            transform: tagBelow ? "none" : undefined,
          }}
        >
          {tag}
        </span>
      )}
    </>
  );
}

export function Marker({ p, kind, size = 20 }: { p: Point; kind: "reticle" | "ia"; size?: number }) {
  const style = { left: `${p.x * 100}%`, top: `${p.y * 100}%` };
  if (kind === "ia") return <div className="ia" style={{ ...style, width: size, height: size }} aria-hidden="true" />;
  return (
    <span className="jr" style={style}>
      <Reticle size={size} />
    </span>
  );
}
