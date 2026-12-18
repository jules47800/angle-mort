"use client";

import { useRef } from "react";
import type { ReactNode } from "react";

/*
 * Avis avec la capture du résultat, en carrousel navigable (Baymard B10). Défilement natif
 * (au doigt, à la molette, au clavier) et deux boutons pour qui ne peut pas glisser.
 */
export function ReviewsCarousel({ children, label }: { children: ReactNode; label: string }) {
  const track = useRef<HTMLDivElement>(null);
  const scroll = (dir: 1 | -1) => {
    const el = track.current;
    if (!el) return;
    const card = el.querySelector<HTMLElement>("article");
    el.scrollBy({ left: dir * ((card?.offsetWidth ?? 320) + 20), behavior: "smooth" });
  };
  return (
    <div className="stack" style={{ gap: 16 }}>
      <div ref={track} className="carousel" role="region" aria-label={label} tabIndex={0}>
        {children}
      </div>
      <div className="row" style={{ justifyContent: "center", gap: 10 }}>
        <button className="btn2 icon-btn" aria-label="Avis précédents" onClick={() => scroll(-1)}>
          ‹
        </button>
        <button className="btn2 icon-btn" aria-label="Avis suivants" onClick={() => scroll(1)}>
          ›
        </button>
      </div>
    </div>
  );
}
