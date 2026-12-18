// Extension explicite : ce module est aussi chargé tel quel par les tests (node --test).
import { slug, validScreenId } from "./prototype.ts";

/* Studio IA (DEC-61) : parties pures du pipeline, testées sans réseau ni modèle. */

export const IMAGINED = "imaginé";

export type PlanScreen = { id: string; nom: string; source: string; role: string };
export type PlanLink = { de: string; element: string; vers: string };
export type PlanTest = { titre: string; mission: string; rappel: string; depart: string; arrivee: string[]; pourquoi: string; risque: string };
export type Plan = { nom_app: string; ecrans: PlanScreen[]; liens: PlanLink[]; tests: PlanTest[] };

/** Extrait le style et la section d'une réponse de modèle, et force l'identifiant attendu. */
export function parseScreen(text: string, id: string, name: string, imagined: boolean): { css: string; section: string } | null {
  const block = /```html\s*([\s\S]*?)```/i.exec(text)?.[1] ?? text;
  const css = [...block.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join("\n");
  const start = block.search(/<section\b[^>]*data-screen/i);
  const end = block.lastIndexOf("</section>");
  if (start < 0 || end < start) return null;
  let section = block.slice(start, end + "</section>".length);
  const open = `<section data-screen="${id}" data-name="${name.replace(/"/g, "&quot;")}"${imagined ? ' data-origin="imagine"' : ""}`;
  section = section.replace(/^<section\b[^>]*?(\s*\/?>)/i, (m) => {
    const rest = m.replace(/^<section\b/i, "").replace(/\s(data-screen|data-name|data-origin)\s*=\s*("[^"]*"|'[^']*')/gi, "");
    return `${open}${rest}`;
  });
  return { css, section };
}

/** Nettoie le plan de l'IA : identifiants sûrs, références connues, tests jouables. */
export function cleanPlan(plan: Plan, refs: Set<string>): { plan: Plan; warnings: string[] } {
  const warnings: string[] = [];
  const ids = new Map<string, string>();
  const screens: PlanScreen[] = [];
  for (const e of plan.ecrans.slice(0, 7)) {
    let id = validScreenId(e.id) ? e.id : slug(e.id || e.nom);
    while (screens.some((s) => s.id === id)) id = `${id}-2`.slice(0, 40);
    ids.set(e.id, id);
    const source = refs.has(e.source) ? e.source : IMAGINED;
    screens.push({ id, nom: (e.nom || id).slice(0, 40), source, role: e.role.slice(0, 200) });
  }
  // L'IA désigne parfois un écran par son nom (« Paiement Pro ») au lieu de son identifiant : on le retrouve.
  const known = (id: string) =>
    ids.get(id) ?? (screens.some((s) => s.id === id) ? id : (screens.find((s) => s.id === slug(id) || slug(s.nom) === slug(id))?.id ?? null));
  const liens = plan.liens
    .map((l) => ({ de: known(l.de), vers: known(l.vers), element: l.element.slice(0, 80) }))
    .filter((l): l is PlanLink => Boolean(l.de && l.vers && l.de !== l.vers));
  const tests = plan.tests
    .slice(0, 5)
    .map((t) => ({
      ...t,
      titre: t.titre.slice(0, 80),
      mission: t.mission.slice(0, 200),
      rappel: t.rappel.slice(0, 48),
      depart: known(t.depart) ?? "",
      arrivee: t.arrivee.map(known).filter((x): x is string => Boolean(x)),
    }))
    .map((t) => ({ ...t, arrivee: t.arrivee.filter((a) => a !== t.depart) }))
    .filter((t) => {
      const ok = Boolean(t.depart && t.arrivee.length && t.mission);
      if (!ok) warnings.push(`Test « ${t.titre} » écarté : départ ou arrivée introuvable.`);
      return ok;
    });
  return { plan: { nom_app: plan.nom_app.slice(0, 60), ecrans: screens, liens, tests }, warnings };
}
