import "server-only";
import { auditSource, detectRoutes, IGNORED, parseRepo, type CodeIssue, type Proposal, type Route } from "./github-parse";
import { completeJson, FAST_MODEL } from "./openrouter";

/*
 * Source GitHub (DEC-19 étape 3, DEC-46). On ne recompile pas l'app : on lit le dépôt public
 * (arborescence + une trentaine de fichiers) pour repérer les écrans et auditer le code, puis l'IA
 * propose les missions les plus utiles (DEC-20). Le designer valide ; le robot capture la préproduction.
 * Confiance (Q-10) : dépôts publics seulement, lecture seule, aucun jeton, aucune copie gardée.
 */

export type RepoAnalysis = {
  repo: string;
  branch: string;
  description: string;
  framework: string;
  filesRead: number;
  routes: Route[];
  issues: CodeIssue[];
  proposals: Proposal[];
};


const HEADERS = { Accept: "application/vnd.github+json", "User-Agent": "angle-mort-app" };

async function gh<T>(path: string): Promise<T> {
  const res = await fetch(`https://api.github.com${path}`, { headers: HEADERS, signal: AbortSignal.timeout(20_000) });
  if (res.status === 404) throw new Error("Dépôt introuvable ou privé : Angle mort ne lit que les dépôts publics.");
  if (res.status === 403) throw new Error("Limite de l'API GitHub atteinte (60 lectures par heure sans compte). Réessaie plus tard.");
  if (!res.ok) throw new Error(`GitHub ${res.status}`);
  return (await res.json()) as T;
}

async function raw(owner: string, name: string, branch: string, file: string): Promise<string> {
  const res = await fetch(`https://raw.githubusercontent.com/${owner}/${name}/${encodeURIComponent(branch)}/${file.split("/").map(encodeURIComponent).join("/")}`, {
    signal: AbortSignal.timeout(15_000),
  });
  return res.ok ? (await res.text()).slice(0, 200_000) : "";
}

function frameworkOf(pkg: string): string {
  try {
    const deps = { ...JSON.parse(pkg).dependencies, ...JSON.parse(pkg).devDependencies } as Record<string, string>;
    if (deps.next) return "Next.js";
    if (deps.nuxt) return "Nuxt";
    if (deps["@sveltejs/kit"]) return "SvelteKit";
    if (deps.astro) return "Astro";
    if (deps["react-router"] || deps["react-router-dom"]) return "React Router";
    if (deps.react) return "React";
    if (deps.vue) return "Vue";
    return "JavaScript";
  } catch {
    return "site statique ou autre";
  }
}

const SCHEMA = {
  type: "object",
  properties: {
    propositions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          ecran: { type: "string", description: "Chemin exact d'un écran de la liste fournie." },
          mission: { type: "string", description: "Mission pour un test du premier clic : un objectif d'utilisateur, au tutoiement, sans reprendre les mots de l'interface." },
          pourquoi: { type: "string", description: "Pourquoi tester cet écran en premier, en une phrase." },
          risque: { type: "string", description: "Où les gens risquent de se tromper, en une phrase : une hypothèse à vérifier." },
        },
        required: ["ecran", "mission", "pourquoi", "risque"],
        additionalProperties: false,
      },
    },
  },
  required: ["propositions"],
  additionalProperties: false,
};

export async function analyzeRepo(input: string): Promise<RepoAnalysis> {
  const parsed = parseRepo(input);
  if (!parsed) throw new Error("Adresse de dépôt invalide : github.com/propriétaire/dépôt");
  const { owner, name } = parsed;
  const meta = await gh<{ default_branch: string; description: string | null; private: boolean; full_name: string }>(`/repos/${owner}/${name}`);
  if (meta.private) throw new Error("Dépôt privé : Angle mort ne lit que les dépôts publics.");
  const tree = await gh<{ tree: { path: string; type: string }[]; truncated: boolean }>(`/repos/${owner}/${name}/git/trees/${encodeURIComponent(meta.default_branch)}?recursive=1`);
  const paths = tree.tree.filter((t) => t.type === "blob").map((t) => t.path);
  const routes = detectRoutes(paths);

  // On lit en priorité les écrans, puis quelques composants : une trentaine de fichiers au plus.
  const pkgPath = paths.find((p) => /(^|\/)package\.json$/.test(p) && !IGNORED.test(p) && !p.includes("/node_modules/"));
  const components = paths.filter((p) => /\.(tsx|jsx|vue|svelte|astro|html)$/.test(p) && !IGNORED.test(p) && /component|ui|layout/i.test(p));
  const toRead = [...new Set([...routes.map((r) => r.file), ...components])].slice(0, 30);
  const [pkg, readme, ...texts] = await Promise.all([
    pkgPath ? raw(owner, name, meta.default_branch, pkgPath) : Promise.resolve(""),
    raw(owner, name, meta.default_branch, paths.find((p) => /^readme\.md$/i.test(p)) ?? "README.md"),
    ...toRead.map((f) => raw(owner, name, meta.default_branch, f)),
  ]);
  const files = toRead.map((path, i) => ({ path, text: texts[i] }));
  const issues = auditSource(files);
  const framework = frameworkOf(pkg);

  let proposals: Proposal[] = [];
  if (process.env.OPENROUTER_API_KEY && routes.length) {
    const { data } = await completeJson<{ propositions: Proposal[] }>({
      model: FAST_MODEL,
      system:
        "Tu es un chercheur en UX qui prépare des tests du premier clic pour une app web. Tu choisis les écrans où une erreur coûte le plus " +
        "à l'utilisateur (paiement, inscription, prix, navigation principale) et tu écris des missions qui décrivent un objectif, jamais un bouton. Tu écris en français.",
      text: [
        `Dépôt : ${meta.full_name} (${framework}). ${meta.description ?? ""}`,
        `Extrait du README :\n${readme.slice(0, 2500)}`,
        `Écrans repérés :\n${routes.slice(0, 60).map((r) => `- ${r.path}`).join("\n")}`,
        issues.length ? `Audit du code : ${issues.map((i) => `${i.count} × ${i.label}`).join(" ; ")}` : "",
        "Propose de 3 à 5 tests du premier clic, du plus utile au moins utile. Préfère les écrans sans paramètre dynamique.",
      ].join("\n\n"),
      schemaName: "propositions_github",
      schema: SCHEMA,
      reasoning: "low",
      maxTokens: 3000,
    });
    const known = new Set(routes.map((r) => r.path));
    proposals = data.propositions.filter((p) => known.has(p.ecran)).slice(0, 5);
  }

  return { repo: meta.full_name, branch: meta.default_branch, description: meta.description ?? "", framework, filesRead: toRead.length + 2, routes, issues, proposals };
}
