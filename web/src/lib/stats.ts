/*
 * Statistiques honnêtes pour petits échantillons (DEC-54, DEC-55).
 * Un taux de réussite mesuré sur 20 ou 30 personnes bouge beaucoup d'une séance à l'autre :
 * on montre toujours une marge, et on ne déclare une v2 « meilleure » que si l'écart dépasse le bruit.
 * Références : intervalle de Wilson ; différence de deux proportions par la méthode 10 de Newcombe (1998),
 * recommandées pour les petits n par Sauro et Lewis, « Quantifying the User Experience » (2016).
 */

const Z95 = 1.96;
const Z80_POWER = 0.84;

export type Interval = { low: number; high: number };

/** Intervalle de Wilson à 95 %, en proportions (0 à 1). */
export function wilson(success: number, n: number, z = Z95): Interval {
  if (n <= 0) return { low: 0, high: 1 };
  const p = success / n;
  const z2 = z * z;
  const denom = 1 + z2 / n;
  const centre = (p + z2 / (2 * n)) / denom;
  const half = (z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / denom;
  return { low: Math.max(0, centre - half), high: Math.min(1, centre + half) };
}

/** Même intervalle, en points de pourcentage arrondis (pour l'affichage). */
export function wilsonPct(success: number, n: number): Interval {
  const { low, high } = wilson(success, n);
  return { low: Math.round(low * 100), high: Math.round(high * 100) };
}

export type Verdict = "mieux" | "moins-bien" | "incertain";

export type RateDiff = {
  /** Écart observé, en points (après − avant). */
  diff: number;
  /** Intervalle à 95 % de l'écart, en points. */
  low: number;
  high: number;
  verdict: Verdict;
  /** Réponses par version qu'il faudrait pour trancher un écart de cette taille (null si l'écart est trop petit pour compter). */
  needed: number | null;
};

/** Compare deux taux de réussite : avant (v1) et après (v2). */
export function compareRates(before: { success: number; n: number }, after: { success: number; n: number }): RateDiff {
  const p1 = before.n ? before.success / before.n : 0;
  const p2 = after.n ? after.success / after.n : 0;
  const w1 = wilson(before.success, before.n);
  const w2 = wilson(after.success, after.n);
  const d = p2 - p1;
  const low = d - Math.sqrt((p2 - w2.low) ** 2 + (w1.high - p1) ** 2);
  const high = d + Math.sqrt((w2.high - p2) ** 2 + (p1 - w1.low) ** 2);
  const verdict: Verdict = low > 0 ? "mieux" : high < 0 ? "moins-bien" : "incertain";
  return {
    diff: Math.round(d * 100),
    low: Math.round(low * 100),
    high: Math.round(high * 100),
    verdict,
    needed: verdict === "incertain" ? sampleNeeded(p1, p2) : null,
  };
}

/** Taille d'échantillon par groupe pour détecter l'écart p1 → p2 (risque 5 %, puissance 80 %). */
export function sampleNeeded(p1: number, p2: number): number | null {
  const d = Math.abs(p2 - p1);
  if (d < 0.05) return null;
  const n = ((Z95 + Z80_POWER) ** 2 * (p1 * (1 - p1) + p2 * (1 - p2))) / (d * d);
  return Math.min(2000, Math.ceil(n));
}

export function median(values: number[]): number | null {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
}

/** Durée lisible : « 8,4 s ». */
export function seconds(ms: number | null): string {
  return ms == null ? "—" : `${(ms / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} s`;
}
