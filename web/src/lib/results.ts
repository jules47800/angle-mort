import type { Confidence, CorrectZone, Point, Rect, RiskZone } from "./types";

/* Calculs des résultats. Fonctions pures, utilisables côté serveur et côté client. */

/** Marge autour d'une zone, en part de la largeur : un doigt n'est pas un pointeur de souris. */
const TOLERANCE = 0.012;

export function inRect(p: Point, r: Rect, tol = TOLERANCE): boolean {
  return p.x >= r.x - tol && p.x <= r.x + r.w + tol && p.y >= r.y - tol && p.y <= r.y + r.h + tol;
}

export function isSuccess(p: Point, zones: CorrectZone[]): boolean {
  return zones.some((z) => inRect(p, z));
}

export const pct = (part: number, total: number) => (total ? Math.round((part / total) * 100) : 0);

export type Click = Point & { confidence: Confidence; success: boolean };

export type Cluster = {
  /** Identifiant du groupe : c0 (bonne réponse), r1 (zone à risque), p0 (groupe de proximité). */
  key: string;
  x: number;
  y: number;
  count: number;
  success: number;
  sure: number;
  sureFail: number;
  label: string;
  /** Code de la zone à risque du pari qui contient ce groupe (R1, R2…), sinon null. */
  risk: string | null;
  correct: boolean;
};

/** Zone nommée qui contient le point : d'abord les bonnes réponses, puis les zones à risque du pari. */
export function zoneKey(p: Point, correctZones: CorrectZone[], risks: RiskZone[]): string | null {
  const c = correctZones.findIndex((z) => inRect(p, z));
  if (c >= 0) return `c${c}`;
  const r = risks.findIndex((z) => inRect(p, z));
  return r >= 0 ? `r${r}` : null;
}

/**
 * Regroupe les clics. Les zones nommées par le designer (bonne réponse, zones à risque) servent
 * de zones d'intérêt ; les autres clics sont regroupés par proximité, la distance étant mesurée
 * en largeurs d'image (l'axe vertical remis à l'échelle par le ratio de l'image).
 */
export function clusterClicks(clicks: Click[], aspect: number, correctZones: CorrectZone[], risks: RiskZone[], radius = 0.09): Cluster[] {
  const groups = new Map<string, Click[]>();
  const loose: { sx: number; sy: number; items: Click[] }[] = [];
  const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, (a.y - b.y) * aspect);
  for (const c of clicks) {
    const key = zoneKey(c, correctZones, risks);
    if (key) {
      groups.set(key, [...(groups.get(key) ?? []), c]);
      continue;
    }
    let best: (typeof loose)[number] | null = null;
    let bestD = radius;
    for (const g of loose) {
      const d = dist(c, { x: g.sx / g.items.length, y: g.sy / g.items.length });
      if (d <= bestD) {
        best = g;
        bestD = d;
      }
    }
    if (best) {
      best.items.push(c);
      best.sx += c.x;
      best.sy += c.y;
    } else loose.push({ sx: c.x, sy: c.y, items: [c] });
  }
  loose.sort((a, b) => b.items.length - a.items.length).forEach((g, i) => groups.set(`p${i}`, g.items));

  return [...groups.entries()]
    .map(([key, items]) => {
      const success = items.filter((i) => i.success).length;
      const index = Number(key.slice(1));
      return {
        key,
        x: items.reduce((s, i) => s + i.x, 0) / items.length,
        y: items.reduce((s, i) => s + i.y, 0) / items.length,
        count: items.length,
        success,
        sure: items.filter((i) => i.confidence === "sur").length,
        sureFail: items.filter((i) => i.confidence === "sur" && !i.success).length,
        label: key.startsWith("c") ? correctZones[index].label : key.startsWith("r") ? risks[index].label : `zone ${String.fromCharCode(65 + index)}`,
        risk: key.startsWith("r") ? `R${index + 1}` : null,
        correct: key.startsWith("c"),
      };
    })
    .sort((a, b) => b.count - a.count);
}

/** Groupe d'un point quelconque (une réponse du panel, par exemple) parmi des groupes existants. */
export function clusterOf(p: Point, clusters: Cluster[], aspect: number, correctZones: CorrectZone[], risks: RiskZone[], radius = 0.09): Cluster | null {
  const key = zoneKey(p, correctZones, risks);
  if (key) return clusters.find((c) => c.key === key) ?? null;
  return clusters.find((c) => c.key.startsWith("p") && Math.hypot(c.x - p.x, (c.y - p.y) * aspect) <= radius) ?? null;
}

export type Matrix = { sureFail: number; sureOk: number; unsureFail: number; unsureOk: number };

/** Sûr = « Sans aucun doute » ; hésitant = « Je pense » ou « J'ai deviné ». */
export function matrixOf(clicks: Click[]): Matrix {
  const m = { sureFail: 0, sureOk: 0, unsureFail: 0, unsureOk: 0 };
  for (const c of clicks) {
    const sure = c.confidence === "sur";
    if (sure && !c.success) m.sureFail++;
    else if (sure) m.sureOk++;
    else if (!c.success) m.unsureFail++;
    else m.unsureOk++;
  }
  return m;
}

export type Results = {
  n: number;
  success: number;
  rate: number;
  bet: number | null;
  gap: number | null;
  matrix: Matrix;
  clusters: Cluster[];
  /** Le groupe qui concentre le plus de « sûrs mais ratés » : l'angle mort. */
  blindSpot: Cluster | null;
  /** Le pari avait-il désigné la zone de l'angle mort ? Code de la zone ou null. */
  betCaught: string | null;
  panel: {
    n: number;
    success: number;
    rate: number;
    sureFail: number;
    /** Réponses simulées tombées dans le piège (ratées, dans le groupe de l'angle mort). */
    trapped: number;
    /** Dont « sûr » : l'équivalent simulé de l'angle mort. */
    sureTrapped: number;
    /** Le panel a-t-il vu l'angle mort ? Au moins la moitié de la proportion humaine. */
    sawBlindSpot: boolean;
  } | null;
};

export function computeResults(input: {
  humans: Click[];
  panel: Click[] | null;
  aspect: number;
  correctZones: CorrectZone[];
  risks: RiskZone[];
  bet: number | null;
}): Results {
  const { humans, panel, aspect, correctZones, risks, bet } = input;
  const success = humans.filter((h) => h.success).length;
  const rate = pct(success, humans.length);
  // Un participant de parcours peut finir sans geste (DEC-61) : il compte dans le taux, pas dans les groupes de clics.
  const clusters = clusterClicks(
    humans.filter((h) => h.x != null && h.y != null),
    aspect,
    correctZones,
    risks,
  );
  const withSureFail = clusters.filter((c) => c.sureFail > 0).sort((a, b) => b.sureFail - a.sureFail);
  const blindSpot = withSureFail[0] ?? null;
  const inBlind = (p: Click) => !p.success && blindSpot != null && clusterOf(p, clusters, aspect, correctZones, risks)?.key === blindSpot.key;
  const trapped = panel ? panel.filter(inBlind) : [];
  const sureTrapped = trapped.filter((p) => p.confidence === "sur").length;
  return {
    n: humans.length,
    success,
    rate,
    bet,
    gap: bet == null || !humans.length ? null : rate - bet,
    matrix: matrixOf(humans),
    clusters,
    blindSpot,
    betCaught: blindSpot?.risk ?? null,
    panel:
      panel && panel.length
        ? {
            n: panel.length,
            success: panel.filter((p) => p.success).length,
            rate: pct(panel.filter((p) => p.success).length, panel.length),
            sureFail: matrixOf(panel).sureFail,
            trapped: trapped.length,
            sureTrapped,
            sawBlindSpot: blindSpot != null && humans.length > 0 && sureTrapped / panel.length >= (0.5 * blindSpot.sureFail) / humans.length,
          }
        : null,
  };
}

/** Écart signé en points, avec le vrai signe moins typographique. */
export function signed(n: number): string {
  if (n === 0) return "0";
  return n > 0 ? `+${n}` : `−${Math.abs(n)}`;
}

/** Met en minuscule la première lettre d'un libellé repris au milieu d'une phrase (sauf sigle). */
export function inSentence(label: string): string {
  // Groupe sans nom (« zone A ») : il lui faut un article pour se lire dans une phrase.
  if (/^zone [A-Z]$/.test(label)) return `la ${label}`;
  if (label.length > 1 && label[1] === label[1].toUpperCase() && /[A-Z]/.test(label[1])) return label;
  return label.charAt(0).toLowerCase() + label.slice(1);
}
