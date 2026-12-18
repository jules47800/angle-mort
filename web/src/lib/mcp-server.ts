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
import { readFile } from "node:fs/promises";
import path from "node:path";
import { UPLOAD_DIR } from "./db";
import { graphOf, replaceSections, sectionsOf, shortestPath } from "./prototype";
import { relinkByLabel } from "./prototype-render";
import { getPrototype, listPrototypes, testsUsingPrototype } from "./repo";
import { applyJourney, prototypeLock, savePrototypeHtml, startStudio } from "./studio";
import type { TestState } from "./types";

/*
 * Serveur MCP d'Angle mort (IDEE-01, DEC-35). Claude ou n'importe quel agent peut créer un test,
 * lancer le panel et les agents, ouvrir une séance et lire la révélation, depuis l'éditeur ou Figma.
 * Il passe par les mêmes règles que l'interface : pas de résultat avant la révélation, pari scellé
 * irréversible, et le pari doit venir du designer, jamais de l'agent.
 */

const INSTRUCTIONS = `Angle mort mesure l'écart entre ce qu'un designer croit de son interface et ce que les gens font.
Point d'entrée principal : le studio IA (studio_generate puis studio_status). Depuis un projet ouvert dans ton éditeur, envoie ses fichiers (type « fichiers », dépôt privé possible) ou l'adresse de son serveur de dev (type « url », localhost accepté). Tu peux ensuite REGARDER chaque écran recréé (get_screen, image comprise), le corriger avec le vrai code (update_screen, link_element), écrire tes propres tests (add_test, update_test) et partager (share_test). Le prompt « tester_mon_projet » décrit la marche à suivre. À partir d'un dépôt GitHub public, d'une page web ou de code, l'IA recrée l'interface en prototype cliquable et prépare des tests de parcours pré-remplis ; par défaut, les liens de partage sont créés tout de suite et le panel IA est lancé. Le pari du designer (seal_bet) est facultatif, possible jusqu'à la révélation.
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
            type: t.prototypeId ? "parcours" : "premier clic",
            analyse: t.prototypeId ? (getPrototype(t.prototypeId)?.originId ?? t.prototypeId) : null,
            pari: t.betRate,
            reel: report ? report.results.rate : null,
            ecart_points: report?.results.gap ?? null,
            lien_participant: (() => {
              const open = listSessions(t.id).find((x) => x.status === "open");
              return open ? link(`/${open.code}`) : null;
            })(),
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
        parcours: r.journey
          ? (() => {
              const j = r.journey;
              const name = (sid: string) => j.screens.find((x) => x.id === sid)?.name ?? sid;
              const h = j.humans;
              return {
                chemin_le_plus_court: h.expected?.map(name) ?? null,
                au_bout_direct: h.direct,
                au_bout_avec_detours: h.indirect,
                pas_au_bout: h.failed,
                entonnoir: h.funnel.map((f) => ({ ecran: name(f.id), atteint_par: f.reached })),
                arrets: h.stops.map((st) => ({ ecran: name(st.id), personnes: st.count, dont_sures_d_avoir_reussi: st.sure })),
                chemins_frequents: h.paths.map((pp) => ({ chemin: pp.screens.map(name).join(" → "), personnes: pp.count, au_bout: pp.success })),
                gestes_sans_effet: h.deadClicks.map((d) => ({ ecran: name(d.screen), element: d.label, gestes: d.count })),
                panel_ia: j.panel ? { parcours: j.panel.n, au_bout: j.panel.direct + j.panel.indirect, arrets: j.panel.stops.map((st) => ({ ecran: name(st.id), personas: st.count })) } : null,
              };
            })()
          : null,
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
        type: z.enum(["github", "url", "code", "fichiers"]).describe("Nature de la source. « fichiers » : les fichiers d'un projet local (le plus fidèle depuis un éditeur, dépôt privé possible)."),
        source: z.string().max(150_000).default("").describe("github.com/propriétaire/dépôt, https://… (localhost accepté pour un serveur de dev) ou le code lui-même. Vide en mode « fichiers »."),
        fichiers: z
          .array(z.object({ chemin: z.string().min(1).max(300).describe("Chemin relatif à la racine du projet, ex. src/app/page.tsx"), contenu: z.string().max(120_000) }))
          .max(400)
          .default([])
          .describe("Mode « fichiers » : les écrans (pages, routes), leurs composants, les styles globaux, la config Tailwind, le layout, package.json. Pas les dépendances ni les fichiers générés."),
        nom_projet: z.string().max(80).default("").describe("Nom du projet (mode « fichiers »)"),
        serveur_local: z.string().max(200).default("").describe("Mode « fichiers » : adresse du serveur de dev (ex. http://localhost:5173) pour récupérer les images du dossier public. Facultatif."),
        format: z.enum(["mobile", "desktop"]).default("mobile"),
        priorite: z.string().max(300).default("").describe("Ce que le designer veut vérifier en priorité (facultatif)"),
        partager: z.boolean().default(true).describe("Créer les liens de partage dès que les tests sont prêts (les tests sont alors figés)"),
        panel: z.boolean().default(true).describe("Lancer le panel IA sur chaque test partagé"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    },
    async ({ type, source, fichiers, nom_projet, serveur_local, format, priorite, partager, panel }) => {
      const missing = noKey();
      if (missing) return missing;
      if (type === "fichiers") {
        if (!fichiers.length) return fail("Mode « fichiers » : envoie au moins les fichiers des écrans à tester.");
        const total = fichiers.reduce((n, f) => n + f.contenu.length, 0);
        if (total > 2_000_000) return fail(`Trop de code (${total} caractères, 2 000 000 au plus) : garde les écrans, leurs composants et les styles.`);
      } else if (source.trim().length < 3) return fail("Donne la source : adresse du dépôt, de la page, ou le code.");
      const input =
        type === "fichiers"
          ? { type: "files" as const, files: fichiers.map((f) => ({ path: f.chemin, content: f.contenu })), name: nom_projet, devServer: serveur_local || null }
          : type === "github"
            ? { type, repo: source }
            : type === "url"
              ? { type, url: source, local: true }
              : { type, code: source };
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
    "studio_list",
    {
      title: "Lister les analyses du studio",
      description: "Les analyses du studio IA (prototypes recréés), avec leur source, leur état, leurs écrans et leurs tests.",
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true },
    },
    async () =>
      json(
        listPrototypes().map((p) => ({
          analyse: p.id,
          titre: p.title,
          source: `${p.sourceType} · ${p.sourceRef}`,
          statut: p.status === "done" ? "prête" : p.status === "running" ? `en cours (${p.progress})` : "échec",
          ecrans: p.screens.map((x) => x.id),
          tests: testsUsingPrototype(p.id).map((t) => ({ id: t.id, titre: t.title })),
          modifiable: p.status === "done" ? (prototypeLock(p.id) ?? "oui") : "non",
          page: link(`/tests/studio/${p.id}`),
        })),
      ),
  );

  server.registerTool(
    "get_screen",
    {
      title: "Voir un écran recréé",
      description:
        "Renvoie l'IMAGE de l'écran tel que les participants le verront, son HTML (la section data-screen) et ses éléments cliquables avec leur destination. Compare-le au vrai code ou à la vraie page, puis corrige avec update_screen ou link_element.",
      inputSchema: z.object({ analyse: z.string().min(4).max(20), ecran: z.string().min(1).max(40).describe("Identifiant de l'écran (voir studio_status)") }),
      annotations: { readOnlyHint: true },
    },
    async ({ analyse, ecran }) => {
      const p = getPrototype(analyse);
      const sc = p?.screens.find((x) => x.id === ecran);
      if (!p || !sc) return fail("Analyse ou écran introuvable (voir studio_status).");
      const html = sectionsOf(p.html).get(ecran) ?? "";
      const info = {
        ecran: sc.id,
        nom: sc.name,
        origine: sc.origin === "imagine" ? "imaginé par l'IA (absent de la source)" : `recréé d'après ${sc.source}`,
        elements_cliquables: sc.targets.map((t) => ({ texte: t.label, mene_a: t.goto })),
        html_de_la_section: html.length > 40_000 ? `${html.slice(0, 40_000)}\n[… tronqué]` : html,
      };
      const content: ({ type: "text"; text: string } | { type: "image"; data: string; mimeType: string })[] = [{ type: "text", text: JSON.stringify(info, null, 2) }];
      if (sc.image) {
        const buf = await readFile(path.join(UPLOAD_DIR, path.basename(sc.image))).catch(() => null);
        if (buf) content.push({ type: "image", data: buf.toString("base64"), mimeType: "image/png" });
      }
      return { content };
    },
  );

  server.registerTool(
    "update_screen",
    {
      title: "Corriger un écran recréé",
      description:
        "Remplace la section d'un écran par ton HTML corrigé (même data-screen et data-name), plus du CSS facultatif ajouté à la fin. Garde les data-goto. Pas de JavaScript (il est retiré). Le robot refait le rendu. Refusé dès qu'un participant a commencé un test de ce prototype ou qu'un pari y est scellé.",
      inputSchema: z.object({
        analyse: z.string().min(4).max(20),
        ecran: z.string().min(1).max(40),
        html: z.string().min(20).max(200_000).describe("La <section data-screen=\"…\" data-name=\"…\">…</section> complète"),
        css: z.string().max(60_000).default("").describe("Règles CSS ajoutées, préfixées par section[data-screen=\"…\"]"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false },
    },
    async ({ analyse, ecran, html, css }) => {
      const p = getPrototype(analyse);
      if (!p || !p.screens.some((x) => x.id === ecran)) return fail("Analyse ou écran introuvable.");
      const lock = prototypeLock(p.id);
      if (lock) return fail(lock);
      const section = sectionsOf(html).get(ecran);
      if (!section) return fail(`Le HTML doit contenir <section data-screen="${ecran}" …>.`);
      try {
        const fresh = await savePrototypeHtml(p.id, replaceSections(p.html, new Map([[ecran, section]]), css), [ecran]);
        const sc = fresh.screens.find((x) => x.id === ecran)!;
        return json({ enregistre: true, elements_cliquables: sc.targets.map((t) => ({ texte: t.label, mene_a: t.goto })), conseil: "Vérifie le rendu avec get_screen." });
      } catch (e) {
        return fail(e instanceof Error ? e.message : String(e));
      }
    },
  );

  server.registerTool(
    "link_element",
    {
      title: "Relier un élément à un écran",
      description:
        "Sur un écran, l'élément cliquable dont le texte visible correspond (exact d'abord, sinon le plus court qui le contient) mène désormais à l'écran « vers ». « vers » vide : le lien est retiré. Même règle de verrouillage que update_screen.",
      inputSchema: z.object({
        analyse: z.string().min(4).max(20),
        ecran: z.string().min(1).max(40),
        element: z.string().min(1).max(80).describe("Texte visible de l'élément, ex. « Subscribe »"),
        vers: z.string().max(40).default("").describe("Identifiant de l'écran atteint, ou vide pour retirer le lien"),
        tous: z.boolean().default(false).describe("Relier tous les éléments qui correspondent, pas seulement le premier"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false },
    },
    async ({ analyse, ecran, element, vers, tous }) => {
      const p = getPrototype(analyse);
      if (!p || !p.screens.some((x) => x.id === ecran)) return fail("Analyse ou écran introuvable.");
      if (vers && !p.screens.some((x) => x.id === vers)) return fail(`Écran « ${vers} » introuvable.`);
      const lock = prototypeLock(p.id);
      if (lock) return fail(lock);
      try {
        const { html, matched } = await relinkByLabel(p.html, ecran, element, vers || null, tous);
        const fresh = await savePrototypeHtml(p.id, html, [ecran]);
        const graph = graphOf(fresh.html);
        return json({
          relie: matched,
          vers: vers || "nulle part",
          tests: testsUsingPrototype(p.id).map((t) => {
            const pth = t.startScreen ? shortestPath(graph, t.startScreen, t.goalScreens) : null;
            return { id: t.id, titre: t.title, chemin_le_plus_court: pth ? pth.join(" → ") : "aucun" };
          }),
        });
      } catch (e) {
        return fail(e instanceof Error ? e.message : String(e));
      }
    },
  );

  server.registerTool(
    "add_test",
    {
      title: "Écrire un test de parcours",
      description:
        "Crée un test sur un prototype du studio : mission (un objectif, jamais le libellé d'un bouton), écran de départ, écran(s) d'arrivée. Avec partager=true, le lien est créé tout de suite.",
      inputSchema: z.object({
        analyse: z.string().min(4).max(20),
        titre: z.string().min(2).max(80),
        mission: z.string().min(5).max(200).describe("Au tutoiement, un objectif d'utilisateur, sans reprendre les mots de l'interface"),
        rappel: z.string().max(48).default("").describe("Rappel court affiché pendant le test"),
        depart: z.string().min(1).max(40),
        arrivee: z.array(z.string().min(1).max(40)).min(1).max(4),
        partager: z.boolean().default(false),
        panel: z.boolean().default(true).describe("Si partagé : lancer aussi le panel IA"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false },
    },
    async ({ analyse, titre, mission, rappel, depart, arrivee, partager, panel }) => {
      const p = getPrototype(analyse);
      if (!p || p.status !== "done") return fail("Analyse introuvable ou pas terminée.");
      const ids = new Set(p.screens.map((x) => x.id));
      const unknown = [depart, ...arrivee].filter((x) => !ids.has(x));
      if (unknown.length) return fail(`Écran(s) inconnu(s) : ${unknown.join(", ")}. Écrans : ${[...ids].join(", ")}.`);
      const t = createTest({ title: titre, format: p.format, mission });
      updateTest(t.id, { missionShort: (rappel || mission).slice(0, 48) });
      await applyJourney(t.id, p, depart, arrivee);
      const pth = shortestPath(graphOf(p.html), depart, arrivee);
      let lien: string | null = null;
      if (partager) {
        if (!pth) return json({ id: t.id, partage: false, raison: "Aucun chemin ne mène du départ à l'arrivée : relie un élément (link_element), puis share_test." });
        const res = openTestSession(t.id, "link", "Lien partagé", "");
        if (!res.ok) return fail(res.error);
        lien = link(`/${res.value.code}`);
        if (panel && process.env.OPENROUTER_API_KEY) startPanel(getTest(t.id)!, 2);
      }
      return json({ id: t.id, chemin_le_plus_court: pth ? pth.join(" → ") : "aucun pour l'instant", lien_participant: lien, editeur: link(`/tests/${t.id}/mission`) });
    },
  );

  server.registerTool(
    "update_test",
    {
      title: "Modifier un test",
      description: "Titre, mission, rappel, départ ou arrivée d'un test de parcours. Possible tant que personne ne l'a commencé et qu'aucun pari n'est scellé.",
      inputSchema: z.object({
        id: testId,
        titre: z.string().min(2).max(80).optional(),
        mission: z.string().min(5).max(200).optional(),
        rappel: z.string().max(48).optional(),
        depart: z.string().min(1).max(40).optional(),
        arrivee: z.array(z.string().min(1).max(40)).min(1).max(4).optional(),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
    },
    async ({ id, titre, mission, rappel, depart, arrivee }) => {
      const t = getTest(id);
      if (!t) return fail("Test introuvable.");
      if (t.revealedAt || t.betRate != null || testCounts(id).joined > 0) return fail("Ce test a déjà des participants, un pari ou une révélation : il ne bouge plus.");
      updateTest(id, { title: titre?.trim(), mission: mission?.trim(), missionShort: rappel?.trim() });
      if ((depart || arrivee) && t.prototypeId) {
        const p = getPrototype(t.prototypeId);
        if (!p) return fail("Prototype introuvable.");
        const ids = new Set(p.screens.map((x) => x.id));
        const start = depart ?? t.startScreen ?? "";
        const goals = arrivee ?? t.goalScreens;
        if (![start, ...goals].every((x) => ids.has(x))) return fail(`Écrans : ${[...ids].join(", ")}.`);
        await applyJourney(id, p, start, goals);
      }
      const u = getTest(id)!;
      const pth = u.prototypeId && u.startScreen ? shortestPath(graphOf(getPrototype(u.prototypeId)!.html), u.startScreen, u.goalScreens) : null;
      return json({ id, titre: u.title, mission: u.mission, rappel: u.missionShort, chemin_le_plus_court: pth ? pth.join(" → ") : null });
    },
  );

  server.registerTool(
    "share_test",
    {
      title: "Partager un test",
      description: "Fige le test, ouvre son lien de partage (et lance le panel IA si demandé) et renvoie l'adresse à envoyer aux participants. Le pari reste facultatif, possible jusqu'à la révélation.",
      inputSchema: z.object({ id: testId, panel: z.boolean().default(true) }),
      annotations: { readOnlyHint: false, destructiveHint: false },
    },
    async ({ id, panel }) => {
      const existing = listSessions(id).find((x) => x.status === "open" && x.mode === "link");
      if (existing) return json({ deja_partage: true, lien_participant: link(`/${existing.code}`) });
      const res = openTestSession(id, "link", "Lien partagé", "");
      if (!res.ok) return fail(res.error);
      if (panel && process.env.OPENROUTER_API_KEY && !latestRun(id)) startPanel(getTest(id)!, 2);
      return json({ partage: true, code: res.value.code, lien_participant: link(`/${res.value.code}`), suivi: link(`/tests/${id}/diffusion`) });
    },
  );

  server.registerPrompt(
    "tester_mon_projet",
    {
      title: "Tester l'UX de ce projet avec Angle mort",
      description: "Recrée l'interface du projet ouvert, vérifie les écrans, prépare des tests de parcours et partage les liens.",
      argsSchema: z.object({
        objectif: z.string().optional().describe("Ce que tu veux vérifier en priorité"),
        serveur_local: z.string().optional().describe("Adresse du serveur de dev, s'il tourne"),
      }),
    },
    ({ objectif, serveur_local }) => ({
      messages: [
        {
          role: "user" as const,
          content: {
            type: "text" as const,
            text: [
              "Teste l'UX de ce projet avec Angle mort, de bout en bout :",
              "1. Repère les écrans (routes, pages) et les parcours où une erreur coûte cher (prix, inscription, paiement, recherche, réglages)." + (objectif ? ` Priorité : ${objectif}.` : ""),
              serveur_local
                ? `2. Lance studio_generate en type « url » sur ${serveur_local} (le rendu réel est le plus fidèle), avec partager=false.`
                : "2. Lance studio_generate en type « fichiers » avec partager=false : les fichiers des écrans, leurs composants, les styles globaux, la config Tailwind, le layout et package.json (pas node_modules ni les fichiers générés). Ajoute serveur_local si le serveur de dev tourne, pour les images.",
              "3. Suis studio_status toutes les 20 secondes jusqu'à « prête ».",
              "4. Pour chaque écran, appelle get_screen : compare l'image et le HTML au vrai code. Corrige les textes, les styles ou la structure avec update_screen, et les liens avec link_element (les liens doivent suivre le comportement réel du code, ex. non connecté → connexion). Vérifie les écrans « imaginés ».",
              "5. Relis les missions (un objectif, jamais le libellé d'un bouton) ; corrige-les avec update_test ou ajoute des tests avec add_test.",
              "6. Partage chaque test avec share_test (panel IA compris) et donne-moi les liens dans un tableau : test, mission, chemin le plus court, lien.",
              "Ne pose jamais de pari à ma place : propose-moi seulement d'en poser un (seal_bet), c'est facultatif.",
            ].join("\n"),
          },
        },
      ],
    }),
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
