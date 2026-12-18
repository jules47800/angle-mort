import "server-only";
import { loadReport } from "./load";
import { completeJson, DIAGNOSTIC_MODEL, imageDataUrl } from "./openrouter";
import { personaName } from "./persona-store";
import { cleanHypotheses, type Raw } from "./diagnostic-quality";
import { createDiagnostic, finishDiagnostic } from "./repo";
import { gazeSummary } from "./gaze-math";
import type { Diagnostic, Rect } from "./types";

/*
 * Diagnostic IA (DEC-09) : des hypothèses avec preuves, jamais des verdicts.
 * Le modèle ne reçoit que des chiffres déjà calculés et doit les citer tels quels.
 * Il désigne la zone à corriger par son nom, dans une liste fermée : il pointe mal
 * quand on lui demande des coordonnées (DEC-34).
 */

type Report = NonNullable<ReturnType<typeof loadReport>>;

function schemaFor(zoneNames: string[]) {
  return {
    type: "object",
    properties: {
      hypotheses: {
        type: "array",
        items: {
          type: "object",
          properties: {
            titre: { type: "string", description: "L'hypothèse, en une phrase courte et concrète." },
            angle_mort: { type: "boolean", description: "Vrai si elle explique les participants sûrs d'eux mais qui ont raté." },
            confiance: { type: "string", enum: ["faible", "moyenne", "élevée"] },
            preuves: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  valeur: { type: "string", description: "Un chiffre ou un code court repris des données fournies." },
                  texte: { type: "string", description: "Une phrase complète qui explique ce chiffre." },
                },
                required: ["valeur", "texte"],
                additionalProperties: false,
              },
            },
            correctif: { type: "string", description: "Le changement à tester dans une version 2, en une ou deux phrases." },
            zone: { type: "string", enum: zoneNames, description: "Nom de la zone de la maquette à modifier." },
          },
          required: ["titre", "angle_mort", "confiance", "preuves", "correctif", "zone"],
          additionalProperties: false,
        },
      },
    },
    required: ["hypotheses"],
    additionalProperties: false,
  };
}

const SYSTEM =
  "Tu es un chercheur en UX qui analyse un test du premier clic. Tu formules des hypothèses prudentes, " +
  "jamais des verdicts. Tu t'appuies uniquement sur les données fournies et sur l'image : n'invente aucun chiffre. " +
  "Tu écris en français, en tutoyant le designer, sans jargon ni culpabilisation.";

/** Position lisible (« en haut, à gauche ») plutôt que des coordonnées, que le modèle recopierait. */
function where(x: number, y: number): string {
  const v = y < 0.33 ? "en haut" : y < 0.66 ? "au milieu" : "en bas";
  const h = x < 0.33 ? "à gauche" : x < 0.66 ? "au centre" : "à droite";
  return `${v}, ${h}`;
}

/** Zones que le diagnostic peut désigner : celles que le designer a nommées, puis les groupes de clics. */
function zonesOf(r: Report): Map<string, Rect> {
  const zones = new Map<string, Rect>();
  for (const z of r.test.correctZones) zones.set(z.label, z);
  for (const z of r.test.betRisks) zones.set(z.label, z);
  const h = Math.min(0.1, (0.12 * (r.test.imageW ?? 1)) / (r.test.imageH ?? 1));
  for (const c of r.results.clusters)
    if (!zones.has(c.label)) zones.set(c.label, { x: Math.max(0, Math.min(0.6, c.x - 0.2)), y: Math.max(0, Math.min(1 - h, c.y - h / 2)), w: 0.4, h });
  return zones;
}

/** Parcours (DEC-61) : écrans par leur nom, chemins, arrêts et gestes sans effet, déjà comptés. */
function journeyBrief(r: Report) {
  const j = r.journey;
  if (!j) return "non applicable (test du premier clic)";
  const name = (id: string) => j.screens.find((s) => s.id === id)?.name ?? id;
  const h = j.humans;
  return {
    ecran_de_depart: name(j.start),
    ecrans_d_arrivee: j.goals.map(name),
    chemin_le_plus_court: h.expected?.map(name) ?? "aucun",
    au_bout_par_le_chemin_le_plus_court: h.direct,
    au_bout_avec_detours: h.indirect,
    pas_au_bout: h.failed,
    entonnoir: h.funnel.map((f) => ({ ecran: name(f.id), atteint_par: f.reached })),
    arrets_des_echecs: h.stops.map((st) => ({ ecran: name(st.id), personnes: st.count, dont_sures_d_avoir_reussi: st.sure })),
    chemins_frequents: h.paths.map((p) => ({ chemin: p.screens.map(name).join(" → "), personnes: p.count, au_bout: p.success })),
    gestes_sans_effet: h.deadClicks.map((d) => ({ ecran: name(d.screen), element: d.label, gestes: d.count })),
    panel_ia: j.panel ? { parcours: j.panel.n, au_bout: j.panel.direct + j.panel.indirect, arrets: j.panel.stops.map((st) => ({ ecran: name(st.id), personas: st.count })) } : "non lancé",
  };
}

function brief(r: Report, zoneNames: string[]): string {
  const { test, results, panelAnswers } = r;
  const perPersona = new Map<string, { n: number; ok: number; elements: string[] }>();
  for (const p of panelAnswers) {
    const e = perPersona.get(p.persona) ?? { n: 0, ok: 0, elements: [] };
    e.n++;
    if (p.success) e.ok++;
    e.elements.push(p.element);
    perPersona.set(p.persona, e);
  }
  const data = {
    mission: test.mission,
    bonnes_reponses: test.correctZones.map((z) => ({ nom: z.label, position: where(z.x + z.w / 2, z.y + z.h / 2) })),
    pari_du_designer: {
      taux_parie: test.betRate,
      zones_a_risque: test.betRisks.map((z, i) => ({ code: `R${i + 1}`, nom: z.label, raison: z.reason })),
    },
    humains: {
      participants: results.n,
      reussite: `${results.success} sur ${results.n} (${results.rate} %)`,
      ecart_pari_reel_points: results.gap,
      matrice: {
        surs_mais_rates: results.matrix.sureFail,
        surs_et_reussis: results.matrix.sureOk,
        hesitants_et_rates: results.matrix.unsureFail,
        hesitants_mais_reussis: results.matrix.unsureOk,
      },
      groupes_de_clics: results.clusters.slice(0, 6).map((c) => ({
        nom: c.label,
        position: where(c.x, c.y),
        clics: c.count,
        dont_reussis: c.success,
        dont_surs: c.sure,
        dont_surs_mais_rates: c.sureFail,
        zone_du_pari: c.risk,
      })),
    },
    regard: (() => {
      const g = gazeSummary(r.answers, test.correctZones);
      return g.tracked
        ? { participants_suivis: g.tracked, trompes_ayant_vu_la_bonne_reponse: g.vue, trompes_ne_l_ayant_jamais_regardee: g.pasVue, precision: "webcam, approximative" }
        : "non mesuré";
    })(),
    panel_ia: results.panel
      ? {
          reponses: results.panel.n,
          reussite: `${results.panel.success} sur ${results.panel.n} (${results.panel.rate} %)`,
          tombees_dans_le_piege_de_l_angle_mort: results.panel.trapped,
          dont_sures_d_elles: results.panel.sureTrapped,
          par_persona: [...perPersona.entries()].map(([pid, e]) => ({
            persona: personaName(pid),
            reussite: `${e.ok} sur ${e.n}`,
            elements_touches: [...new Set(e.elements)].slice(0, 3),
          })),
        }
      : "non lancé",
    parcours: journeyBrief(r),
  };
  return [
    r.journey
      ? "Voici les résultats d'un test de PARCOURS sur un prototype de plusieurs écrans. L'image jointe est l'écran de départ ; la réussite veut dire « a atteint l'écran d'arrivée ». Les groupes de clics décrivent le premier geste."
      : "Voici les résultats d'un test du premier clic sur la maquette jointe.",
    JSON.stringify(data, null, 2),
    results.n < 10 ? `Attention : seulement ${results.n} participant${results.n > 1 ? "s" : ""}. Dis-le dans une preuve et garde une confiance faible ou moyenne.` : "",
    r.journey
      ? "Propose 1 à 3 hypothèses qui expliquent les échecs du parcours, la première sur l'angle mort (les participants sûrs d'avoir réussi mais qui se sont arrêtés ailleurs). Appuie-toi sur les arrêts, les chemins et les gestes sans effet, pas seulement sur le premier geste."
      : "Propose 1 à 3 hypothèses qui expliquent les échecs, la première sur l'angle mort (les participants sûrs d'eux mais qui ont raté).",
    "Pour chaque hypothèse : 2 ou 3 preuves tirées des données ci-dessus (cite les chiffres tels quels ; une preuve peut venir du pari, par exemple un code de zone à risque, ou du panel IA), un niveau de confiance, un correctif testable et la zone à modifier.",
    `Pour « zone », choisis exactement un nom dans cette liste : ${zoneNames.map((n) => `« ${n} »`).join(", ")}.`,
    [
      "Règles d'écriture, le texte est lu par le designer et projeté devant une salle :",
      "- titre : une phrase de 14 mots maximum ;",
      "- preuve : « valeur » est un chiffre ou un code court, « texte » une phrase complète de 6 à 15 mots qui explique ce chiffre ;",
      "- correctif : une ou deux phrases complètes et concrètes, qui décrivent ce qu'on change sur la maquette ;",
      "- n'écris jamais de nom de champ technique (comme surs_mais_rates ou dont_surs) ni de coordonnées : désigne les éléments par ce qu'on voit sur la maquette.",
    ].join("\n"),
  ]
    .filter(Boolean)
    .join("\n\n");
}

export function startDiagnostic(testId: string): Diagnostic | null {
  const report = loadReport(testId);
  if (!report?.test.image || !report.answers.length) return null;
  const zones = zonesOf(report);
  const zoneNames = [...zones.keys()];
  const text = brief(report, zoneNames);
  const schema = schemaFor(zoneNames);
  const diag = createDiagnostic(testId, DIAGNOSTIC_MODEL);
  const image = report.test.image;
  void (async () => {
    let cost = 0;
    try {
      const imageUrl = await imageDataUrl(image);
      // Deux essais au plus : un modèle rend parfois une réponse au bon format mais vide de sens.
      for (let attempt = 1; attempt <= 2; attempt++) {
        const res = await completeJson<Raw>({ model: DIAGNOSTIC_MODEL, system: SYSTEM, text, imageUrl, schemaName: "diagnostic", schema, maxTokens: 4000 });
        cost += res.cost;
        const hypotheses = cleanHypotheses(res.data, zones);
        if (hypotheses.length) {
          finishDiagnostic(diag.id, { status: "done", hypotheses, cost });
          return;
        }
      }
      finishDiagnostic(diag.id, {
        status: "error",
        error: "Le modèle a rendu deux fois un diagnostic incomplet. Relance, ou choisis un autre modèle dans web/.env.local.",
        cost,
      });
    } catch (e) {
      finishDiagnostic(diag.id, { status: "error", error: e instanceof Error ? e.message : String(e), cost });
    }
  })();
  return diag;
}
