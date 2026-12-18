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

/** Sceller le pari (DEC-02, DEC-03) : irréversible, et seulement une fois la mission prête. */
export function sealBet(id: string, input: { rate: number; risks: RiskZone[] }): Result {
  const t = getTest(id);
  if (!t) return { ok: false, error: "Test introuvable" };
  if (t.sealedAt) return { ok: false, error: "Ce pari est déjà scellé." };
  if (t.prototypeId) {
    // Test de parcours (DEC-61) : il faut un départ, une arrivée, et un chemin qui y mène.
    const proto = getPrototype(t.prototypeId);
    if (!proto || !t.startScreen || !t.goalScreens.length || !t.image || !t.mission) return { ok: false, error: "Termine d'abord la mission, l'écran de départ et l'écran d'arrivée." };
    if (!shortestPath(graphOf(proto.html), t.startScreen, t.goalScreens))
      return { ok: false, error: "Aucun chemin ne mène du départ à l'arrivée : relie un élément dans l'éditeur du parcours avant de parier." };
  } else if (!t.image || !t.mission || !t.correctZones.length) return { ok: false, error: "Termine d'abord la maquette, la mission et la bonne réponse." };
  const rate = Math.round(Number(input.rate));
  if (!(rate >= 0 && rate <= 100)) return { ok: false, error: "Le taux doit être entre 0 et 100 %." };
  const risks = input.risks.slice(0, 3).map((r) => ({ ...cleanRect(r), label: r.label.trim().slice(0, 60), reason: r.reason.trim().slice(0, 140) }));
  if (risks.some((r) => !r.label || !r.reason)) return { ok: false, error: "Chaque zone à risque a besoin d'un nom et d'une raison." };
  updateTest(id, { betRate: rate, betRisks: risks, sealedAt: new Date().toISOString() });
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
  if (!t.sealedAt) return { ok: false, error: "Scelle d'abord le pari." };
  if (t.revealedAt) return { ok: false, error: "Ce test est déjà révélé." };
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
