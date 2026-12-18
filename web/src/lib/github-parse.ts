/* Analyse d'un dépôt GitHub : parties pures (sans réseau), testables. Voir github.ts. */

export type Route = { path: string; file: string; dynamic: boolean };
export type CodeIssue = { code: string; wcag: string; label: string; count: number; examples: string[] };
export type Proposal = { ecran: string; mission: string; pourquoi: string; risque: string };
export function parseRepo(raw: string): { owner: string; name: string } | null {
  // Avec ou sans « https:// » et « www. » : on accepte ce que les gens collent vraiment.
  const m = raw.trim().match(/^(?:(?:https?:\/\/)?(?:www\.)?github\.com\/)?([A-Za-z0-9-]{1,39})\/([A-Za-z0-9._-]{1,100}?)(?:\.git)?(?:[/?#].*)?$/);
  return m ? { owner: m[1], name: m[2] } : null;
}

export const IGNORED = /(^|\/)(node_modules|\.next|dist|build|out|coverage|\.git|vendor|public)\//;

/** Repère les écrans d'après les conventions des frameworks courants. Fonction pure, testée. */
export function detectRoutes(paths: string[]): Route[] {
  const routes = new Map<string, Route>();
  const add = (segments: string[], file: string) => {
    const clean = segments.filter((s) => s && !/^\(.*\)$/.test(s) && !s.startsWith("@"));
    const p = "/" + clean.map((s) => s.replace(/^\[{1,2}(?:\.\.\.)?(.+?)\]{1,2}$/, ":$1").replace(/^\+?page$/, "")).filter(Boolean).join("/");
    if (!routes.has(p)) routes.set(p, { path: p, file, dynamic: p.includes(":") });
  };
  const html: string[] = [];
  for (const f of paths) {
    if (IGNORED.test(f)) continue;
    let m: RegExpMatchArray | null;
    if ((m = f.match(/^(?:.*\/)?(?:src\/)?app\/(.*?)\/?page\.(?:tsx|jsx|ts|js|mdx)$/))) add(m[1].split("/"), f); // Next, App Router
    else if ((m = f.match(/^(?:src\/)?pages\/(.*)\.(?:tsx|jsx|ts|js|vue|astro|md)$/)) && !/(^|\/)(_app|_document|_error|api\/)/.test(m[1])) add(m[1].replace(/(^|\/)index$/, "").split("/"), f); // Next Pages, Nuxt, Astro
    else if ((m = f.match(/^src\/routes\/(.*?)\/?\+page\.svelte$/))) add(m[1].split("/"), f); // SvelteKit
    else if (/\.html?$/.test(f) && !f.includes("/test")) html.push(f);
  }
  // Site statique : les fichiers HTML ne sont des écrans que s'il n'y a pas de framework (sinon ce sont des maquettes ou des gabarits).
  if (!routes.size) for (const f of html) add(f.replace(/\.html?$/, "").replace(/(^|\/)index$/, "").split("/"), f);
  return [...routes.values()].sort((a, b) => a.path.localeCompare(b.path));
}

/** Audit du code source par motifs : approximatif, mais il repère les oublis les plus fréquents. Fonction pure, testée. */
export function auditSource(files: { path: string; text: string }[]): CodeIssue[] {
  const rules: { code: string; wcag: string; label: string; re: RegExp; skip?: (text: string) => boolean }[] = [
    { code: "img-sans-alt", wcag: "1.1.1", label: "Images sans attribut alt", re: /<img\b(?![^>]*\balt=)[^>]*>/gi },
    {
      code: "bouton-icone-muet",
      wcag: "4.1.2",
      label: "Boutons ne contenant qu'une icône, sans aria-label : muets pour un lecteur d'écran et pour un agent IA",
      re: /<button\b(?![^>]*aria-label)[^>]*>\s*<(?:svg|img|[A-Z]\w*Icon)\b/g,
    },
    { code: "div-cliquable", wcag: "2.1.1", label: "div ou span cliquables sans rôle : inaccessibles au clavier", re: /<(?:div|span)\b(?![^>]*\brole=)[^>]*\bonClick=/g },
    {
      code: "focus-supprime",
      wcag: "2.4.7",
      label: "Contour de focus supprimé sans remplacement visible",
      re: /outline:\s*none|outline-none|outline:\s*0\b/g,
      skip: (t) => /focus-visible/.test(t),
    },
    { code: "html-sans-lang", wcag: "3.1.1", label: "Page HTML sans langue déclarée", re: /<html\b(?![^>]*\blang=)[^>]*>/gi },
  ];
  return rules
    .map((r) => {
      const examples: string[] = [];
      for (const f of files) {
        if (r.skip?.(f.text)) continue;
        for (const m of f.text.matchAll(r.re)) examples.push(`${f.path}:${f.text.slice(0, m.index ?? 0).split("\n").length}`);
      }
      return { code: r.code, wcag: r.wcag, label: r.label, count: examples.length, examples: examples.slice(0, 5) };
    })
    .filter((i) => i.count > 0);
}


const dirname = (f: string) => (f.includes("/") ? f.slice(0, f.lastIndexOf("/")) : ".");
/** Résout « a/b/../c/./d » en « a/c/d », sans dépendre de node:path (module partagé). */
function normalize(p: string): string {
  const out: string[] = [];
  for (const seg of p.split("/")) {
    if (!seg || seg === ".") continue;
    if (seg === "..") out.pop();
    else out.push(seg);
  }
  return out.join("/");
}

const EXTS = ["", ".tsx", ".ts", ".jsx", ".js", ".vue", ".svelte", ".astro", "/index.tsx", "/index.ts", "/index.jsx", "/index.js", "/index.vue"];

/** Résout les imports locaux d'un fichier (relatifs, @/ ou ~/) vers des chemins du dépôt. Fonction pure. */
export function localImports(file: string, text: string, paths: Set<string>): string[] {
  const out: string[] = [];
  const srcRoot = [...paths].some((p) => p.startsWith("src/")) ? "src/" : "";
  for (const m of text.matchAll(/(?:from\s+|import\s*\(\s*|import\s+)["']((?:\.{1,2}\/|@\/|~\/)[^"']+)["']/g)) {
    const spec = m[1];
    const base = spec.startsWith("@/") || spec.startsWith("~/") ? srcRoot + spec.slice(2) : normalize(`${dirname(file)}/${spec}`);
    const hit = EXTS.map((e) => base + e).find((c) => paths.has(c));
    if (hit && !out.includes(hit)) out.push(hit);
  }
  return out;
}
