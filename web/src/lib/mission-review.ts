import "server-only";
import { completeJson, FAST_MODEL, imageDataUrl } from "./openrouter";
import type { MissionReview, Test } from "./types";

/*
 * Relecteur de mission (D2, DEC-36). Une mission qui reprend un mot de l'interface souffle la
 * réponse ; une mission qui décrit un bouton teste la lecture, pas la compréhension.
 * L'IA signale et propose ; le designer décide (DEC-20).
 */

const SCHEMA = {
  type: "object",
  properties: {
    verdict: { type: "string", enum: ["ok", "a_revoir"] },
    problemes: {
      type: "array",
      items: {
        type: "object",
        properties: {
          type: { type: "string", enum: ["souffle_la_reponse", "decrit_une_action", "ambigue", "plusieurs_taches", "trop_longue", "autre"] },
          explication: { type: "string", description: "Le problème, en une phrase adressée au designer." },
          extrait: { type: "string", description: "Le passage de la mission concerné, recopié tel quel (vide si aucun)." },
        },
        required: ["type", "explication", "extrait"],
        additionalProperties: false,
      },
    },
    proposition: { type: "string", description: "La mission réécrite, ou la mission d'origine si elle est bonne." },
  },
  required: ["verdict", "problemes", "proposition"],
  additionalProperties: false,
};

const SYSTEM =
  "Tu relis la mission d'un test du premier clic, comme un chercheur en UX. Une bonne mission décrit un objectif " +
  "réaliste du point de vue de l'utilisateur, pas une action à faire dans l'interface ; elle n'emploie pas les mots " +
  "écrits sur les boutons ou les liens de l'écran, sinon elle souffle la réponse ; elle ne demande qu'une chose ; elle " +
  "se lit en quelques secondes sur un téléphone. Tu réponds en français, en tutoyant le designer, sans jargon.";

export async function reviewMission(test: Test, mission: string): Promise<{ review: MissionReview; cost: number }> {
  if (!test.image) throw new Error("Importe d'abord la maquette : la relecture compare la mission à l'écran.");
  const zones = test.correctZones.map((z) => `« ${z.label} »`).join(", ") || "pas encore dessinée";
  const { data, cost } = await completeJson<MissionReview>({
    model: FAST_MODEL,
    system: SYSTEM,
    text: [
      `Mission proposée : « ${mission} »`,
      `Bonne réponse attendue sur l'écran joint : ${zones}.`,
      "Relis la mission. Si elle est bonne, verdict « ok », aucun problème, et recopie-la telle quelle dans « proposition ».",
      "Sinon, liste les problèmes (au plus 3) et propose une réécriture de 200 caractères maximum, au tutoiement, qui garde le même objectif.",
    ].join("\n"),
    imageUrl: await imageDataUrl(test.image),
    schemaName: "relecture_mission",
    schema: SCHEMA,
    reasoning: "low",
    maxTokens: 2000,
  });
  return {
    review: {
      verdict: data.verdict === "ok" ? "ok" : "a_revoir",
      problemes: (data.problemes ?? []).slice(0, 3),
      proposition: (data.proposition ?? mission).trim().slice(0, 200),
    },
    cost,
  };
}
