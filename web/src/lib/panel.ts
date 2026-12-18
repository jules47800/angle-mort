import "server-only";
import { allPersonas } from "./persona-store";
import type { Persona } from "./personas";
import { completeJson, imageDataUrl, PANEL_MODEL } from "./openrouter";
import { addPanelAnswer, bumpRun, createRun, finishRun, listPanelAnswers } from "./repo";
import { isSuccess } from "./results";
import type { Confidence, PanelRun, Test } from "./types";

/*
 * Panel IA (DEC-06) : chaque persona passe le test plusieurs fois (DEC-07, « une distribution,
 * pas une certitude »). Un appel par passage, sans mémoire des autres réponses, pour garder
 * les réponses indépendantes comme celles des humains (DEC-04).
 */

const SCHEMA = {
  type: "object",
  properties: {
    pensee: { type: "string", description: "Ce que tu te dis en regardant l'écran, une phrase, à la première personne." },
    element: { type: "string", description: "L'élément que tu touches, en quelques mots." },
    x: { type: "integer", description: "Abscisse du point touché, de 0 (bord gauche) à 1000 (bord droit)." },
    y: { type: "integer", description: "Ordonnée du point touché, de 0 (haut) à 1000 (bas)." },
    confiance: { type: "string", enum: ["sur", "pense", "devine"] },
  },
  required: ["pensee", "element", "x", "y", "confiance"],
  additionalProperties: false,
};

type Reply = { pensee: string; element: string; x: number; y: number; confiance: Confidence };

const SYSTEM =
  "Tu joues un participant à un test d'utilisabilité du premier clic. Tu n'es pas un expert en UX : " +
  "tu réagis comme la personne décrite, avec ses habitudes et ses limites, sans chercher la « bonne » réponse. " +
  "Tu ne vois l'écran qu'une fois et tu n'as droit qu'à un seul geste.";

function prompt(test: Test, persona: Persona): string {
  return [
    `Qui tu es : ${persona.behavior}`,
    `Ta mission : « ${test.mission} »`,
    `L'image jointe est l'écran ${test.format === "mobile" ? "d'un téléphone" : "d'un ordinateur"} (${test.imageW} × ${test.imageH} px).`,
    "Où touches-tu EN PREMIER pour accomplir la mission ? Donne le point exact sur l'image, en coordonnées de 0 à 1000 sur chaque axe (0,0 = coin en haut à gauche).",
    "Puis dis à quel point tu es sûr de toi : « sur » (j'en suis sûr), « pense » (je pense) ou « devine » (j'ai deviné).",
  ].join("\n");
}

const clamp = (n: number) => Math.min(1, Math.max(0, n / 1000));

async function pool<T>(items: T[], size: number, worker: (item: T) => Promise<void>): Promise<void> {
  const queue = [...items];
  await Promise.all(
    Array.from({ length: Math.min(size, queue.length) }, async () => {
      for (let item = queue.shift(); item !== undefined; item = queue.shift()) await worker(item);
    }),
  );
}

export function estimatePanel(passes: number, personas = 6) {
  const total = personas * passes;
  // ≈ 2 100 jetons en entrée (image comprise) et 400 en sortie (réflexion courte comprise), aux tarifs du modèle par défaut.
  const dollars = total * (2100 * 0.83e-6 + 400 * 4.13e-6);
  return { total, euros: Math.max(0.01, dollars * 0.92), seconds: Math.ceil(total / 5) * 4 };
}

/** Lance le panel sans attendre la fin : l'interface suit la progression par sondage. */
export function startPanel(test: Test, passes: number): PanelRun {
  const personas = allPersonas();
  const run = createRun(test.id, PANEL_MODEL, passes, personas.length * passes);
  void execute(test, run, personas).catch((e: unknown) => finishRun(run.id, "error", e instanceof Error ? e.message : String(e)));
  return run;
}

async function execute(test: Test, run: PanelRun, personas: Persona[]): Promise<void> {
  if (!test.image) throw new Error("Aucune maquette à tester");
  const imageUrl = await imageDataUrl(test.image);
  const jobs = personas.flatMap((persona) => Array.from({ length: run.passes }, (_, i) => ({ persona, pass: i + 1 })));
  let lastError: string | null = null;

  await pool(jobs, 5, async ({ persona, pass }) => {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const { data, cost } = await completeJson<Reply>({
          model: run.model,
          system: SYSTEM,
          text: prompt(test, persona),
          imageUrl,
          schemaName: "premier_clic",
          schema: SCHEMA,
          // Un premier clic humain est un réflexe, pas une délibération : réflexion courte.
          reasoning: "low",
          maxTokens: 1500,
        });
        const point = { x: clamp(data.x), y: clamp(data.y) };
        addPanelAnswer({
          runId: run.id,
          testId: test.id,
          persona: persona.id,
          pass,
          ...point,
          confidence: (["sur", "pense", "devine"] as const).includes(data.confiance) ? data.confiance : "pense",
          success: isSuccess(point, test.correctZones),
          element: data.element.slice(0, 120),
          thought: data.pensee.slice(0, 300),
        });
        bumpRun(run.id, true, cost);
        return;
      } catch (e) {
        lastError = e instanceof Error ? e.message : String(e);
      }
    }
    bumpRun(run.id, false, 0);
  });

  // Le panel n'échoue que si aucune réponse n'a pu être obtenue ; sinon on garde l'erreur pour information.
  const none = listPanelAnswers(run.id).length === 0;
  finishRun(run.id, none ? "error" : "done", lastError);
}
