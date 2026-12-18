"use server";

import path from "node:path";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { applyDemoV2, seedDemo } from "@/lib/demo";
import { copyUpload, removeUpload, writeUpload } from "@/lib/media";
import { startAgentCheck } from "@/lib/agents";
import { capturePage } from "@/lib/capture";
import { analyzeRepo, type RepoAnalysis } from "@/lib/github";
import { freezeTest, openTestSession, revealTest, sealBet } from "@/lib/commands";
import { startDiagnostic } from "@/lib/diagnostic";
import { generateFixV2 } from "@/lib/fix-v2";
import { reviewMission } from "@/lib/mission-review";
import { createPersona, customPersonas, deletePersona } from "@/lib/persona-store";
import { initialsOf } from "@/lib/persona-text";
import { startPanel } from "@/lib/panel";
import { joinBase } from "@/lib/network";
import { sanitizePrototypeHtml, screensOf } from "@/lib/prototype";
import { renderPrototype } from "@/lib/prototype-render";
import { applyJourney } from "@/lib/studio";
import {
  closeAllSessions,
  clonePrototype,
  createTest,
  deletePrototype,
  deleteTest,
  getPrototype,
  getTest,
  latestRun,
  listSessions,
  testsUsingPrototype,
  updatePrototype,
  uploadInUse,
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
  // Test de parcours (DEC-61) : format, bon premier pas et regard viennent du prototype, pas de l'éditeur.
  if (t.prototypeId) {
    updateTest(id, {
      title: input.title.trim().slice(0, 80) || "Sans titre",
      mission: input.mission.trim().slice(0, 200),
      missionShort: input.missionShort.trim().slice(0, 48),
      guessLabel: input.guessLabel === "hasard" ? "hasard" : "devine",
    });
    return { ok: true, savedAt: new Date().toISOString() };
  }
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
  // L'image n'est plus référencée par aucun test ni prototype : on l'efface aussi du disque.
  if (t?.image && !uploadInUse(t.image)) await removeUpload(t.image);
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
  const shared = listSessions(id).length > 0;
  const res = sealBet(id, input);
  if (!res.ok) return res;
  // Pari posé après le partage (DEC-64) : on retourne suivre les réponses.
  redirect(shared ? `/tests/${id}/diffusion` : `/tests/${id}/panel`);
}

/** Continuer sans parier (DEC-64) : le test est figé, le panel IA et la diffusion suivent. */
export async function skipBetAction(id: string): Promise<{ ok: boolean; error?: string }> {
  const res = freezeTest(id);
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

/* ---------- Studio IA et tests de parcours (DEC-61) ---------- */

/**
 * « Créer le lien » (DEC-64) : le test est figé et son lien ouvert, en un geste. Le pari est facultatif :
 * s'il est donné, il est scellé au même moment ; le panel IA part en coulisse si demandé.
 */
export async function shareAction(
  id: string,
  rate: number | null,
  withPanel: boolean,
): Promise<{ ok: true; code: string; url: string } | { ok: false; error: string }> {
  if (rate != null) {
    const sealed = sealBet(id, { rate, risks: [] });
    if (!sealed.ok) return sealed;
  }
  const res = openTestSession(id, "link", "Lien partagé", "");
  if (!res.ok) return res;
  if (withPanel && process.env.OPENROUTER_API_KEY && !latestRun(id)) startPanel(getTest(id)!, 2);
  const h = await headers();
  refresh();
  return { ok: true, code: res.value.code, url: `${joinBase(h.get("host"), h.get("x-forwarded-proto"))}/${res.value.code}` };
}

/** Pari posé après le partage, jusqu'à la révélation (DEC-64). */
export async function placeBetAction(id: string, rate: number): Promise<{ ok: boolean; error?: string }> {
  const res = sealBet(id, { rate, risks: [] });
  if (!res.ok) return res;
  refresh();
  return { ok: true };
}

/** Départ et arrivées d'un test de parcours, choisis dans l'éditeur. */
export async function setJourneyAction(id: string, start: string, goals: string[]): Promise<{ ok: boolean; error?: string }> {
  const t = getTest(id);
  if (!t?.prototypeId) return { ok: false, error: "Ce test n'a pas de prototype." };
  if (t.sealedAt) return { ok: false, error: "Le pari est scellé : le parcours ne bouge plus." };
  const proto = getPrototype(t.prototypeId);
  if (!proto || !proto.screens.some((s) => s.id === start)) return { ok: false, error: "Écran de départ introuvable." };
  await applyJourney(id, proto, start, goals.slice(0, 4));
  return { ok: true };
}

/**
 * Relier un élément à un écran (ou retirer le lien), depuis l'éditeur. Le HTML arrive du navigateur :
 * il est nettoyé à nouveau et doit garder exactement les mêmes écrans. Si un autre test scellé utilise
 * ce prototype, on travaille sur une copie : un pari scellé porte sur un prototype figé.
 */
export async function relinkAction(id: string, html: string, screen: string): Promise<{ ok: boolean; error?: string }> {
  const t = getTest(id);
  if (!t?.prototypeId) return { ok: false, error: "Ce test n'a pas de prototype." };
  if (t.sealedAt) return { ok: false, error: "Le pari est scellé : le prototype ne bouge plus." };
  let proto = getPrototype(t.prototypeId);
  if (!proto) return { ok: false, error: "Prototype introuvable." };
  const clean = sanitizePrototypeHtml(html).slice(0, 2_000_000);
  const before = proto.screens.map((s) => s.id).join(",");
  if (screensOf(clean).map((s) => s.id).join(",") !== before) return { ok: false, error: "Les écrans du prototype ont changé : recharge la page." };
  if (!proto.screens.some((s) => s.id === screen)) return { ok: false, error: "Écran introuvable." };
  try {
    const [rendered] = await renderPrototype(clean, proto.format, `proto-${proto.id}`, [screen]);
    const screens = proto.screens.map((s) =>
      s.id === screen && rendered ? { ...s, image: rendered.image, imageW: rendered.imageW, imageH: rendered.imageH, targets: rendered.targets } : s,
    );
    const frozen = testsUsingPrototype(proto.id).some((o) => o.id !== id && o.sealedAt);
    if (frozen) {
      proto = clonePrototype(proto, screens, clean);
      await applyJourney(id, proto, t.startScreen ?? screens[0].id, t.goalScreens);
    } else {
      const old = proto.screens.find((s) => s.id === screen)?.image;
      updatePrototype(proto.id, { html: clean, screens });
      proto = getPrototype(proto.id)!;
      if (old && !uploadInUse(old)) await removeUpload(old);
      // Le bon premier pas de chaque brouillon qui partage ce prototype suit les nouveaux liens.
      for (const other of testsUsingPrototype(proto.id).filter((o) => !o.sealedAt)) await applyJourney(other.id, proto, other.startScreen ?? screens[0].id, other.goalScreens);
    }
    return { ok: true };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

/** Un test de plus sur un prototype existant : le designer écrit sa propre mission. */
export async function newTestOnPrototypeAction(protoId: string) {
  const proto = getPrototype(protoId);
  if (!proto || proto.status !== "done" || !proto.screens.length) redirect("/tests/studio");
  const t = createTest({ title: `${proto.title} · nouveau parcours`.slice(0, 80), format: proto.format });
  await applyJourney(t.id, proto, proto.screens[0].id, []);
  redirect(`/tests/${t.id}/mission`);
}

/** Supprimer une analyse : ses tests brouillons partent avec elle ; les tests scellés gardent leur image de départ. */
export async function deletePrototypeAction(protoId: string) {
  const proto = getPrototype(protoId);
  if (!proto) redirect("/tests/studio");
  for (const t of testsUsingPrototype(protoId)) {
    if (t.sealedAt) continue;
    deleteTest(t.id);
    if (t.image && !uploadInUse(t.image)) await removeUpload(t.image);
  }
  if (testsUsingPrototype(protoId).length) redirect(`/tests/studio/${protoId}?note=${encodeURIComponent("Des tests scellés utilisent encore ce prototype : il est gardé.")}`);
  deletePrototype(protoId);
  for (const sc of proto.screens) if (sc.image && !uploadInUse(sc.image)) await removeUpload(sc.image);
  for (const m of proto.html.matchAll(/\/api\/media\/([A-Za-z0-9._-]+)/g)) if (!uploadInUse(m[1])) await removeUpload(m[1]);
  redirect("/tests/studio");
}
