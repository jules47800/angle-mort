import "server-only";
import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { startAgentCheck } from "./agents";
import { capturePage } from "./capture";
import { analyzeRepo } from "./github";
import { openTestSession, revealTest, sealBet } from "./commands";
import { startDiagnostic } from "./diagnostic";
import { generateFixV2 } from "./fix-v2";
import { imageInfo } from "./image-size";
import { assertPublicUrl } from "./net-guard";
import { loadReport } from "./load";
import { reviewMission } from "./mission-review";
import { writeUpload } from "./media";
import { joinBase } from "./network";
import { estimatePanel, startPanel } from "./panel";
import { personaName } from "./persona-store";
import {
  createTest,
  getTest,
  latestAgentRuns,
  latestDiagnostic,
  latestRun,
  listSessions,
  listTests,
  newId,
  sessionCounts,
  testCounts,
  testState,
  updateTest,
} from "./repo";
import { pct } from "./results";
import { graphOf, shortestPath } from "./prototype";
import { getPrototype, testsUsingPrototype } from "./repo";
import { startStudio } from "./studio";
import type { TestState } from "./types";

/*
 * Serveur MCP d'Angle mort (IDEE-01, DEC-35). Claude ou n'importe quel agent peut créer un test,
 * lancer le panel et les agents, ouvrir une séance et lire la révélation, depuis l'éditeur ou Figma.
 * Il passe par les mêmes règles que l'interface : pas de résultat avant la révélation, pari scellé
 * irréversible, et le pari doit venir du designer, jamais de l'agent.
 */

const INSTRUCTIONS = `Angle mort mesure l'écart entre ce qu'un designer croit de son interface et ce que les gens font.
Point d'entrée principal : le studio IA (studio_generate puis studio_status). À partir d'un dépôt GitHub public, d'une page web ou de code, l'IA recrée l'interface en prototype cliquable et prépare des tests de parcours pré-remplis ; par défaut, les liens de partage sont créés tout de suite et le panel IA est lancé. Le pari du designer (seal_bet) est facultatif, possible jusqu'à la révélation.
Parcours d'un test : 1. maquette et mission (studio_generate, ou create_test pour une simple capture, review_mission) ; 2. pari du designer, facultatif (seal_bet, jusqu'à la révélation) ; 3. panel IA de personas et agents IA (run_panel, run_agents) ; 4. diffusion à des humains (open_session) ; 5. révélation (reveal) ; 6. rapport et diagnostic (get_results, get_diagnostic, generate_fix_v2).
Règles à respecter :
- Le pari appartient au designer. N'appelle seal_bet qu'avec un taux et des zones que l'utilisateur t'a donnés explicitement ; ne propose jamais de chiffre toi-même, ce serait une ancre (DEC-28).
- Les résultats (humains, panel, agents) restent scellés jusqu'à la révélation ; get_status ne donne que des compteurs.
- Le diagnostic propose des hypothèses, pas des verdicts : présente-les comme telles.
- Les coordonnées sont normalisées entre 0 et 1, depuis le coin en haut à gauche de la maquette.`;

const STATE_LABELS: Record<TestState, string> = {
  brouillon: "brouillon",
  scelle: "pari scellé",
  direct: "séance ouverte",
  attente: "séance close, à révéler",
  revele: "révélé",
};

const json = (value: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }] });
const fail = (message: string) => ({ content: [{ type: "text" as const, text: message }], isError: true });
const noKey = () => (process.env.OPENROUTER_API_KEY ? null : fail("Clé OpenRouter absente côté serveur (OPENROUTER_API_KEY dans web/.env.local)."));

const rect = z.object({
  x: z.number().min(0).max(1).describe("Bord gauche, de 0 à 1"),
  y: z.number().min(0).max(1).describe("Bord haut, de 0 à 1"),
  w: z.number().min(0).max(1).describe("Largeur, de 0 à 1"),
  h: z.number().min(0).max(1).describe("Hauteur, de 0 à 1"),
});
const testId = z.string().min(4).max(20).describe("Identifiant du test (voir list_tests)");

async function fetchImage(url: string): Promise<Uint8Array> {
  const res = await fetch(url, { signal: AbortSignal.timeout(20_000), redirect: "error" });
  if (!res.ok) throw new Error(`Téléchargement impossible (${res.status}).`);
  const buf = new Uint8Array(await res.arrayBuffer());
  if (buf.byteLength > 10 * 1024 * 1024) throw new Error("Image trop lourde (10 Mo maximum).");
  return buf;
}

export function buildMcpServer(request?: Request): McpServer {
  // L'adresse vue par le client (en-tête Host), pas celle d'écoute du serveur (0.0.0.0).
  const host = request?.headers.get("host") ?? null;
  const origin = host ? `${request?.headers.get("x-forwarded-proto") ?? "http"}://${host}` : "http://localhost:3000";
  const link = (p: string) => `${origin}${p}`;

  const server = new McpServer({ name: "angle-mort", version: "1.0.0" }, { instructions: INSTRUCTIONS });

  server.registerTool(
    "list_tests",
    {
      title: "Lister les tests",
      description: "Liste les tests du designer, avec leur état. Les taux réels n'apparaissent que pour les tests révélés.",
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true },
    },
    async () =>
      json(
        listTests().map((t) => {
          const state = testState(t, listSessions(t.id));
          const counts = testCounts(t.id);
          const report = state === "revele" ? loadReport(t.id) : null;
          return {
            id: t.id,
            titre: t.title,
            etat: STATE_LABELS[state],
            donnees_fictives: t.demo,
            reponses_humaines: counts.answered,
            pari: t.betRate,
            reel: report ? report.results.rate : null,
            ecart_points: report?.results.gap ?? null,
            lien: link(`/tests/${t.id}/${state === "revele" ? "rapport" : "mission"}`),
          };
        }),
      ),
  );

  server.registerTool(
    "get_test",
    {
      title: "Détail d'un test",
      description: "Mission, état, bonnes réponses, pari (s'il est scellé), séances et avancement du panel. Aucun clic n'est renvoyé avant la révélation.",
      inputSchema: z.object({ id: testId }),
      annotations: { readOnlyHint: true },
    },
    async ({ id }) => {
      const t = getTest(id);
      if (!t) return fail("Test introuvable.");
      const sessions = listSessions(id);
      const run = latestRun(id);
      const agents = latestAgentRuns(id);
      const diag = latestDiagnostic(id);
      const base = joinBase(host, null);
      return json({
        id: t.id,
        titre: t.title,
        etat: STATE_LABELS[testState(t, sessions)],
        format: t.format,
        maquette: t.image ? { largeur: t.imageW, hauteur: t.imageH, retouchee_par_ia: t.imageSource === "ia" } : null,
        mission: t.mission,
        bonnes_reponses: t.correctZones.map((z) => z.label),
        pari: t.sealedAt ? { taux: t.betRate, zones_a_risque: t.betRisks.map((r, i) => ({ code: `R${i + 1}`, nom: r.label, raison: r.reason })) } : "pas encore scellé",
        seances: sessions.map((s) => ({ code: s.code, nom: s.label, type: s.mode, statut: s.status, ...sessionCounts(s.id), lien_participant: `${base}/${s.code}` })),
        panel_ia: run ? { statut: run.status, reponses: run.done, total: run.total } : "non lancé",
        agents_ia: agents.length ? { termines: agents.filter((a) => a.status !== "running").length, total: agents.length } : "non lancés",
        diagnostic: diag ? diag.status : "aucun",
        liens: { maquette: link(`/tests/${id}/mission`), salle: link(`/tests/${id}/salle`), rapport: link(`/tests/${id}/rapport`) },
      });
    },
  );

  server.registerTool(
    "create_test",
    {
      title: "Créer un test",
      description:
        "Crée un test en brouillon à partir d'une maquette (image_url : PNG, JPEG ou WebP publics) ou d'une page web publique (page_url : le robot la capture au format choisi, relève ses éléments cliquables et audite son code). Les bonnes réponses sont facultatives : le designer peut les dessiner ensuite dans l'interface.",
      inputSchema: z.object({
        titre: z.string().min(1).max(80),
        mission: z.string().min(1).max(200).describe("Un objectif d'utilisateur, pas une action dans l'interface"),
        rappel: z.string().max(48).optional().describe("Rappel court affiché pendant le test"),
        image_url: z.string().url().optional().describe("Adresse publique d'une capture d'écran à tester"),
        page_url: z.string().url().optional().describe("Adresse d'une page web publique à capturer"),
        format: z.enum(["mobile", "desktop"]).default("mobile").describe("Format de la capture (page_url)"),
        bonnes_reponses: z.array(rect.extend({ nom: z.string().min(1).max(60) })).max(4).optional(),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    },
    async ({ titre, mission, rappel, image_url, page_url, format, bonnes_reponses }) => {
      if (!image_url === !page_url) return fail("Donne soit image_url (une maquette), soit page_url (une page à capturer).");
      const zones = (bonnes_reponses ?? []).map(({ nom, ...r }) => ({ ...r, label: nom }));
      let patch: Parameters<typeof updateTest>[1];
      let file: { name: string; bytes: Uint8Array };
      try {
        if (page_url) {
          const cap = await capturePage(page_url, format);
          file = { name: `${newId()}.png`, bytes: cap.png };
          patch = { imageSource: "url", imageW: cap.width, imageH: cap.height, format, sourceUrl: cap.finalUrl, pageElements: cap.elements, audit: cap.audit };
        } else {
          await assertPublicUrl(image_url!);
          const bytes = await fetchImage(image_url!);
          const info = imageInfo(bytes);
          if (!info) return fail("Formats acceptés : PNG, JPEG ou WebP.");
          file = { name: `${newId()}.${info.ext}`, bytes };
          patch = { imageSource: "import", imageW: info.width, imageH: info.height, format: info.width > info.height ? "desktop" : "mobile" };
        }
      } catch (e) {
        return fail(e instanceof Error ? e.message : String(e));
      }
      const t = createTest({ title: titre, mission });
      const name = `${t.id}-${file.name}`;
      await writeUpload(name, file.bytes);
      updateTest(t.id, { ...patch, image: name, missionShort: rappel ?? "", correctZones: zones });
      return json({
        id: t.id,
        etape_suivante: bonnes_reponses?.length ? "Le designer peut maintenant parier (seal_bet avec SES chiffres)." : "Le designer doit dessiner la bonne réponse dans l'interface.",
        lien: link(`/tests/${t.id}/mission`),
      });
    },
  );

  server.registerTool(
    "review_mission",
    {
      title: "Faire relire la mission",
      description: "L'IA vérifie que la mission décrit un objectif, ne souffle pas la réponse et ne demande qu'une chose, puis propose une réécriture. Rien n'est modifié.",
      inputSchema: z.object({ id: testId, mission: z.string().max(200).optional().describe("Mission à relire ; par défaut celle du test") }),
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async ({ id, mission }) => {
      const missing = noKey();
      if (missing) return missing;
      const t = getTest(id);
      if (!t) return fail("Test introuvable.");
      try {
        return json((await reviewMission(t, mission ?? t.mission)).review);
      } catch (e) {
        return fail(e instanceof Error ? e.message : String(e));
      }
    },
  );

  server.registerTool(
    "seal_bet",
    {
      title: "Sceller le pari du designer",
      description:
        "Scelle le pari (facultatif) : taux de réussite attendu et 0 à 3 zones à risque avec leur raison. Possible jusqu'à la révélation, une seule fois, IRRÉVERSIBLE. N'utilise que des chiffres donnés explicitement par l'utilisateur dans la conversation, jamais les tiens.",
      inputSchema: z.object({
        id: testId,
        taux: z.number().int().min(0).max(100).describe("Part des participants qui réussiront du premier coup, selon le designer"),
        zones_a_risque: z.array(rect.extend({ nom: z.string().min(1).max(60), raison: z.string().min(1).max(140) })).max(3).default([]),
      }),
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false },
    },
    async ({ id, taux, zones_a_risque }) => {
      const res = sealBet(id, { rate: taux, risks: zones_a_risque.map(({ nom, raison, ...r }) => ({ ...r, label: nom, reason: raison })) });
      return res.ok ? json({ scelle: true, etape_suivante: "run_panel, run_agents, puis open_session." }) : fail(res.error);
    },
  );

  server.registerTool(
    "run_panel",
    {
      title: "Lancer le panel IA",
      description: "Les personas comportementaux (six de base, plus ceux du designer) passent le test plusieurs fois. Les réponses restent scellées jusqu'à la révélation.",
      inputSchema: z.object({ id: testId, passages: z.number().int().min(1).max(10).default(5).describe("Passages par persona") }),
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    },
    async ({ id, passages }) => {
      const missing = noKey();
      if (missing) return missing;
      const t = getTest(id);
      if (!t?.sealedAt) return fail("Le pari doit être scellé avant le panel (DEC-03).");
      const run = startPanel(t, passages);
      const est = estimatePanel(passages);
      return json({ lance: true, reponses_attendues: run.total, cout_estime_euros: Number(est.euros.toFixed(2)), duree_estimee_secondes: est.seconds });
    },
  );

  server.registerTool(
    "run_agents",
    {
      title: "Lancer la vérification agents",
      description: "De vrais agents IA (plusieurs modèles) tentent la mission sur la maquette. Résultats scellés jusqu'à la révélation.",
      inputSchema: z.object({ id: testId }),
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    },
    async ({ id }) => {
      const missing = noKey();
      if (missing) return missing;
      const t = getTest(id);
      if (!t?.sealedAt) return fail("Le pari doit être scellé avant (DEC-03).");
      startAgentCheck(t);
      return json({ lance: true });
    },
  );

  server.registerTool(
    "open_session",
    {
      title: "Ouvrir une séance",
      description: "Ouvre une séance en direct (QR code au vidéoprojecteur) ou un lien à partager. Renvoie l'adresse pour les participants.",
      inputSchema: z.object({
        id: testId,
        type: z.enum(["live", "link"]),
        nom: z.string().max(40).optional(),
        code: z.string().regex(/^[A-Za-z]{3}$/).optional().describe("Code à 3 lettres souhaité, si libre"),
        objectif: z.number().int().min(1).max(10000).optional().describe("La séance se ferme d'elle-même à ce nombre de réponses"),
        cloture: z.string().optional().describe("Date et heure de clôture automatique (ISO 8601), pour un lien"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false },
    },
    async ({ id, type, nom, code, objectif, cloture }) => {
      const res = openTestSession(id, type, nom ?? "", code ?? "", { target: objectif ?? null, closesAt: cloture ?? null });
      if (!res.ok) return fail(res.error);
      return json({ code: res.value.code, lien_participant: `${joinBase(host, null)}/${res.value.code}`, salle: link(`/tests/${id}/salle`) });
    },
  );

  server.registerTool(
    "get_status",
    {
      title: "Suivre un test",
      description: "Compteurs uniquement : participants arrivés et réponses, avancement du panel et des agents. Jamais de clic avant la révélation (DEC-04).",
      inputSchema: z.object({ id: testId }),
      annotations: { readOnlyHint: true },
    },
    async ({ id }) => {
      const t = getTest(id);
      if (!t) return fail("Test introuvable.");
      const run = latestRun(id);
      const agents = latestAgentRuns(id);
      const counts = testCounts(id);
      return json({
        etat: STATE_LABELS[testState(t, listSessions(id))],
        participants_arrives: counts.joined,
        reponses: counts.answered,
        panel_ia: run ? `${run.done} / ${run.total} (${run.status})` : "non lancé",
        agents_ia: agents.length ? `${agents.filter((a) => a.status !== "running").length} / ${agents.length}` : "non lancés",
      });
    },
  );

  server.registerTool(
    "reveal",
    {
      title: "Clore et révéler",
      description: "Ferme les séances ouvertes et révèle les résultats. Lance aussi le diagnostic IA en coulisse.",
      inputSchema: z.object({ id: testId }),
      annotations: { readOnlyHint: false, destructiveHint: true },
    },
    async ({ id }) => {
      const res = revealTest(id);
      return res.ok ? json({ revele: true, presentation: link(`/tests/${id}/revelation`), rapport: link(`/tests/${id}/rapport`) }) : fail(res.error);
    },
  );

  server.registerTool(
    "get_results",
    {
      title: "Lire la révélation",
      description: "Résultats d'un test révélé : pari, panel IA, humains, angle mort (sûrs mais ratés), groupes de clics et agents IA.",
      inputSchema: z.object({ id: testId }),
      annotations: { readOnlyHint: true },
    },
    async ({ id }) => {
      const r = loadReport(id);
      if (!r) return fail("Test introuvable.");
      if (!r.test.revealedAt) return fail("Pas encore révélé : les résultats restent scellés jusqu'à la révélation (DEC-04). Utilise get_status pour les compteurs.");
      const { results } = r;
      return json({
        donnees_fictives: r.test.demo,
        participants: results.n,
        pari: results.bet,
        panel_ia: results.panel ? { taux: results.panel.rate, reponses: results.panel.n, a_vu_l_angle_mort: results.panel.sawBlindSpot } : null,
        humains: { taux: results.rate, reussites: results.success },
        ecart_pari_reel_points: results.gap,
        matrice: {
          surs_mais_rates: results.matrix.sureFail,
          surs_et_reussis: results.matrix.sureOk,
          hesitants_et_rates: results.matrix.unsureFail,
          hesitants_mais_reussis: results.matrix.unsureOk,
        },
        angle_mort: results.blindSpot ? { zone: results.blindSpot.label, surs_mais_rates: results.blindSpot.sureFail, pari_l_avait_vu: results.betCaught } : null,
        groupes_de_clics: results.clusters.slice(0, 6).map((c) => ({ zone: c.label, clics: c.count, part: `${pct(c.count, results.n)} %`, bonne_reponse: c.correct, zone_du_pari: c.risk })),
        agents_ia: r.agents
          .filter((a) => a.status === "done")
          .map((a) => ({ modele: a.model, reussi: a.success, confiance: a.confidence, element: a.element, aurait_repondu: a.answer })),
        personas: [...new Set(r.panelAnswers.map((p) => p.persona))].map((pid) => {
          const own = r.panelAnswers.filter((p) => p.persona === pid);
          return { persona: personaName(pid), reussite: `${own.filter((p) => p.success).length} / ${own.length}` };
        }),
        rapport: link(`/tests/${id}/rapport`),
      });
    },
  );

  server.registerTool(
    "get_diagnostic",
    {
      title: "Lire le diagnostic IA",
      description: "Hypothèses du diagnostic (avec preuves et correctif). Ce sont des hypothèses à vérifier, pas des verdicts.",
      inputSchema: z.object({ id: testId }),
      annotations: { readOnlyHint: true },
    },
    async ({ id }) => {
      const t = getTest(id);
      if (!t) return fail("Test introuvable.");
      if (!t.revealedAt) return fail("Le diagnostic n'existe qu'après la révélation.");
      const d = latestDiagnostic(id);
      if (!d) return fail("Aucun diagnostic : lance run_diagnostic.");
      if (d.status !== "done") return json({ statut: d.status, erreur: d.error });
      return json({
        statut: "termine",
        modele: d.model,
        hypotheses: d.hypotheses.map((h, i) => ({ numero: i, titre: h.titre, angle_mort: h.angle_mort, confiance: h.confiance, preuves: h.preuves, correctif: h.correctif })),
      });
    },
  );

  server.registerTool(
    "run_diagnostic",
    {
      title: "Relancer le diagnostic IA",
      description: "Relance le diagnostic d'un test révélé (utile quand de nouvelles réponses sont arrivées). Résultat à lire avec get_diagnostic.",
      inputSchema: z.object({ id: testId }),
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    },
    async ({ id }) => {
      const missing = noKey();
      if (missing) return missing;
      if (!getTest(id)?.revealedAt) return fail("Le diagnostic n'existe qu'après la révélation.");
      return startDiagnostic(id) ? json({ lance: true, duree_estimee_secondes: 20 }) : fail("Il faut au moins une réponse humaine.");
    },
  );

  server.registerTool(
    "analyze_repo",
    {
      title: "Analyser un dépôt GitHub",
      description:
        "Lit un dépôt GitHub public (lecture seule, aucune copie gardée), repère les écrans, audite le code (accessibilité) et propose les missions de test les plus utiles. Pour créer un test, utilise ensuite create_test avec page_url (préproduction + écran).",
      inputSchema: z.object({ repo: z.string().min(3).describe("github.com/propriétaire/dépôt") }),
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async ({ repo }) => {
      try {
        const a = await analyzeRepo(repo);
        return json({
          depot: a.repo,
          framework: a.framework,
          fichiers_lus: a.filesRead,
          ecrans: a.routes.map((r) => r.path),
          audit: a.issues.map((i) => ({ probleme: i.label, wcag: i.wcag, nombre: i.count, exemples: i.examples })),
          propositions: a.proposals,
        });
      } catch (e) {
        return fail(e instanceof Error ? e.message : String(e));
      }
    },
  );

  server.registerTool(
    "studio_generate",
    {
      title: "Recréer une interface et préparer les tests (studio IA)",
      description:
        "Lit une source (dépôt GitHub public, page web publique ou code), recrée chaque écran en prototype HTML cliquable et écrit 2 à 5 tests de parcours pré-remplis (mission, départ, arrivée). Tâche de fond de 1 à 5 minutes : suis-la avec studio_status.",
      inputSchema: z.object({
        type: z.enum(["github", "url", "code"]).describe("Nature de la source"),
        source: z.string().min(3).max(150_000).describe("github.com/propriétaire/dépôt, https://… ou le code lui-même"),
        format: z.enum(["mobile", "desktop"]).default("mobile"),
        priorite: z.string().max(300).default("").describe("Ce que le designer veut vérifier en priorité (facultatif)"),
        partager: z.boolean().default(true).describe("Créer les liens de partage dès que les tests sont prêts (les tests sont alors figés)"),
        panel: z.boolean().default(true).describe("Lancer le panel IA sur chaque test partagé"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    },
    async ({ type, source, format, priorite, partager, panel }) => {
      const missing = noKey();
      if (missing) return missing;
      const input = type === "github" ? { type, repo: source } : type === "url" ? { type, url: source } : { type, code: source };
      const p = startStudio({ source: input, format, focus: priorite, label: "", share: partager, panel });
      return json({ analyse: p.id, statut: "en cours", suivi: link(`/tests/studio/${p.id}`), conseil: "Appelle studio_status toutes les 20 secondes environ." });
    },
  );

  server.registerTool(
    "studio_status",
    {
      title: "Suivre une analyse du studio",
      description: "Progression d'une analyse du studio, puis, une fois prête, ses écrans et ses tests de parcours (mission, chemin le plus court). Le pari reste à demander au designer.",
      inputSchema: z.object({ analyse: z.string().min(4).max(20).describe("Identifiant renvoyé par studio_generate") }),
      annotations: { readOnlyHint: true },
    },
    async ({ analyse }) => {
      const p = getPrototype(analyse);
      if (!p) return fail("Analyse introuvable.");
      if (p.status !== "done") return json({ statut: p.status === "running" ? "en cours" : "échec", etape: p.progress, erreur: p.error ?? undefined });
      const graph = graphOf(p.html);
      const name = (id: string) => p.screens.find((s) => s.id === id)?.name ?? id;
      return json({
        statut: "prête",
        cout_dollars: Number(p.cost.toFixed(3)),
        ecrans: p.screens.map((s) => ({ id: s.id, nom: s.name, origine: s.origin === "imagine" ? "imaginé par l'IA, à vérifier" : "recréé d'après la source" })),
        a_verifier: p.warnings,
        tests: testsUsingPrototype(p.id).map((t) => {
          const path = t.startScreen ? shortestPath(graph, t.startScreen, t.goalScreens) : null;
          return {
            id: t.id,
            titre: t.title,
            mission: t.mission,
            etat: STATE_LABELS[testState(t, listSessions(t.id))],
            chemin_le_plus_court: path ? path.map(name).join(" → ") : "aucun : relier un élément dans l'éditeur",
            lien_de_partage: (() => {
              const s = listSessions(t.id).find((x) => x.status === "open" && x.mode === "link");
              return s ? link(`/${s.code}`) : null;
            })(),
            pari: t.betRate ?? "aucun (facultatif)",
            editeur: link(`/tests/${t.id}/mission`),
          };
        }),
        suite: "Transmets les liens de partage au designer. S'il veut parier (facultatif), demande-lui son taux et appelle seal_bet avant la révélation ; sans lien, open_session en type « link » le crée.",
      });
    },
  );

  server.registerTool(
    "generate_fix_v2",
    {
      title: "Générer la v2 corrigée",
      description:
        "L'IA retouche la maquette pour appliquer le correctif d'une hypothèse et crée un test v2 en brouillon. Le designer doit vérifier l'image et dessiner la bonne réponse avant de parier.",
      inputSchema: z.object({ id: testId, hypothese: z.number().int().min(0).max(2).default(0).describe("Numéro de l'hypothèse (voir get_diagnostic)") }),
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    },
    async ({ id, hypothese }) => {
      const missing = noKey();
      if (missing) return missing;
      try {
        const { test, note } = await generateFixV2(id, hypothese);
        const a_verifier = test.prototypeId
          ? "Écrans corrigés par l'IA dans le code du prototype : vérifie-les (et leurs liens) dans l'éditeur avant de parier. Même mission, même départ, même arrivée."
          : "Image générée par IA : vérifier chaque texte et chiffre, puis dessiner la bonne réponse.";
        return json({ id: test.id, titre: test.title, a_verifier, note_du_modele: note || undefined, lien: link(`/tests/${test.id}/mission`) });
      } catch (e) {
        return fail(e instanceof Error ? e.message : String(e));
      }
    },
  );

  return server;
}
