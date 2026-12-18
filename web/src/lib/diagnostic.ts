import "server-only";
import { loadReport } from "./load";
import { completeJson, DIAGNOSTIC_MODEL, imageDataUrl } from "./openrouter";
import { personaById } from "./personas";
import { createDiagnostic, finishDiagnostic } from "./repo";
import type { Diagnostic, Hypothesis } from "./types";

/*
 * Diagnostic IA (DEC-09) : des hypothèses avec preuves, jamais des verdicts.
 * Le modèle ne reçoit que des chiffres déjà calculés et doit les citer tels quels.
 */

const SCHEMA = {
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
                valeur: { type: "string", description: "Un chiffre ou un code repris des données fournies (ex. « 18 », « R1 », « 2 / 6 »)." },
                texte: { type: "string", description: "Ce que ce chiffre montre, en quelques mots." },
              },
              required: ["valeur", "texte"],
              additionalProperties: false,
            },
          },
          correctif: { type: "string", description: "Le changement à tester dans une version 2, en une ou deux phrases." },
          zone: {
            type: "object",
            description: "Zone de la maquette concernée par le correctif, en coordonnées 0 à 1000.",
            properties: { x: { type: "integer" }, y: { type: "integer" }, w: { type: "integer" }, h: { type: "integer" } },
            required: ["x", "y", "w", "h"],
            additionalProperties: false,
          },
        },
        required: ["titre", "angle_mort", "confiance", "preuves", "correctif", "zone"],
        additionalProperties: false,
      },
    },
  },
  required: ["hypotheses"],
  additionalProperties: false,
};

const SYSTEM =
  "Tu es un chercheur en UX qui analyse un test du premier clic. Tu formules des hypothèses prudentes, " +
  "jamais des verdicts. Tu t'appuies uniquement sur les données fournies et sur l'image : n'invente aucun chiffre. " +
  "Tu écris en français, en tutoyant le designer, sans jargon ni culpabilisation.";

const to1000 = (n: number) => Math.round(n * 1000);

function brief(id: string): string | null {
  const r = loadReport(id);
  if (!r) return null;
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
    bonnes_reponses: test.correctZones.map((z) => ({ nom: z.label, x: to1000(z.x), y: to1000(z.y), w: to1000(z.w), h: to1000(z.h) })),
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
        centre: { x: to1000(c.x), y: to1000(c.y) },
        clics: c.count,
        dont_reussis: c.success,
        dont_surs: c.sure,
        dont_surs_mais_rates: c.sureFail,
        zone_du_pari: c.risk,
      })),
    },
    panel_ia: results.panel
      ? {
          reponses: results.panel.n,
          reussite: `${results.panel.success} sur ${results.panel.n} (${results.panel.rate} %)`,
          tombees_dans_le_piege_de_l_angle_mort: results.panel.trapped,
          dont_sures_d_elles: results.panel.sureTrapped,
          par_persona: [...perPersona.entries()].map(([pid, e]) => ({
            persona: personaById(pid)?.name ?? pid,
            reussite: `${e.ok} sur ${e.n}`,
            elements_touches: [...new Set(e.elements)].slice(0, 3),
          })),
        }
      : "non lancé",
  };
  return [
    "Voici les résultats d'un test du premier clic sur la maquette jointe.",
    JSON.stringify(data, null, 2),
    "Propose 2 ou 3 hypothèses qui expliquent les échecs, la première sur l'angle mort (les participants sûrs d'eux mais qui ont raté).",
    "Pour chaque hypothèse : 2 ou 3 preuves tirées des données ci-dessus (cite les chiffres tels quels ; une preuve peut venir du pari, par exemple « R1 », ou du panel IA), un niveau de confiance, un correctif testable et la zone de la maquette à modifier.",
    [
      "Règles d'écriture, le texte est lu par le designer et projeté devant une salle :",
      "- titre : une phrase de 14 mots maximum ;",
      "- preuve : « valeur » est un chiffre court (« 18 », « 2 / 4 », « R1 ») et « texte » fait moins de 15 mots ;",
      "- n'écris jamais de nom de champ technique (comme surs_mais_rates ou dont_surs) ni de coordonnées : désigne les éléments par ce qu'on voit sur la maquette ;",
      "- correctif : deux phrases maximum.",
    ].join("\n"),
  ].join("\n\n");
}

export function startDiagnostic(testId: string): Diagnostic | null {
  const text = brief(testId);
  const report = loadReport(testId);
  if (!text || !report?.test.image || !report.answers.length) return null;
  const diag = createDiagnostic(testId, DIAGNOSTIC_MODEL);
  const image = report.test.image;
  void (async () => {
    try {
      const { data, cost } = await completeJson<{ hypotheses: (Omit<Hypothesis, "zone"> & { zone: { x: number; y: number; w: number; h: number } })[] }>({
        model: DIAGNOSTIC_MODEL,
        system: SYSTEM,
        text,
        imageUrl: await imageDataUrl(image),
        schemaName: "diagnostic",
        schema: SCHEMA,
        maxTokens: 4000,
      });
      const hypotheses: Hypothesis[] = data.hypotheses.slice(0, 3).map((h) => ({
        ...h,
        zone: h.zone ? { x: h.zone.x / 1000, y: h.zone.y / 1000, w: h.zone.w / 1000, h: h.zone.h / 1000 } : null,
        feedback: null,
      }));
      finishDiagnostic(diag.id, { status: "done", hypotheses, cost });
    } catch (e) {
      finishDiagnostic(diag.id, { status: "error", error: e instanceof Error ? e.message : String(e) });
    }
  })();
  return diag;
}

