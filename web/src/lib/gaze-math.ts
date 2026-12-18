import type { Point, Rect } from "./types";

/*
 * Suivi du regard (IDEE-02, DEC-52) : calculs purs, testés.
 * Une webcam ne donne qu'une estimation grossière : on s'en sert pour une seule question,
 * « le participant a-t-il regardé la bonne réponse avant de toucher ailleurs ? », pas pour une carte fine.
 */

export type Landmark = { x: number; y: number };
export type GazeSample = Point & { t: number };

// Repères du maillage MediaPipe (478 points, iris compris).
const R = { outer: 33, inner: 133, top: 159, bottom: 145, iris: 468 };
const L = { outer: 263, inner: 362, top: 386, bottom: 374, iris: 473 };
const NOSE = 1;

/** Position de l'iris dans chaque œil (0 à 1) et position de la tête : 5 caractéristiques. */
export function gazeFeatures(lm: Landmark[]): number[] | null {
  if (lm.length < 478) return null;
  const eye = (e: typeof R) => {
    const x0 = Math.min(lm[e.outer].x, lm[e.inner].x);
    const x1 = Math.max(lm[e.outer].x, lm[e.inner].x);
    const h = lm[e.bottom].y - lm[e.top].y;
    if (x1 - x0 < 1e-4 || Math.abs(h) < 1e-4) return null;
    return [(lm[e.iris].x - x0) / (x1 - x0), (lm[e.iris].y - lm[e.top].y) / h];
  };
  const r = eye(R);
  const l = eye(L);
  if (!r || !l) return null;
  return [(r[0] + l[0]) / 2, (r[1] + l[1]) / 2, lm[NOSE].x, lm[NOSE].y, 1];
}

/** Résout A·x = b par élimination de Gauss (petits systèmes). */
function solve(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    const d = M[c][c] || 1e-12;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c] / d;
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((row, i) => row[n] / (row[i] || 1e-12));
}

/** Régression ridge : des caractéristiques du regard vers un point de l'écran (0 à 1). */
export function fitGaze(features: number[][], targets: Point[], lambda = 1e-3): { wx: number[]; wy: number[] } {
  const k = features[0].length;
  const XtX = Array.from({ length: k }, (_, i) => Array.from({ length: k }, (_, j) => features.reduce((s, f) => s + f[i] * f[j], 0) + (i === j && i < k - 1 ? lambda : 0)));
  const Xty = (axis: "x" | "y") => Array.from({ length: k }, (_, i) => features.reduce((s, f, n) => s + f[i] * targets[n][axis], 0));
  return { wx: solve(XtX, Xty("x")), wy: solve(XtX, Xty("y")) };
}

export function predictGaze(model: { wx: number[]; wy: number[] }, f: number[]): Point {
  const dot = (w: number[]) => w.reduce((s, wi, i) => s + wi * f[i], 0);
  return { x: dot(model.wx), y: dot(model.wy) };
}

/** Ramène un point de l'écran (0 à 1) dans le repère de la maquette ; null s'il tombe en dehors. */
export function toImage(p: Point, viewport: { w: number; h: number }, img: { left: number; top: number; width: number; height: number }): Point | null {
  const x = (p.x * viewport.w - img.left) / img.width;
  const y = (p.y * viewport.h - img.top) / img.height;
  return x >= 0 && x <= 1 && y >= 0 && y <= 1 ? { x, y } : null;
}

/**
 * Verdict pour un participant qui s'est trompé : a-t-il regardé une bonne réponse avant son geste ?
 * « vue » = vue mais pas choisie (un problème de compréhension) ; « pas_vue » = jamais regardée (un problème de visibilité).
 * La zone est élargie (tolérance) parce que la webcam est imprécise ; il faut au moins 2 échantillons dedans.
 */
export function gazeVerdict(samples: GazeSample[], zones: Rect[], tolerance = 0.04): "vue" | "pas_vue" | "inconnu" {
  if (samples.length < 5) return "inconnu";
  const inside = samples.filter((s) => zones.some((z) => s.x >= z.x - tolerance && s.x <= z.x + z.w + tolerance && s.y >= z.y - tolerance && s.y <= z.y + z.h + tolerance));
  return inside.length >= 2 ? "vue" : "pas_vue";
}

/** Résumé du regard pour un test : parmi les participants trompés et suivis, vue ou pas vue. */
export function gazeSummary(humans: { success: boolean; confidence: string; gaze: GazeSample[] | null }[], zones: Rect[]) {
  const tracked = humans.filter((h) => (h.gaze?.length ?? 0) >= 5);
  const failed = tracked.filter((h) => !h.success);
  const count = (list: typeof tracked) => {
    const v = list.map((h) => gazeVerdict(h.gaze ?? [], zones));
    return { vue: v.filter((x) => x === "vue").length, pasVue: v.filter((x) => x === "pas_vue").length };
  };
  return { tracked: tracked.length, failed: failed.length, ...count(failed), sureFailed: count(failed.filter((h) => h.confidence === "sur")) };
}
