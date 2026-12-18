import "server-only";
import { allPersonas } from "./persona-store";
import type { Persona } from "./personas";
import { completeJson, imageDataUrl, PANEL_MODEL } from "./openrouter";
import { graphOf, reachedGoal, shortestPath } from "./prototype";
import { addPanelAnswer, bumpRun, createRun, finishRun, getPrototype, listPanelAnswers } from "./repo";
import { inRect, isSuccess } from "./results";
import type { Confidence, PanelRun, PathStep, Prototype, ProtoTarget, Test } from "./types";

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

export function estimatePanel(passes: number, personas = 6, stepsPerRun = 1) {
  const total = personas * passes;
  // ≈ 2 100 jetons en entrée (image comprise) et 400 en sortie (réflexion courte comprise), aux tarifs du modèle par défaut.
  // En parcours (DEC-61), un appel par écran traversé.
  const dollars = total * stepsPerRun * (2100 * 0.83e-6 + 400 * 4.13e-6);
  return { total, euros: Math.max(0.01, dollars * 0.92), seconds: Math.ceil(total / 5) * 4 * stepsPerRun };
}

/** Lance le panel sans attendre la fin : l'interface suit la progression par sondage. */
export function startPanel(test: Test, passes: number): PanelRun {
  const personas = allPersonas();
  const run = createRun(test.id, PANEL_MODEL, passes, personas.length * passes);
  void execute(test, run, personas).catch((e: unknown) => finishRun(run.id, "error", e instanceof Error ? e.message : String(e)));
  return run;
}

async function execute(test: Test, run: PanelRun, personas: Persona[]): Promise<void> {
  if (test.prototypeId) return walkAll(test, run, personas);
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

/* ---------- Panel IA en parcours (DEC-61) ---------- */

/*
 * Chaque persona fait le parcours comme un humain : il ne voit que l'écran où il se trouve, touche un point,
 * et c'est le robot (pas le modèle) qui dit où ce geste mène, d'après les éléments relevés au rendu.
 * Il s'arrête quand il pense avoir fini, ou abandonne après trois gestes sans effet d'affilée.
 */

const WALK_SCHEMA = {
  type: "object",
  properties: {
    pensee: { type: "string", description: "Ce que tu te dis en regardant cet écran, une phrase, à la première personne." },
    action: { type: "string", enum: ["toucher", "terminer"], description: "« terminer » si tu penses avoir accompli la mission (ou si tu abandonnes)." },
    element: { type: "string", description: "L'élément que tu touches, en quelques mots (vide si tu termines)." },
    x: { type: "integer", description: "Abscisse du point touché, de 0 (bord gauche) à 1000 (bord droit)." },
    y: { type: "integer", description: "Ordonnée du point touché, de 0 (haut de l'image) à 1000 (bas de l'image)." },
    confiance: { type: "string", enum: ["sur", "pense", "devine"], description: "Ta confiance d'avoir accompli la mission, à ce stade." },
  },
  required: ["pensee", "action", "element", "x", "y", "confiance"],
  additionalProperties: false,
};

type WalkReply = { pensee: string; action: "toucher" | "terminer"; element: string; x: number; y: number; confiance: Confidence };

const WALK_SYSTEM =
  "Tu joues un participant à un test d'utilisabilité sur un site. Tu n'es pas un expert en UX : tu réagis comme la personne décrite, " +
  "avec ses habitudes et ses limites. Tu ne vois que l'écran actuel ; tu touches un endroit à la fois. Quand tu penses avoir accompli la mission, tu termines.";

/** L'élément touché : le plus petit élément cliquable qui contient le point (un doigt n'est pas une souris). */
export function hitTarget(p: { x: number; y: number }, targets: ProtoTarget[]): ProtoTarget | null {
  const hits = targets.filter((t) => inRect(p, t, 0.008));
  return hits.sort((a, b) => a.w * a.h - b.w * b.h)[0] ?? null;
}

async function walkAll(test: Test, run: PanelRun, personas: Persona[]): Promise<void> {
  const proto = getPrototype(test.prototypeId!);
  if (!proto || !test.startScreen) throw new Error("Prototype introuvable");
  const best = shortestPath(graphOf(proto.html), test.startScreen, test.goalScreens);
  const maxSteps = Math.min(10, (best ? best.length - 1 : 3) + 4);
  const images = new Map<string, string>();
  for (const s of proto.screens) if (s.image) images.set(s.id, await imageDataUrl(s.image));
  const jobs = personas.flatMap((persona) => Array.from({ length: run.passes }, (_, i) => ({ persona, pass: i + 1 })));
  let lastError: string | null = null;
  await pool(jobs, 5, async ({ persona, pass }) => {
    try {
      const { path, confidence, cost } = await walk(test, proto, persona, images, maxSteps, run.model);
      const first = path.find((s) => s.s === test.startScreen);
      addPanelAnswer({
        runId: run.id,
        testId: test.id,
        persona: persona.id,
        pass,
        x: first?.x ?? 0.5,
        y: first?.y ?? 0.5,
        confidence,
        success: reachedGoal(path, test.startScreen!, test.goalScreens),
        element: (first?.el ?? "").slice(0, 120),
        thought: (first?.th ?? "").slice(0, 300),
        path,
      });
      bumpRun(run.id, true, cost);
    } catch (e) {
      lastError = e instanceof Error ? e.message : String(e);
      bumpRun(run.id, false, 0);
    }
  });
  const none = listPanelAnswers(run.id).length === 0;
  finishRun(run.id, none ? "error" : "done", lastError);
}

async function walk(test: Test, proto: Prototype, persona: Persona, images: Map<string, string>, maxSteps: number, model: string) {
  let cur = test.startScreen!;
  const path: PathStep[] = [];
  const seen: string[] = [];
  let confidence: Confidence = "devine";
  let cost = 0;
  let dead = 0;
  const name = (id: string) => proto.screens.find((s) => s.id === id)?.name ?? id;
  for (let step = 0; step < maxSteps; step++) {
    const screen = proto.screens.find((s) => s.id === cur)!;
    seen.push(name(cur));
    const history = path.length
      ? `Ce que tu as déjà fait :\n${path.map((p, i) => `${i + 1}. Sur « ${name(p.s)} », tu as touché « ${p.el || "une zone vide"} »${p.to ? ` → « ${name(p.to)} »` : " (rien ne s'est passé)"}.`).join("\n")}`
      : "Tu arrives sur le site.";
    const { data, cost: c } = await completeJson<WalkReply>({
      model,
      system: WALK_SYSTEM,
      text: [
        `Qui tu es : ${persona.behavior}`,
        `Ta mission : « ${test.mission} »`,
        history,
        `L'image jointe est l'écran actuel${proto.format === "mobile" ? " d'un téléphone" : " d'un ordinateur"}, page entière (${screen.imageW} × ${screen.imageH} px).`,
        "Que fais-tu maintenant ? Touche un point précis (coordonnées de 0 à 1000 sur chaque axe de l'image), ou termine si tu penses avoir accompli la mission.",
      ].join("\n\n"),
      imageUrl: images.get(cur),
      schemaName: "geste_parcours",
      schema: WALK_SCHEMA,
      reasoning: "low",
      maxTokens: 1500,
    });
    cost += c;
    confidence = (["sur", "pense", "devine"] as const).includes(data.confiance) ? data.confiance : "pense";
    if (data.action === "terminer") break;
    const point = { x: clamp(data.x), y: clamp(data.y) };
    const hit = hitTarget(point, screen.targets);
    const to = hit?.goto && proto.screens.some((s) => s.id === hit.goto) ? hit.goto : null;
    path.push({ s: cur, x: point.x, y: point.y, el: (hit?.label || data.element).slice(0, 80), to, t: step, th: data.pensee.slice(0, 200) });
    if (to) {
      cur = to;
      dead = 0;
    } else if (++dead >= 3) {
      // Trois gestes sans effet : il abandonne, comme un humain agacé.
      confidence = "devine";
      break;
    }
  }
  return { path, confidence, cost };
}
