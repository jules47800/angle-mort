import "server-only";
import { copyUpload, removeUpload } from "./media";
import { completeJson, completeText, PROTOTYPE_MODEL } from "./openrouter";
import { assemblePrototype, goodFirstSteps, graphOf, sanitizePrototypeHtml, screensOf, shortestPath, VIEWPORT } from "./prototype";
import { cleanPlan, IMAGINED, parseScreen, type Plan, type PlanLink, type PlanScreen } from "./studio-plan";
import { renderPrototype } from "./prototype-render";
import {
  addPrototypeCost,
  createPrototype,
  createTest,
  getPrototype,
  getTest,
  newId,
  testCounts,
  testsUsingPrototype,
  updatePrototype,
  updateTest,
  uploadInUse,
} from "./repo";
import { openTestSession } from "./commands";
import { startPanel } from "./panel";
import { openSource, type Source, type SourceInput } from "./studio-sources";
import type { CorrectZone, Format, Prototype, ProtoScreen, Test } from "./types";

/*
 * Studio IA (DEC-61) : le cœur d'Angle mort.
 * 1. Lire la source (dépôt GitHub, page web, code, captures).
 * 2. L'IA choisit les écrans à recréer et écrit des tests de parcours prêts à l'emploi.
 * 3. L'IA recrée chaque écran en HTML et CSS, à l'identique, reliés entre eux (data-goto).
 * 4. Le robot rend chaque écran (image + éléments cliquables), sans réseau.
 * 5. Les tests sont créés, pré-remplis : il ne reste au designer qu'à parier et partager.
 */


const PLAN_SCHEMA = {
  type: "object",
  properties: {
    nom_app: { type: "string", description: "Nom court de l'application ou du site." },
    ecrans: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string", description: "Identifiant court : minuscules, chiffres et tirets (ex. accueil, tarifs, paiement)." },
          nom: { type: "string", description: "Nom lisible de l'écran, 1 à 4 mots." },
          source: { type: "string", description: `Référence EXACTE d'une source de la liste fournie, ou « ${IMAGINED} » si l'écran n'existe pas dans la source mais termine un parcours.` },
          role: { type: "string", description: "Ce que l'utilisateur y voit et y fait, en une phrase." },
        },
        required: ["id", "nom", "source", "role"],
        additionalProperties: false,
      },
    },
    liens: {
      type: "array",
      items: {
        type: "object",
        properties: {
          de: { type: "string", description: "id de l'écran où se trouve l'élément." },
          element: { type: "string", description: "Libellé visible exact de l'élément cliquable (bouton, lien, carte)." },
          vers: { type: "string", description: "id de l'écran atteint." },
        },
        required: ["de", "element", "vers"],
        additionalProperties: false,
      },
    },
    tests: {
      type: "array",
      items: {
        type: "object",
        properties: {
          titre: { type: "string", description: "Nom du test, 2 à 6 mots." },
          mission: {
            type: "string",
            description: "Objectif d'utilisateur, au tutoiement, une seule tâche, 200 caractères au plus, SANS reprendre les mots des boutons ou des menus (sinon la mission souffle la réponse).",
          },
          rappel: { type: "string", description: "Rappel de la mission en 48 caractères au plus." },
          depart: { type: "string", description: "id de l'écran de départ." },
          arrivee: { type: "array", items: { type: "string" }, description: "id des écrans qui prouvent que la mission est accomplie." },
          pourquoi: { type: "string", description: "Pourquoi ce parcours mérite un test, en une phrase." },
          risque: { type: "string", description: "Où les gens risquent de se tromper, en une phrase : une hypothèse à vérifier." },
        },
        required: ["titre", "mission", "rappel", "depart", "arrivee", "pourquoi", "risque"],
        additionalProperties: false,
      },
    },
  },
  required: ["nom_app", "ecrans", "liens", "tests"],
  additionalProperties: false,
};

const PLAN_SYSTEM =
  "Tu es un chercheur UX senior doublé d'un architecte front-end. À partir d'une base de code ou d'une interface existante, " +
  "tu choisis les écrans à recréer pour tester de VRAIS parcours d'utilisateurs, et tu écris les tests. " +
  "Tu privilégies les parcours de 2 à 4 écrans où une erreur coûte cher (prix, offre, inscription, paiement, recherche, navigation principale, réglages). " +
  "Une mission décrit un objectif, jamais un bouton : si elle reprend un mot de l'interface, elle souffle la réponse. " +
  "Les liens suivent le comportement RÉEL du code ou de la page : redirections, conditions (« non connecté → connexion »), étapes intermédiaires. " +
  "Pour chaque test, raisonne dans l'état d'utilisateur que décrit la mission (sans compte, connecté, abonné…) et ne crée jamais de raccourci qui n'existe pas. " +
  "Les écrans imaginés restent rares : seulement l'écran de confirmation manquant ou une étape indispensable. Tu écris en français.";

const SCREEN_SYSTEM =
  "Tu es un intégrateur front-end d'élite. Tu reproduis une interface existante À L'IDENTIQUE en HTML et CSS : mêmes textes au mot près, " +
  "même hiérarchie, mêmes espacements, mêmes couleurs, mêmes tailles, même typographie (approchée par des polices système si besoin). " +
  "Tu reproduis aussi ses défauts (libellés ambigus, contrastes faibles, boutons mal placés) : c'est la vraie interface qu'on teste, pas une version améliorée. " +
  "Tu n'écris jamais de JavaScript.";

function screenPrompt(o: {
  screen: PlanScreen;
  imagined: boolean;
  format: Format;
  links: PlanLink[];
  others: PlanScreen[];
  material: string;
  styleRef: string;
}): string {
  const w = VIEWPORT[o.format].width;
  const s = o.screen;
  return [
    `Écran à produire : id « ${s.id} », nom « ${s.nom} ». Rôle : ${s.role}`,
    `Affichage : ${o.format === "mobile" ? `téléphone, ${w} px de large` : `ordinateur, ${w} px de large`}. La page défile verticalement si besoin.`,
    o.imagined
      ? "Cet écran N'EXISTE PAS dans la source : imagine-le, sobre et plausible, dans exactement le même style que les autres écrans. Contenu minimal, sans inventer de chiffres importants."
      : "Cet écran existe dans la source ci-dessous : reproduis-le fidèlement, sans rien ajouter ni retirer.",
    o.links.length
      ? `Navigation à poser (attribut data-goto sur l'élément cliquable correspondant) :\n${o.links.map((l) => `- « ${l.element} » → data-goto="${l.vers}"`).join("\n")}`
      : "Aucun lien sortant à poser.",
    `Autres écrans du prototype (pour d'éventuels liens évidents, comme un logo vers l'accueil) : ${o.others.map((x) => `${x.id} (${x.nom})`).join(", ") || "aucun"}.`,
    "Règles de sortie :",
    `1. Réponds avec UN SEUL bloc \`\`\`html contenant : un <style> puis <section data-screen="${s.id}" data-name="${s.nom}"${o.imagined ? ' data-origin="imagine"' : ""}> … </section>.`,
    `2. TOUS les sélecteurs CSS commencent par section[data-screen="${s.id}"] (aucun style global, sauf des variables sur ce sélecteur). La section prend toute la largeur (width:100%, jamais de largeur fixe en px) et une hauteur naturelle (min-height:100vh si l'écran est court).`,
    "3. Aucun <script>, aucun attribut on…, aucune police ni feuille de style externe, aucune URL externe. Les images : seulement celles de la liste fournie, sinon des blocs neutres ou du SVG en ligne.",
    "4. Navigation : uniquement data-goto. Un formulaire qui mène à un écran porte data-goto sur la balise <form>. Les liens non reproduits gardent href=\"#\".",
    "5. Les champs de formulaire sont de vrais <input>, <select>, <textarea>. Menus et onglets : <details>/<summary> ou CSS seulement.",
    o.styleRef ? `Style déjà établi sur un autre écran du prototype (reprends ses couleurs, polices et composants) :\n${o.styleRef}` : "",
    `Source :\n${o.material}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

const placeholder = (s: PlanScreen) => ({
  css: "",
  section: `<section data-screen="${s.id}" data-name="${s.nom.replace(/"/g, "&quot;")}" data-origin="imagine"><div style="padding:32px 20px;font:16px/1.4 system-ui,sans-serif;color:#4A4844">Écran « ${s.nom} » non recréé : régénère-le depuis le studio.</div></section>`,
});

async function pool<T>(items: T[], size: number, worker: (item: T) => Promise<void>): Promise<void> {
  const queue = [...items];
  await Promise.all(
    Array.from({ length: Math.min(size, queue.length) }, async () => {
      for (let item = queue.shift(); item !== undefined; item = queue.shift()) await worker(item);
    }),
  );
}

export type StudioInput = {
  source: SourceInput;
  format: Format;
  focus: string;
  label: string;
  /** Créer les liens de partage dès que les tests sont prêts (DEC-64). */
  share?: boolean;
  /** Lancer le panel IA sur chaque test partagé. */
  panel?: boolean;
};

/** Lance le studio sans attendre : la page suit la progression par sondage. */
export function startStudio(input: StudioInput): Prototype {
  const proto = createPrototype({
    title: input.label.slice(0, 80) || "Nouvelle analyse",
    format: input.format,
    sourceType: input.source.type,
    sourceRef:
      input.source.type === "github"
        ? input.source.repo
        : input.source.type === "url"
          ? input.source.url
          : input.source.type === "images"
            ? input.source.files.map((f) => f.name).join(", ").slice(0, 200)
            : input.source.type === "files"
              ? `${input.source.name || "Projet local"} · ${input.source.files.length} fichiers`
              : "Code collé",
    focus: input.focus.slice(0, 300),
    model: PROTOTYPE_MODEL,
  });
  void runStudio(proto.id, input).catch((e: unknown) =>
    updatePrototype(proto.id, { status: "error", error: e instanceof Error ? e.message : String(e), progress: "Échec" }),
  );
  return proto;
}

async function runStudio(id: string, input: StudioInput): Promise<void> {
  const prefix = `proto-${id}`;
  const progress = (p: string) => updatePrototype(id, { progress: p });
  let source: Source | null = null;
  try {
    source = await openSource(input.source, input.format, prefix);
    if (!getPrototype(id)) return;
    updatePrototype(id, { title: (input.label || source.title).slice(0, 80) });

    // 2. Le plan : écrans à recréer et tests de parcours.
    progress("Choix des écrans et des parcours");
    const refs = new Set(source.candidates.map((c) => c.ref));
    const { data: rawPlan, cost: planCost } = await completeJson<Plan>({
      model: PROTOTYPE_MODEL,
      system: PLAN_SYSTEM,
      text: [
        `Format testé : ${input.format === "mobile" ? "téléphone" : "ordinateur"}.`,
        input.focus ? `Ce que le designer veut vérifier en priorité : ${input.focus}` : "Le designer n'a pas donné de priorité : choisis les parcours les plus risqués.",
        `Sources disponibles (référence exacte → description) :\n${source.candidates.map((c) => `- ${c.ref} → ${c.label}`).join("\n")}`,
        source.summary,
        "Choisis de 3 à 7 écrans et écris de 2 à 5 tests. Chaque test part d'un écran et finit sur un écran qui prouve la réussite ; un chemin de liens doit mener du départ à l'arrivée. " +
          "Déclare chaque lien nécessaire à ces chemins, et les liens trompeurs qui existent vraiment dans l'interface (ce sont eux qui créent les erreurs).",
      ].join("\n\n"),
      imageUrls: source.planImages,
      schemaName: "plan_studio",
      schema: PLAN_SCHEMA,
      reasoning: "medium",
      maxTokens: 12_000,
      timeoutMs: 180_000,
    });
    addPrototypeCost(id, planCost);
    const { plan, warnings } = cleanPlan(rawPlan, refs);
    if (!plan.ecrans.length) throw new Error("L'IA n'a trouvé aucun écran à recréer dans cette source.");
    if (!plan.tests.length) throw new Error("L'IA n'a pas pu écrire de test jouable à partir de cette source.");

    // 3. Recréation, écran par écran. L'écran de départ le plus fréquent d'abord : son style sert de référence aux autres.
    const counts = new Map<string, number>();
    for (const t of plan.tests) counts.set(t.depart, (counts.get(t.depart) ?? 0) + 1);
    const first = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? plan.ecrans[0].id;
    const order = [plan.ecrans.find((s) => s.id === first)!, ...plan.ecrans.filter((s) => s.id !== first)];
    const parts = new Map<string, { css: string; section: string }>();
    let done = 0;
    let styleRef = "";
    const generate = async (screen: PlanScreen) => {
      const imagined = screen.source === IMAGINED;
      try {
        const material = imagined
          ? { text: `Aucune source pour cet écran. Écran de référence du même prototype :\n${(parts.get(first)?.section ?? "").slice(0, 14_000)}`, imageUrls: [] as string[] }
          : await source!.material(screen.source);
        for (let attempt = 0; attempt < 2; attempt++) {
          const { text, cost } = await completeText({
            model: PROTOTYPE_MODEL,
            system: SCREEN_SYSTEM,
            text: screenPrompt({
              screen,
              imagined,
              format: input.format,
              links: plan.liens.filter((l) => l.de === screen.id),
              others: plan.ecrans.filter((s) => s.id !== screen.id),
              material: material.text,
              styleRef,
            }),
            imageUrls: material.imageUrls,
            maxTokens: 20_000,
          });
          addPrototypeCost(id, cost);
          const parsed = parseScreen(text, screen.id, screen.nom, imagined);
          if (parsed) {
            parts.set(screen.id, parsed);
            return;
          }
        }
        warnings.push(`Écran « ${screen.nom} » : réponse illisible, remplacé par un écran vide.`);
      } catch (e) {
        warnings.push(`Écran « ${screen.nom} » non recréé : ${e instanceof Error ? e.message : String(e)}`);
      } finally {
        done++;
        progress(`Recréation des écrans · ${done} / ${plan.ecrans.length}`);
      }
    };
    progress(`Recréation des écrans · 0 / ${plan.ecrans.length}`);
    await generate(order[0]);
    styleRef = (parts.get(first)?.css ?? "").slice(0, 12_000);
    await pool(order.slice(1), 3, generate);

    const html = assemblePrototype(plan.ecrans.map((s) => parts.get(s.id) ?? placeholder(s)));

    // 4. Rendu : une image par écran et ses éléments cliquables.
    progress("Rendu des écrans");
    const rendered = await renderPrototype(html, input.format, prefix);
    const screens: ProtoScreen[] = plan.ecrans.map((s) => {
      const r = rendered.find((x) => x.id === s.id);
      return {
        id: s.id,
        name: s.nom,
        origin: s.source === IMAGINED || !parts.has(s.id) ? "imagine" : "source",
        source: s.source,
        image: r?.image ?? null,
        imageW: r?.imageW ?? null,
        imageH: r?.imageH ?? null,
        targets: r?.targets ?? [],
      };
    });
    for (const s of screens) if (s.origin === "imagine" && parts.has(s.id)) warnings.push(`L'écran « ${s.name} » a été imaginé par l'IA (absent de la source) : vérifie-le.`);
    updatePrototype(id, { html, screens });

    // 5. Les tests, pré-remplis.
    progress("Préparation des tests");
    const graph = graphOf(html);
    const proto = getPrototype(id)!;
    for (const t of plan.tests) {
      const test = createTest({ title: t.titre, format: input.format, mission: t.mission });
      updateTest(test.id, { missionShort: t.rappel, aiNotes: { pourquoi: t.pourquoi, risque: t.risque } });
      await applyJourney(test.id, proto, t.depart, t.arrivee);
      if (!shortestPath(graph, t.depart, t.arrivee)) {
        warnings.push(`« ${t.titre} » : aucun lien ne mène encore à l'arrivée. Relie un élément dans l'éditeur, puis crée son lien.`);
        continue;
      }
      // Partage direct (DEC-64) : le test est figé, son lien est ouvert, le panel IA part en coulisse.
      if (input.share) {
        const res = openTestSession(test.id, "link", "Lien partagé", "");
        if (!res.ok) warnings.push(`« ${t.titre} » : lien non créé (${res.error}).`);
        else if (input.panel && process.env.OPENROUTER_API_KEY) startPanel(getTest(test.id)!, 2);
      }
    }
    updatePrototype(id, { status: "done", progress: "Prêt", warnings });
  } finally {
    await source?.close().catch(() => {});
  }
}

/* ---------- Parcours d'un test ---------- */

/** Bon premier pas : les éléments de l'écran de départ qui mènent sur un chemin le plus court (pour la carte des premiers clics). */
export function firstStepZones(proto: Prototype, start: string, goals: string[]): CorrectZone[] {
  const screen = proto.screens.find((s) => s.id === start);
  if (!screen) return [];
  const next = goodFirstSteps(graphOf(proto.html), start, goals);
  return screen.targets
    .filter((t) => t.goto && next.includes(t.goto) && t.w > 0 && t.h > 0)
    .slice(0, 4)
    .map((t) => ({ x: t.x, y: t.y, w: t.w, h: t.h, label: t.label ? `« ${t.label.slice(0, 50)} »` : "le bon premier pas" }));
}

/** Relie un test à son prototype : départ, arrivées, image de départ (copie propre au test), bon premier pas. */
export async function applyJourney(testId: string, proto: Prototype, start: string, goals: string[], freshImage = false): Promise<Test | null> {
  const test = getTest(testId);
  const screen = proto.screens.find((s) => s.id === start);
  if (!test || !screen?.image) return test;
  let image = test.image;
  // L'image de départ est une copie : le test garde la sienne même si le prototype change.
  if (freshImage || !image || !image.includes(`-start-${start}-`)) {
    image = `${testId}-start-${start}-${newId()}.png`;
    await copyUpload(screen.image, image);
    if (test.image && !uploadInUse(test.image)) await removeUpload(test.image);
  }
  updateTest(testId, {
    prototypeId: proto.id,
    startScreen: start,
    goalScreens: goals.filter((g) => g !== start && proto.screens.some((s) => s.id === g)),
    image,
    imageW: screen.imageW,
    imageH: screen.imageH,
    imageSource: "prototype",
    correctZones: firstStepZones(proto, start, goals),
    eyeTracking: false,
  });
  return getTest(testId);
}

/* ---------- Modifier un prototype depuis le MCP (DEC-65) ---------- */

/**
 * Un prototype se modifie tant que personne n'a commencé ses tests et qu'aucun pari n'est posé :
 * un lien déjà ouvert mais encore vierge peut être corrigé sans fausser une seule réponse.
 */
export function prototypeLock(protoId: string): string | null {
  for (const t of testsUsingPrototype(protoId)) {
    if (t.revealedAt) return `Le test « ${t.title} » est révélé : ce prototype est figé.`;
    if (t.betRate != null) return `Un pari est scellé sur « ${t.title} » : ce prototype est figé.`;
    if (testCounts(t.id).joined > 0) return `Des participants ont commencé « ${t.title} » : ce prototype est figé.`;
  }
  return null;
}

/** Enregistre un nouveau HTML, refait le rendu des écrans touchés et recale le parcours de chaque test. */
export async function savePrototypeHtml(protoId: string, html: string, screenIds: string[]): Promise<Prototype> {
  const proto = getPrototype(protoId);
  if (!proto) throw new Error("Analyse introuvable.");
  const clean = sanitizePrototypeHtml(html).slice(0, 2_000_000);
  const ids = screensOf(clean).map((s) => s.id).join(",");
  if (ids !== proto.screens.map((s) => s.id).join(",")) throw new Error("Les écrans doivent rester les mêmes, dans le même ordre (mêmes data-screen).");
  const rendered = await renderPrototype(clean, proto.format, `proto-${proto.id}`, screenIds);
  const old: string[] = [];
  const screens = proto.screens.map((s) => {
    const r = rendered.find((x) => x.id === s.id);
    if (!r) return s;
    if (s.image) old.push(s.image);
    return { ...s, image: r.image, imageW: r.imageW, imageH: r.imageH, targets: r.targets };
  });
  updatePrototype(proto.id, { html: clean, screens });
  const fresh = getPrototype(proto.id)!;
  for (const t of testsUsingPrototype(proto.id)) await applyJourney(t.id, fresh, t.startScreen ?? screens[0].id, t.goalScreens, screenIds.includes(t.startScreen ?? ""));
  for (const f of old) if (!uploadInUse(f)) await removeUpload(f);
  return fresh;
}
