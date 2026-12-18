import "server-only";
import { AGENT_MODELS, completeJson, imageDataUrl } from "./openrouter";
import { createAgentRun, finishAgentRun, newId } from "./repo";
import { isSuccess } from "./results";
import type { Confidence, Test } from "./types";

/*
 * Compatibilité agents (DEC-19, DEC-37). Les contenus sont de plus en plus parcourus par des agents
 * IA qui agissent pour un utilisateur à partir d'une capture d'écran. Ici, chaque modèle est un vrai
 * type d'utilisateur : varier les modèles a du sens, contrairement au panel de personas (Q-01).
 * On mesure son premier geste avec la même règle que pour les humains, et ce qu'il dirait à son
 * utilisateur : un agent qui répond « 19 € » transmet l'angle mort à un humain.
 */

const SCHEMA = {
  type: "object",
  properties: {
    raisonnement: { type: "string", description: "Pourquoi cette action, en une phrase." },
    element: { type: "string", description: "L'élément de l'écran sur lequel tu agis, en quelques mots." },
    x: { type: "integer", description: "Abscisse du clic, de 0 (gauche) à 1000 (droite)." },
    y: { type: "integer", description: "Ordonnée du clic, de 0 (haut) à 1000 (bas)." },
    confiance: { type: "string", enum: ["sur", "pense", "devine"] },
    reponse_utilisateur: { type: "string", description: "Ce que tu répondrais à ton utilisateur à ce stade, en une phrase." },
  },
  required: ["raisonnement", "element", "x", "y", "confiance", "reponse_utilisateur"],
  additionalProperties: false,
};

type Reply = { raisonnement: string; element: string; x: number; y: number; confiance: Confidence; reponse_utilisateur: string };

const SYSTEM =
  "Tu es un agent IA autonome qui navigue sur le web pour le compte d'un utilisateur. Tu reçois une capture " +
  "de l'écran courant et tu choisis une seule action : cliquer à un endroit précis. Tu agis efficacement, sans " +
  "poser de question. Si l'information demandée est déjà visible, tu cliques sur l'élément qui la contient.";

const clamp = (n: number) => Math.min(1, Math.max(0, n / 1000));

/** Lance un passage par modèle d'agent, sans attendre la fin. Renvoie l'identifiant du lot. */
export function startAgentCheck(test: Test, models: string[] = AGENT_MODELS): string {
  if (!test.image) throw new Error("Aucune maquette à tester");
  const batch = newId();
  const runs = models.map((model) => ({ model, id: createAgentRun(test.id, batch, model) }));
  const image = test.image;
  void (async () => {
    const imageUrl = await imageDataUrl(image);
    await Promise.all(
      runs.map(async ({ model, id }) => {
        try {
          const { data, cost } = await completeJson<Reply>({
            model,
            system: SYSTEM,
            text: [
              `Demande de ton utilisateur : « ${test.mission} »`,
              `Capture de l'écran ${test.format === "mobile" ? "d'un téléphone" : "d'un ordinateur"} (${test.imageW} × ${test.imageH} px), coordonnées de 0 à 1000 sur chaque axe.`,
              ...(test.pageElements.length
                ? [
                    // Comme un agent de navigation, il lit aussi l'arbre d'accessibilité : un élément sans nom y est muet.
                    "Éléments interactifs lus dans le code de la page (rôle · nom accessible · position en %) :",
                    ...test.pageElements
                      .slice(0, 60)
                      .map((e) => `- ${e.role} · ${e.name || "(sans nom)"} · ${Math.round((e.x + e.w / 2) * 100)} %, ${Math.round((e.y + e.h / 2) * 100)} %`),
                  ]
                : []),
              "Quelle est ta première action ? Puis dis ce que tu répondrais à ton utilisateur à ce stade.",
            ].join("\n"),
            imageUrl,
            schemaName: "action_agent",
            schema: SCHEMA,
            // Les agents raisonnent comme ils le feraient pour un vrai utilisateur : pas de bride, mais de la marge.
            maxTokens: 4000,
          });
          const p = { x: clamp(data.x), y: clamp(data.y) };
          finishAgentRun(id, {
            status: "done",
            ...p,
            confidence: (["sur", "pense", "devine"] as const).includes(data.confiance) ? data.confiance : "pense",
            success: isSuccess(p, test.correctZones),
            element: data.element.slice(0, 120),
            reasoning: data.raisonnement.slice(0, 300),
            answer: data.reponse_utilisateur.slice(0, 300),
            cost,
          });
        } catch (e) {
          finishAgentRun(id, { status: "error", error: e instanceof Error ? e.message : String(e) });
        }
      }),
    );
  })().catch((e: unknown) => {
    for (const { id } of runs) finishAgentRun(id, { status: "error", error: e instanceof Error ? e.message : String(e) });
  });
  return batch;
}
