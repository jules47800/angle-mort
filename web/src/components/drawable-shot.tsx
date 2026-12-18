"use client";

import { useRef, useState, type PointerEvent, type ReactNode } from "react";
import type { Format, Rect } from "@/lib/types";
import { Shot, ZoneBox } from "./shot";

/**
 * Maquette sur laquelle on dessine un rectangle (bonne réponse en D2, zones à risque en D3).
 * Glisser pour dessiner ; un simple clic crée une zone par défaut centrée sur le point.
 */
export function DrawableShot({
  image,
  imageW,
  imageH,
  format,
  width,
  drawing,
  onDraw,
  children,
  label,
  snapRects = [],
}: {
  image: string;
  imageW: number;
  imageH: number;
  format: Format;
  width: number | string;
  drawing: boolean;
  onDraw: (r: Rect) => void;
  children?: ReactNode;
  label: string;
  /** Éléments cliquables relevés sur une page capturée : un clic dessus en fait la zone exacte. */
  snapRects?: Rect[];
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [start, setStart] = useState<{ x: number; y: number } | null>(null);
  const [draft, setDraft] = useState<Rect | null>(null);

  const pos = (e: PointerEvent) => {
    const b = ref.current!.getBoundingClientRect();
    return { x: Math.min(1, Math.max(0, (e.clientX - b.left) / b.width)), y: Math.min(1, Math.max(0, (e.clientY - b.top) / b.height)) };
  };
  const rectOf = (a: { x: number; y: number }, b: { x: number; y: number }): Rect => ({
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    w: Math.abs(a.x - b.x),
    h: Math.abs(a.y - b.y),
  });

  return (
    <div
      ref={ref}
      className={drawing ? "drawing" : undefined}
      style={{ position: "relative", width, maxWidth: "100%" }}
      aria-label={label}
      role="group"
      onPointerDown={(e) => {
        if (!drawing) return;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Pointeur déjà relâché : on dessine quand même.
        }
        const p = pos(e);
        setStart(p);
        setDraft({ ...p, w: 0, h: 0 });
      }}
      onPointerMove={(e) => {
        if (start) setDraft(rectOf(start, pos(e)));
      }}
      onPointerUp={(e) => {
        if (!start) return;
        let r = rectOf(start, pos(e));
        const hit = snapRects
          .filter((s) => start.x >= s.x && start.x <= s.x + s.w && start.y >= s.y && start.y <= s.y + s.h)
          .sort((a, b) => a.w * a.h - b.w * b.h)[0];
        if ((r.w < 0.02 || r.h < 0.01) && hit) {
          // Clic sur un élément relevé par le robot : la zone épouse l'élément.
          r = hit;
        } else if (r.w < 0.02 || r.h < 0.01) {
          // Clic simple : zone par défaut, 40 % de la largeur, centrée sur le point.
          const h = Math.min(0.08, (0.1 * imageW) / imageH);
          r = { x: Math.max(0, start.x - 0.2), y: Math.max(0, start.y - h / 2), w: 0.4, h };
        }
        setStart(null);
        setDraft(null);
        onDraw({ x: r.x, y: r.y, w: Math.min(r.w, 1 - r.x), h: Math.min(r.h, 1 - r.y) });
      }}
    >
      <Shot image={image} imageW={imageW} imageH={imageH} format={format} width="100%">
        {drawing && snapRects.map((s, i) => <ZoneBox key={`s${i}`} rect={s} kind="snap" />)}
        {children}
        {draft && <ZoneBox rect={draft} kind="draft" />}
      </Shot>
    </div>
  );
}
