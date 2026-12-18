"use client";

import { useState } from "react";
import { wilson } from "@/lib/stats";

/** Demi-largeur de la marge dans le pire cas (taux de 50 %), en points. */
export function worstMargin(n: number): number {
  const { low, high } = wilson(n / 2, n);
  return Math.round(((high - low) / 2) * 100);
}

/**
 * Objectif de réponses avec sa conséquence en clair (DEC-58) : combien recruter dépend de la précision voulue.
 * La marge s'affiche pendant la saisie, au lieu d'un chiffre magique (« 30 ») sans explication.
 */
export function TargetField({
  id,
  defaultValue,
  placeholder,
  width = 96,
  unit = "réponses",
}: {
  id: string;
  defaultValue?: number;
  placeholder?: string;
  width?: number;
  unit?: string;
}) {
  const [value, setValue] = useState(defaultValue ? String(defaultValue) : "");
  const n = Math.floor(Number(value));
  return (
    <div className="stack" style={{ gap: 6 }}>
      <div className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
        <input
          id={id}
          name="target"
          type="number"
          min={1}
          max={10000}
          className="field mono"
          placeholder={placeholder}
          style={{ width }}
          value={value}
          aria-describedby={`${id}-margin`}
          onChange={(e) => setValue(e.target.value)}
        />
        <span className="muted" style={{ fontSize: 14 }}>
          {unit}
        </span>
      </div>
      <span
        id={`${id}-margin`}
        className="muted"
        style={{ fontSize: 12, maxWidth: 260 }}
        aria-live="polite"
      >
        {n >= 1
          ? `Marge attendue : environ ±${worstMargin(n)} points sur le taux de réussite.`
          : "Repère : 30 réponses ≈ ±17 points de marge, 100 ≈ ±10."}
      </span>
    </div>
  );
}
