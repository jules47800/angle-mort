"use client";

import { useId, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import type { Format, Rect } from "@/lib/types";
import { Shot, ZoneBox } from "./shot";

/**
 * Maquette sur laquelle on dessine un rectangle (bonne réponse en D2, zones à risque en D3).
 * Glisser pour dessiner ; un simple clic crée une zone par défaut centrée sur le point.
 * Au clavier (DEC-48) : flèches pour déplacer un cadre, Maj + flèches pour le redimensionner,
 * Espace pour passer d'un élément détecté au suivant, Entrée pour valider, Échap pour annuler.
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
  /** La zone dessinée, et le nom de l'élément détecté qu'elle épouse, s'il y en a un. */
  onDraw: (r: Rect, name?: string) => void;
  children?: ReactNode;
  label: string;
  /** Éléments cliquables relevés sur une page capturée : un clic dessus en fait la zone exacte. */
  snapRects?: (Rect & { name?: string })[];
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [start, setStart] = useState<{ x: number; y: number } | null>(null);
  const [draft, setDraft] = useState<Rect | null>(null);
  const [kbd, setKbd] = useState<Rect | null>(null);
  const [snapIndex, setSnapIndex] = useState(-1);
  const helpId = useId();
  const defaultH = Math.min(0.08, (0.1 * imageW) / imageH);
  const pct = (n: number) => Math.round(n * 100);

  const onKey = (e: KeyboardEvent) => {
    if (!drawing) return;
    const current = kbd ?? { x: 0.3, y: 0.5 - defaultH / 2, w: 0.4, h: defaultH };
    const step = e.altKey ? 0.005 : 0.02;
    const move: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (move[e.key]) {
      e.preventDefault();
      const [dx, dy] = move[e.key];
      const next = e.shiftKey
        ? { ...current, w: Math.min(1 - current.x, Math.max(0.02, current.w + dx)), h: Math.min(1 - current.y, Math.max(0.01, current.h + dy)) }
        : { ...current, x: Math.min(1 - current.w, Math.max(0, current.x + dx)), y: Math.min(1 - current.h, Math.max(0, current.y + dy)) };
      setKbd(next);
    } else if (e.key === " " && snapRects.length) {
      e.preventDefault();
      const i = (snapIndex + 1) % snapRects.length;
      setSnapIndex(i);
      setKbd(snapRects[i]);
    } else if (e.key === "Enter" && kbd) {
      e.preventDefault();
      onDraw(kbd, snapIndex >= 0 && snapRects[snapIndex] === kbd ? snapRects[snapIndex].name : undefined);
      setKbd(null);
      setSnapIndex(-1);
    } else if (e.key === "Escape") {
      setKbd(null);
      setSnapIndex(-1);
    }
  };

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
      aria-describedby={drawing ? helpId : undefined}
      role="group"
      tabIndex={drawing ? 0 : undefined}
      onKeyDown={onKey}
      onFocus={() => {
        if (drawing && !kbd) setKbd({ x: 0.3, y: 0.5 - defaultH / 2, w: 0.4, h: defaultH });
      }}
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
        let name: string | undefined;
        if ((r.w < 0.02 || r.h < 0.01) && hit) {
          // Clic sur un élément relevé par le robot : la zone épouse l'élément, et prend son nom.
          r = hit;
          name = hit.name;
        } else if (r.w < 0.02 || r.h < 0.01) {
          // Clic simple : zone par défaut, 40 % de la largeur, centrée sur le point.
          const h = Math.min(0.08, (0.1 * imageW) / imageH);
          r = { x: Math.max(0, start.x - 0.2), y: Math.max(0, start.y - h / 2), w: 0.4, h };
        }
        setStart(null);
        setDraft(null);
        onDraw({ x: r.x, y: r.y, w: Math.min(r.w, 1 - r.x), h: Math.min(r.h, 1 - r.y) }, name);
      }}
    >
      <Shot image={image} imageW={imageW} imageH={imageH} format={format} width="100%">
        {drawing && snapRects.map((s, i) => <ZoneBox key={`s${i}`} rect={s} kind="snap" />)}
        {children}
        {draft && <ZoneBox rect={draft} kind="draft" />}
        {drawing && kbd && <ZoneBox rect={kbd} kind="draft" />}
      </Shot>
      {drawing && (
        <p id={helpId} className="sr-only" aria-live="polite">
          {kbd
            ? `Cadre à ${pct(kbd.x)} % du bord gauche et ${pct(kbd.y)} % du haut, ${pct(kbd.w)} % de large. ${
                snapIndex >= 0 ? `Élément ${snapIndex + 1} sur ${snapRects.length}. ` : ""
              }Entrée pour valider.`
            : "Au clavier : flèches pour déplacer un cadre, Maj et flèches pour le redimensionner" +
              (snapRects.length ? ", Espace pour passer d'un élément détecté au suivant" : "") +
              ", Entrée pour valider, Échap pour annuler."}
        </p>
      )}
    </div>
  );
}
