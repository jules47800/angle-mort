import type { Hypothesis, Rect } from "./types";

/* Contrôle de qualité du diagnostic IA (DEC-34). Module pur, testable sans serveur. */

export type Raw = { hypotheses?: (Omit<Hypothesis, "zone" | "feedback"> & { zone: string })[] };

export const words = (s: string | undefined) => (s ?? "").trim().split(/\s+/).filter(Boolean).length;

/** Garde-fou : une hypothèse sans vraie preuve ni vrai correctif n'est pas montrée au designer. */
export function cleanHypotheses(raw: Raw, zones: Map<string, Rect>): Hypothesis[] {
  return (raw.hypotheses ?? [])
    .map((h) => ({
      ...h,
      preuves: (h.preuves ?? []).filter((p) => p.valeur?.trim() && words(p.texte) >= 4),
      zone: zones.get(h.zone) ?? null,
      feedback: null,
    }))
    .filter((h) => words(h.titre) >= 4 && words(h.correctif) >= 6 && h.preuves.length >= 1)
    .slice(0, 3);
}
