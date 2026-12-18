"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { applyDemoV2, seedDemo } from "@/lib/demo";
import { startDiagnostic } from "@/lib/diagnostic";
import { startPanel } from "@/lib/panel";
import {
  closeAllSessions,
  createTest,
  deleteTest,
  getTest,
  latestDiagnostic,
  listAnswers,
  openSession,
  setHypothesisFeedback,
  updateTest,
} from "@/lib/repo";
import type { CorrectZone, Format, Hypothesis, Rect, RiskZone, SessionMode } from "@/lib/types";

/* Mutations. Chaque action vérifie l'ordre du parcours (DEC-03) côté serveur, pas seulement dans l'interface. */

const clamp01 = (n: number) => Math.min(1, Math.max(0, Number(n) || 0));
const cleanRect = (r: Rect): Rect => ({ x: clamp01(r.x), y: clamp01(r.y), w: clamp01(r.w), h: clamp01(r.h) });

export async function newTestAction() {
  const t = createTest({ title: "Nouveau test" });
  redirect(`/tests/${t.id}/mission`);
}

export async function saveMissionAction(
  id: string,
  input: { title: string; format: Format; mission: string; missionShort: string; correctZones: CorrectZone[] },
): Promise<{ ok: boolean; error?: string; savedAt?: string }> {
  const t = getTest(id);
  if (!t) return { ok: false, error: "Test introuvable" };
  if (t.sealedAt) return { ok: false, error: "Le pari est scellé : la maquette et la mission ne bougent plus." };
  updateTest(id, {
    title: input.title.trim().slice(0, 80) || "Sans titre",
    format: input.format === "desktop" ? "desktop" : "mobile",
    mission: input.mission.trim().slice(0, 200),
    missionShort: input.missionShort.trim().slice(0, 48),
    correctZones: input.correctZones.slice(0, 4).map((z) => ({ ...cleanRect(z), label: z.label.slice(0, 60) })),
  });
  return { ok: true, savedAt: new Date().toISOString() };
}

export async function seedDemoAction() {
  await seedDemo();
  redirect("/tests");
}

export async function deleteTestAction(id: string) {
  deleteTest(id);
  redirect("/tests");
}

export async function sealBetAction(id: string, input: { rate: number; risks: RiskZone[] }): Promise<{ ok: boolean; error?: string }> {
  const t = getTest(id);
  if (!t) return { ok: false, error: "Test introuvable" };
  if (t.sealedAt) return { ok: false, error: "Ce pari est déjà scellé." };
  if (!t.image || !t.mission || !t.correctZones.length) return { ok: false, error: "Termine d'abord la maquette et la mission." };
  const rate = Math.round(Number(input.rate));
  if (!(rate >= 0 && rate <= 100)) return { ok: false, error: "Le taux doit être entre 0 et 100 %." };
  const risks = input.risks.slice(0, 3).map((r) => ({ ...cleanRect(r), label: r.label.trim().slice(0, 60), reason: r.reason.trim().slice(0, 140) }));
  if (risks.some((r) => !r.label || !r.reason)) return { ok: false, error: "Chaque zone à risque a besoin d'un nom et d'une raison." };
  updateTest(id, { betRate: rate, betRisks: risks, sealedAt: new Date().toISOString() });
  redirect(`/tests/${id}/panel`);
}

export async function startPanelAction(id: string, passes: number): Promise<{ ok: boolean; error?: string }> {
  const t = getTest(id);
  if (!t?.sealedAt) return { ok: false, error: "Scelle d'abord ton pari (DEC-03)." };
  if (!process.env.OPENROUTER_API_KEY) return { ok: false, error: "Clé OpenRouter absente : ajoute OPENROUTER_API_KEY dans web/.env.local, puis relance le serveur." };
  startPanel(t, Math.min(10, Math.max(1, Math.round(passes))));
  refresh();
  return { ok: true };
}

export async function openSessionAction(id: string, mode: SessionMode, label: string, code: string) {
  const t = getTest(id);
  if (!t?.sealedAt) redirect(`/tests/${id}/pari`);
  if (t.revealedAt) redirect(`/tests/${id}/rapport`);
  const s = openSession(id, mode, label.trim().slice(0, 40) || (mode === "live" ? "Séance en direct" : "Lien partagé"), code.trim().toUpperCase());
  redirect(mode === "live" ? `/tests/${id}/salle` : `/tests/${id}/diffusion?lien=${s.code}`);
}

/** Clore et révéler : ferme les séances, fige la date de révélation, lance le diagnostic en coulisse. */
export async function revealAction(id: string) {
  const t = getTest(id);
  if (!t) redirect("/tests");
  if (!listAnswers(id).length) return;
  closeAllSessions(id);
  if (!t.revealedAt) updateTest(id, { revealedAt: new Date().toISOString() });
  if (!latestDiagnostic(id) && process.env.OPENROUTER_API_KEY) startDiagnostic(id);
  redirect(`/tests/${id}/revelation`);
}

export async function closeSessionsAction(id: string) {
  closeAllSessions(id);
  refresh();
}

export async function startDiagnosticAction(id: string): Promise<{ ok: boolean; error?: string }> {
  if (!process.env.OPENROUTER_API_KEY) return { ok: false, error: "Clé OpenRouter absente : ajoute OPENROUTER_API_KEY dans web/.env.local." };
  const d = startDiagnostic(id);
  if (!d) return { ok: false, error: "Il faut au moins une réponse humaine pour un diagnostic." };
  return { ok: true };
}

export async function feedbackAction(diagnosticId: string, index: number, value: Hypothesis["feedback"]) {
  setHypothesisFeedback(diagnosticId, index, value);
}

/** « Tester ce correctif (v2) » : un nouveau test, même mission, nouvelle maquette à importer (DEC-09). */
export async function duplicateAsV2Action(id: string) {
  const t = getTest(id);
  if (!t) redirect("/tests");
  const base = t.title.replace(/\s+v\d+\b.*$/i, "").replace(/\s+—.*$/, "");
  const v2 = createTest({ title: `${base} v2`, format: t.format, mission: t.mission, parentId: t.id });
  updateTest(v2.id, { missionShort: t.missionShort });
  // Démo de soutenance : la page corrigée est déjà prête (DEC-23).
  if (t.demo || t.title.startsWith("Tarifs v1")) await applyDemoV2(v2.id);
  redirect(`/tests/${v2.id}/mission`);
}
