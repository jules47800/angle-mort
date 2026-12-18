import "server-only";
import { startDiagnostic } from "./diagnostic";
import { graphOf, shortestPath } from "./prototype";
import { closeAllSessions, getPrototype, getTest, latestDiagnostic, listAnswers, openSession, updateTest } from "./repo";
import type { Rect, RiskZone, Session, SessionMode } from "./types";

/*
 * Les règles du parcours, partagées par l'interface (actions serveur) et le serveur MCP :
 * un agent IA ne doit pas pouvoir contourner ce qu'un humain ne peut pas faire (DEC-35).
 */

export type Result<T = undefined> = { ok: true; value: T } | { ok: false; error: string };

const clamp01 = (n: number) => Math.min(1, Math.max(0, Number(n) || 0));
export const cleanRect = (r: Rect): Rect => ({ x: clamp01(r.x), y: clamp01(r.y), w: clamp01(r.w), h: clamp01(r.h) });

/** Le test est-il prêt à être figé (mission, maquette ou prototype, bonne réponse ou chemin) ? */
function readiness(t: NonNullable<ReturnType<typeof getTest>>): string | null {
  if (t.prototypeId) {
    const proto = getPrototype(t.prototypeId);
    if (!proto || !t.startScreen || !t.goalScreens.length || !t.image || !t.mission) return "Termine d'abord la mission, l'écran de départ et l'écran d'arrivée.";
    if (!shortestPath(graphOf(proto.html), t.startScreen, t.goalScreens))
      return "Aucun chemin ne mène du départ à l'arrivée : relie un élément dans l'éditeur du parcours avant de parier.";
    return null;
  }
  return !t.image || !t.mission || !t.correctZones.length ? "Termine d'abord la maquette, la mission et la bonne réponse." : null;
}

/**
 * Figer un test sans pari (DEC-64) : le studio peut partager le lien tout de suite. Rien n'est visible
 * avant la révélation (ni réponses, ni panel), donc le pari peut encore venir ensuite, sans ancrage.
 */
export function freezeTest(id: string): Result {
  const t = getTest(id);
  if (!t) return { ok: false, error: "Test introuvable" };
  if (t.sealedAt) return { ok: true, value: undefined };
  const missing = readiness(t);
  if (missing) return { ok: false, error: missing };
  updateTest(id, { sealedAt: new Date().toISOString() });
  return { ok: true, value: undefined };
}

/**
 * Sceller le pari (DEC-02, DEC-03) : irréversible, et seulement une fois la mission prête.
 * Après un partage direct (DEC-64), le pari peut être posé jusqu'à la révélation, une seule fois.
 */
export function sealBet(id: string, input: { rate: number; risks: RiskZone[] }): Result {
  const t = getTest(id);
  if (!t) return { ok: false, error: "Test introuvable" };
  if (t.revealedAt) return { ok: false, error: "Ce test est déjà révélé : trop tard pour parier." };
  if (t.betRate != null) return { ok: false, error: "Ce pari est déjà scellé." };
  const missing = t.sealedAt ? null : readiness(t);
  if (missing) return { ok: false, error: missing };
  const rate = Math.round(Number(input.rate));
  if (!(rate >= 0 && rate <= 100)) return { ok: false, error: "Le taux doit être entre 0 et 100 %." };
  const risks = input.risks.slice(0, 3).map((r) => ({ ...cleanRect(r), label: r.label.trim().slice(0, 60), reason: r.reason.trim().slice(0, 140) }));
  if (risks.some((r) => !r.label || !r.reason)) return { ok: false, error: "Chaque zone à risque a besoin d'un nom et d'une raison." };
  const now = new Date().toISOString();
  updateTest(id, { betRate: rate, betRisks: risks, betAt: now, sealedAt: t.sealedAt ?? now });
  return { ok: true, value: undefined };
}

/** Ouvrir une séance live ou un lien (DEC-22), seulement après le pari et avant la révélation. */
export function openTestSession(
  id: string,
  mode: SessionMode,
  label: string,
  code = "",
  options: { target?: number | null; closesAt?: string | null } = {},
): Result<Session> {
  const t = getTest(id);
  if (!t) return { ok: false, error: "Test introuvable" };
  if (t.revealedAt) return { ok: false, error: "Ce test est déjà révélé." };
  // Le pari est facultatif (DEC-64) : ouvrir un lien suffit à figer le test.
  if (!t.sealedAt) {
    const frozen = freezeTest(id);
    if (!frozen.ok) return frozen;
  }
  const target = options.target && options.target > 0 ? Math.min(10_000, Math.round(options.target)) : null;
  const closesAt = options.closesAt && !Number.isNaN(Date.parse(options.closesAt)) ? new Date(options.closesAt).toISOString() : null;
  if (closesAt && Date.parse(closesAt) <= Date.now()) return { ok: false, error: "La date de clôture est déjà passée." };
  const s = openSession(id, mode, label.trim().slice(0, 40) || (mode === "live" ? "Séance en direct" : "Lien partagé"), code.trim().toUpperCase(), { target, closesAt });
  return { ok: true, value: s };
}

/** Clore et révéler (DEC-04) : ferme les séances, fige la date, lance le diagnostic en coulisse (DEC-31). */
export function revealTest(id: string): Result {
  const t = getTest(id);
  if (!t) return { ok: false, error: "Test introuvable" };
  if (!listAnswers(id).length) return { ok: false, error: "Il faut au moins une réponse humaine pour révéler." };
  closeAllSessions(id);
  if (!t.revealedAt) updateTest(id, { revealedAt: new Date().toISOString() });
  if (!latestDiagnostic(id) && process.env.OPENROUTER_API_KEY) startDiagnostic(id);
  return { ok: true, value: undefined };
}
