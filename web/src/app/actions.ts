"use server";

import path from "node:path";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { applyDemoV2, seedDemo } from "@/lib/demo";
import { copyUpload, removeUpload, writeUpload } from "@/lib/media";
import { startAgentCheck } from "@/lib/agents";
import { capturePage } from "@/lib/capture";
import { analyzeRepo, type RepoAnalysis } from "@/lib/github";
import { openTestSession, revealTest, sealBet } from "@/lib/commands";
import { startDiagnostic } from "@/lib/diagnostic";
import { generateFixV2 } from "@/lib/fix-v2";
import { reviewMission } from "@/lib/mission-review";
import { createPersona, customPersonas, deletePersona } from "@/lib/persona-store";
import { initialsOf } from "@/lib/persona-text";
import { startPanel } from "@/lib/panel";
import {
  closeAllSessions,
  createTest,
  deleteTest,
  getTest,
  isDescendant,
  newId,
  setHypothesisFeedback,
  updateTest,
} from "@/lib/repo";
import type { CorrectZone, Format, Hypothesis, MissionReview, Rect, RiskZone, SessionMode } from "@/lib/types";

/* Mutations. Chaque action vérifie l'ordre du parcours (DEC-03) côté serveur, pas seulement dans l'interface. */

const clamp01 = (n: number) => Math.min(1, Math.max(0, Number(n) || 0));
const cleanRect = (r: Rect): Rect => ({ x: clamp01(r.x), y: clamp01(r.y), w: clamp01(r.w), h: clamp01(r.h) });

export async function newTestAction() {
  const t = createTest({ title: "Nouveau test" });
  redirect(`/tests/${t.id}/mission`);
}

export async function saveMissionAction(
  id: string,
  input: { title: string; format: Format; mission: string; missionShort: string; correctZones: CorrectZone[]; guessLabel?: "devine" | "hasard"; eyeTracking?: boolean },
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
    guessLabel: input.guessLabel === "hasard" ? "hasard" : "devine",
    eyeTracking: Boolean(input.eyeTracking),
  });
  return { ok: true, savedAt: new Date().toISOString() };
}

/**
 * Version précédente (DEC-54) : simple lien de parenté, modifiable à tout moment, même après le scellé.
 * Il ne touche ni la maquette, ni la mission, ni le pari : il sert seulement à comparer.
 */
export async function setPreviousVersionAction(id: string, parentId: string | null): Promise<{ ok: boolean; error?: string }> {
  const t = getTest(id);
  if (!t) return { ok: false, error: "Test introuvable" };
  if (parentId) {
    const p = getTest(parentId);
    if (!p) return { ok: false, error: "Cette version n'existe plus." };
    if (parentId === id || isDescendant(parentId, id)) return { ok: false, error: "Une version ne peut pas précéder sa propre suite." };
  }
  updateTest(id, { parentId });
  refresh();
  return { ok: true };
}

export async function seedDemoAction() {
  await seedDemo();
  redirect("/tests");
}

export async function deleteTestAction(id: string) {
  const t = getTest(id);
  deleteTest(id);
  // L'image n'est plus référencée par aucun test : on l'efface aussi du disque.
  if (t?.image) await removeUpload(t.image);
  redirect("/tests");
}

export async function renameTestAction(id: string, title: string) {
  const clean = title.trim().slice(0, 80);
  if (clean && getTest(id)) updateTest(id, { title: clean });
  refresh();
}

/** Dupliquer : l'issue de secours d'un pari scellé. Nouveau brouillon, même maquette et mission. */
export async function duplicateTestAction(id: string) {
  const t = getTest(id);
  if (!t) redirect("/tests");
  const copy = createTest({ title: `Copie de ${t.title}`.slice(0, 80), format: t.format, mission: t.mission, parentId: t.id });
  let image: string | null = null;
  if (t.image) {
    image = `${copy.id}-${newId()}${path.extname(t.image)}`;
    await copyUpload(t.image, image);
  }
  updateTest(copy.id, { image, imageSource: t.imageSource, imageW: t.imageW, imageH: t.imageH, missionShort: t.missionShort, correctZones: t.correctZones });
  redirect(`/tests/${copy.id}/mission`);
}

export async function sealBetAction(id: string, input: { rate: number; risks: RiskZone[] }): Promise<{ ok: boolean; error?: string }> {
  const res = sealBet(id, input);
  if (!res.ok) return res;
  redirect(`/tests/${id}/panel`);
}

export async function startPanelAction(id: string, passes: number): Promise<{ ok: boolean; error?: string }> {
  const t = getTest(id);
  if (!t?.sealedAt) return { ok: false, error: "Scelle d'abord ton pari." };
  if (!process.env.OPENROUTER_API_KEY) return { ok: false, error: "Clé OpenRouter absente : ajoute OPENROUTER_API_KEY dans web/.env.local, puis relance le serveur." };
  startPanel(t, Math.min(10, Math.max(1, Math.round(passes))));
  refresh();
  return { ok: true };
}

export async function openSessionAction(id: string, mode: SessionMode, label: string, code: string, options: { target?: number | null; closesAt?: string | null } = {}) {
  const res = openTestSession(id, mode, label, code, options);
  if (!res.ok) redirect(getTest(id)?.revealedAt ? `/tests/${id}/rapport` : `/tests/${id}/pari`);
  redirect(mode === "live" ? `/tests/${id}/salle` : `/tests/${id}/diffusion?lien=${res.value.code}`);
}

/** Clore et révéler : ferme les séances, fige la date de révélation, lance le diagnostic en coulisse. */
export async function revealAction(id: string) {
  const res = revealTest(id);
  if (!res.ok) return;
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

const NO_KEY = "Clé OpenRouter absente : ajoute OPENROUTER_API_KEY dans web/.env.local, puis relance le serveur.";
const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Relecteur de mission (DEC-36) : l'IA signale et propose, le designer décide. */
export async function reviewMissionAction(id: string, mission: string): Promise<{ ok: true; review: MissionReview } | { ok: false; error: string }> {
  if (!process.env.OPENROUTER_API_KEY) return { ok: false, error: NO_KEY };
  const t = getTest(id);
  if (!t) return { ok: false, error: "Test introuvable" };
  if (!mission.trim()) return { ok: false, error: "Écris d'abord une mission." };
  try {
    return { ok: true, review: (await reviewMission(t, mission.trim().slice(0, 200))).review };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

/** Compatibilité agents (DEC-37). Comme le panel, après le pari scellé ; résultats montrés au rapport. */
export async function startAgentsAction(id: string): Promise<{ ok: boolean; error?: string }> {
  if (!process.env.OPENROUTER_API_KEY) return { ok: false, error: NO_KEY };
  const t = getTest(id);
  if (!t?.sealedAt) return { ok: false, error: "Scelle d'abord ton pari." };
  try {
    startAgentCheck(t);
  } catch (e) {
    return { ok: false, error: message(e) };
  }
  refresh();
  return { ok: true };
}

/** Correctif v2 généré (DEC-38) : nouvelle maquette retouchée par l'IA, à vérifier dans D2. */
export async function generateV2Action(id: string, hypothesisIndex: number): Promise<{ ok: false; error: string }> {
  if (!process.env.OPENROUTER_API_KEY) return { ok: false, error: NO_KEY };
  let v2Id: string;
  try {
    v2Id = (await generateFixV2(id, hypothesisIndex)).test.id;
  } catch (e) {
    return { ok: false, error: message(e) };
  }
  redirect(`/tests/${v2Id}/mission`);
}

/** Source GitHub (DEC-46) : lecture du dépôt public, écrans, audit, propositions de l'IA. */
export async function analyzeRepoAction(repo: string): Promise<{ ok: true; analysis: RepoAnalysis } | { ok: false; error: string }> {
  try {
    return { ok: true, analysis: await analyzeRepo(repo) };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

/** Le designer valide une proposition (DEC-20) : nouveau test, capture de la préproduction si on a son adresse. */
export async function createFromProposalAction(input: {
  repo: string;
  route: string;
  mission: string;
  previewUrl: string;
  format: Format;
}): Promise<{ ok: true; id: string; warning: string | null } | { ok: false; error: string }> {
  const name = input.repo.split("/").pop() ?? input.repo;
  const t = createTest({ title: `${name} · ${input.route}`.slice(0, 80), format: input.format, mission: input.mission.slice(0, 200) });
  if (!input.previewUrl.trim() || input.route.includes(":")) {
    return { ok: true, id: t.id, warning: input.route.includes(":") ? "Écran à paramètre : importe une capture d'un cas réel." : null };
  }
  try {
    const target = new URL(input.route.replace(/^\//, ""), input.previewUrl.trim().replace(/\/?$/, "/")).href;
    const cap = await capturePage(target, input.format);
    const file = `${t.id}-${newId()}.png`;
    await writeUpload(file, cap.png);
    updateTest(t.id, { image: file, imageSource: "url", imageW: cap.width, imageH: cap.height, sourceUrl: cap.finalUrl, pageElements: cap.elements, audit: cap.audit });
    return { ok: true, id: t.id, warning: null };
  } catch (e) {
    return { ok: true, id: t.id, warning: `Capture impossible (${message(e)}) : importe l'écran à la main.` };
  }
}

/** Personas du designer (DEC-47) : des curseurs de comportement et un texte pour le modèle. */
export async function createPersonaAction(input: { name: string; aisance: number; rythme: number; vue: number; tags: string[]; behavior: string }): Promise<{ ok: boolean; error?: string }> {
  const name = input.name.trim().slice(0, 30);
  const behavior = input.behavior.trim().slice(0, 600);
  if (!name) return { ok: false, error: "Donne un nom à ton persona." };
  if (behavior.length < 20) return { ok: false, error: "Décris son comportement en une ou deux phrases." };
  if (customPersonas().length >= 6) return { ok: false, error: "Six personas à toi au plus : le panel coûterait trop cher." };
  const clamp = (n: number) => Math.min(100, Math.max(0, Math.round(Number(n) || 0)));
  createPersona({
    name,
    initials: initialsOf(name),
    traits: { aisance: clamp(input.aisance), rythme: clamp(input.rythme), vue: clamp(input.vue) },
    tags: input.tags.map((t) => t.trim().slice(0, 30)).filter(Boolean).slice(0, 4),
    behavior,
  });
  refresh();
  return { ok: true };
}

export async function deletePersonaAction(id: string) {
  // Les personas de base ne sont pas en base : seuls ceux du designer peuvent être retirés.
  if (id.startsWith("perso-")) deletePersona(id);
  refresh();
}
