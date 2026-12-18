import type { PathStep, ProtoScreen } from "./types";

/*
 * Prototypes recréés par l'IA (DEC-61) : parties pures, utilisables côté serveur et côté client.
 *
 * Un prototype est UN document HTML. Chaque écran est une <section data-screen="id" data-name="Nom">,
 * et la navigation est déclarative : tout élément portant data-goto="id" mène à l'écran id
 * (un <form data-goto> y mène à l'envoi). Aucun script de l'IA n'est gardé : seul notre petit moteur,
 * injecté avec un nonce, montre un écran à la fois et rapporte chaque geste au parent.
 * Le cadre est isolé deux fois : iframe sandbox sans même origine, et politique CSP sans réseau.
 */

export const VIEWPORT = { mobile: { width: 390, height: 844 }, desktop: { width: 1280, height: 800 } } as const;
/** Hauteur maximale rendue d'un écran (px CSS) : au-delà, les gestes sont ramenés au bas de l'image. */
export const SCREEN_CAP = { mobile: 2600, desktop: 2400 } as const;

/** Ce qui compte comme « cliquable » : le même sélecteur côté moteur et côté éditeur, pour des index identiques. */
export const CLICKABLE = "a,button,[data-goto]:not(form),input,select,textarea,summary,label,[role=button],[role=link],[role=tab],[role=menuitem]";

const SCREEN_RE = /<section\b[^>]*\bdata-screen\s*=\s*["']([^"']+)["'][^>]*>/gi;
const ID_RE = /^[a-z0-9][a-z0-9-]{0,39}$/;

export function slug(text: string): string {
  const s = text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return s || "ecran";
}

export const validScreenId = (id: string) => ID_RE.test(id);

/** Écrans déclarés dans le document, dans l'ordre. */
export function screensOf(html: string): { id: string; name: string; origin: "source" | "imagine" }[] {
  const out: { id: string; name: string; origin: "source" | "imagine" }[] = [];
  for (const m of html.matchAll(SCREEN_RE)) {
    const tag = m[0];
    const name = /\bdata-name\s*=\s*"([^"]*)"/i.exec(tag)?.[1] ?? m[1];
    const origin = /\bdata-origin\s*=\s*"imagine"/i.test(tag) ? "imagine" : "source";
    if (!out.some((s) => s.id === m[1])) out.push({ id: m[1], name: decode(name), origin });
  }
  return out;
}

const decode = (s: string) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

/** Liens entre écrans : pour chaque écran, les écrans atteignables en un geste. */
export function graphOf(html: string): Map<string, Set<string>> {
  const starts = [...html.matchAll(SCREEN_RE)].map((m) => ({ id: m[1], at: m.index ?? 0 }));
  const graph = new Map<string, Set<string>>();
  starts.forEach((s, i) => {
    const chunk = html.slice(s.at, i + 1 < starts.length ? starts[i + 1].at : html.length);
    const to = graph.get(s.id) ?? new Set<string>();
    for (const g of chunk.matchAll(/\bdata-goto\s*=\s*["']([^"']+)["']/gi)) if (g[1] !== s.id && g[1] !== "back") to.add(g[1]);
    graph.set(s.id, to);
  });
  // On ne garde que les liens vers des écrans qui existent.
  for (const [k, v] of graph) graph.set(k, new Set([...v].filter((t) => graph.has(t))));
  return graph;
}

/** Chemin le plus court du départ jusqu'au premier écran d'arrivée atteint (écrans inclus), ou null. */
export function shortestPath(graph: Map<string, Set<string>>, start: string, goals: string[]): string[] | null {
  if (!graph.has(start) || !goals.length) return null;
  const prev = new Map<string, string | null>([[start, null]]);
  const queue = [start];
  while (queue.length) {
    const cur = queue.shift()!;
    if (goals.includes(cur)) {
      const path = [cur];
      for (let p = prev.get(cur); p != null; p = prev.get(p)) path.unshift(p);
      return path;
    }
    for (const n of graph.get(cur) ?? []) {
      if (!prev.has(n)) {
        prev.set(n, cur);
        queue.push(n);
      }
    }
  }
  return null;
}

/** Écrans voisins du départ qui sont sur un chemin le plus court : le « bon premier pas ». */
export function goodFirstSteps(graph: Map<string, Set<string>>, start: string, goals: string[]): string[] {
  const best = shortestPath(graph, start, goals);
  if (!best || best.length < 2) return [];
  return [...(graph.get(start) ?? [])].filter((n) => {
    const p = shortestPath(graph, n, goals);
    return p != null && p.length === best.length - 1;
  });
}

/* ---------- Analyse des parcours (rapport, réussite côté serveur) ---------- */

/** Écrans vus, dans l'ordre, sans doublon consécutif. */
export function visited(path: PathStep[], start: string): string[] {
  const out = [start];
  for (const s of path) if (s.to && s.to !== out[out.length - 1]) out.push(s.to);
  return out;
}

export function reachedGoal(path: PathStep[], start: string, goals: string[]): boolean {
  return visited(path, start).some((s) => goals.includes(s));
}

/** Nombre d'écrans franchis avant d'atteindre l'arrivée (null si jamais atteinte). */
export function navigationsToGoal(path: PathStep[], start: string, goals: string[]): number | null {
  const seen = visited(path, start);
  const i = seen.findIndex((s) => goals.includes(s));
  return i < 0 ? null : i;
}

export type JourneyInput = { path: PathStep[] | null; success: boolean; confidence: string };

export type JourneySummary = {
  n: number;
  /** Chemin le plus court prévu par le prototype (noms d'écrans). */
  expected: string[] | null;
  direct: number;
  indirect: number;
  failed: number;
  /** Pour chaque écran du chemin prévu : combien de participants l'ont atteint. */
  funnel: { id: string; reached: number }[];
  /** Où s'arrêtent ceux qui n'ont pas atteint l'arrivée. */
  stops: { id: string; count: number; sure: number }[];
  /** Chemins les plus fréquents. */
  paths: { screens: string[]; count: number; success: boolean }[];
  /** Gestes qui ne mènent nulle part, par écran et élément. */
  deadClicks: { screen: string; label: string; count: number }[];
  medianSteps: number | null;
};

const medianOf = (v: number[]) => {
  if (!v.length) return null;
  const s = [...v].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
};

export function summarizeJourneys(answers: JourneyInput[], graph: Map<string, Set<string>>, start: string, goals: string[]): JourneySummary {
  const expected = shortestPath(graph, start, goals);
  const best = expected ? expected.length - 1 : null;
  let direct = 0;
  let indirect = 0;
  const funnel = new Map<string, number>((expected ?? []).map((id) => [id, 0]));
  const stops = new Map<string, { count: number; sure: number }>();
  const paths = new Map<string, { screens: string[]; count: number; success: boolean }>();
  const dead = new Map<string, { screen: string; label: string; count: number }>();
  const steps: number[] = [];
  for (const a of answers) {
    const path = a.path ?? [];
    const seen = visited(path, start);
    const nav = navigationsToGoal(path, start, goals);
    if (a.success && nav != null && best != null && nav <= best) direct++;
    else if (a.success) indirect++;
    else {
      const last = seen[seen.length - 1];
      const cur = stops.get(last) ?? { count: 0, sure: 0 };
      stops.set(last, { count: cur.count + 1, sure: cur.sure + (a.confidence === "sur" ? 1 : 0) });
    }
    for (const id of new Set(seen)) if (funnel.has(id)) funnel.set(id, funnel.get(id)! + 1);
    // Chemin résumé jusqu'à l'arrivée (ou jusqu'au bout) : on coupe après l'écran d'arrivée.
    const cut = nav != null ? seen.slice(0, nav + 1) : seen;
    const key = cut.join(">");
    const p = paths.get(key) ?? { screens: cut, count: 0, success: a.success };
    paths.set(key, { ...p, count: p.count + 1 });
    for (const s of path) {
      if (s.to) continue;
      const label = s.el || "zone sans élément";
      const k = `${s.s}|${label}`;
      const d = dead.get(k) ?? { screen: s.s, label, count: 0 };
      dead.set(k, { ...d, count: d.count + 1 });
    }
    steps.push(path.length);
  }
  return {
    n: answers.length,
    expected,
    direct,
    indirect,
    failed: answers.length - direct - indirect,
    funnel: [...funnel].map(([id, reached]) => ({ id, reached })),
    stops: [...stops].map(([id, v]) => ({ id, ...v })).sort((a, b) => b.count - a.count),
    paths: [...paths.values()].sort((a, b) => b.count - a.count).slice(0, 6),
    deadClicks: [...dead.values()].sort((a, b) => b.count - a.count).slice(0, 8),
    medianSteps: medianOf(steps),
  };
}

/** Vérifie et nettoie un parcours envoyé par un navigateur : écrans connus, valeurs bornées, 200 gestes au plus. */
export function cleanPath(raw: unknown, screens: Set<string>): PathStep[] {
  if (!Array.isArray(raw)) return [];
  const clamp = (n: unknown) => Math.min(1, Math.max(0, Number(n) || 0));
  return raw
    .slice(0, 200)
    .map((r) => r as Record<string, unknown>)
    .filter((r) => typeof r.s === "string" && screens.has(r.s))
    .map((r) => ({
      s: String(r.s),
      x: Math.round(clamp(r.x) * 1000) / 1000,
      y: Math.round(clamp(r.y) * 1000) / 1000,
      el: typeof r.el === "string" ? r.el.slice(0, 80) : "",
      to: typeof r.to === "string" && screens.has(r.to) ? r.to : null,
      t: Math.min(3_600_000, Math.max(0, Math.round(Number(r.t) || 0))),
    }));
}

/* ---------- Nettoyage du HTML produit par l'IA ---------- */

/** Image neutre qui remplace toute image externe (pas de réseau dans le cadre, et pas de pistage des participants). */
export const PLACEHOLDER_IMG =
  "data:image/svg+xml;utf8," +
  encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="4" height="3" viewBox="0 0 4 3"><rect width="4" height="3" fill="#E4E1DA"/></svg>');

/**
 * Retire tout ce qui pourrait agir hors de l'écran : scripts, cadres, gestionnaires on*, liens javascript:,
 * ressources externes. Approche par motifs : la vraie barrière reste l'iframe sandbox et la CSP sans réseau.
 */
export function sanitizePrototypeHtml(html: string): string {
  let s = html;
  s = s.replace(/<script\b[\s\S]*?<\/script\s*>/gi, "").replace(/<\/?script\b[^>]*>/gi, "");
  s = s.replace(/<(iframe|frame|frameset|object|embed|applet|portal|link|meta|base)\b[\s\S]*?(?:\/>|>)/gi, "").replace(/<\/(iframe|frame|frameset|object|embed|applet|portal)\s*>/gi, "");
  // Attributs dangereux, seulement à l'intérieur des balises (pas dans le texte visible).
  s = s.replace(/<[a-zA-Z][^>]*>/g, (tag) =>
    tag
      .replace(/\s(on[a-z]+|formaction|srcdoc|srcset|ping|action)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
      .replace(/(href|src|xlink:href)\s*=\s*(["'])\s*(?:javascript|vbscript|data:text\/html)[^"']*\2/gi, "$1=$2#$2"),
  );
  s = s.replace(/@import[^;]*;?/gi, "");
  s = s.replace(/url\(\s*(['"]?)(?:https?:)?\/\/[^)]*\)/gi, "none");
  s = s.replace(/<img\b([^>]*?)\ssrc\s*=\s*(["'])(.*?)\2/gi, (m, before: string, q: string, src: string) =>
    src.startsWith("data:image/") || src.startsWith("/api/media/") ? m : `<img${before} src=${q}${PLACEHOLDER_IMG}${q}`,
  );
  return s;
}

/** Feuille de base commune à tous les prototypes. */
export const BASE_CSS =
  "*,*::before,*::after{box-sizing:border-box}html,body{margin:0}body{-webkit-text-size-adjust:100%}img,svg{max-width:100%}" +
  "section[data-screen][hidden]{display:none!important}a{cursor:pointer}";

/** Assemble le document à partir des styles et des sections. */
export function assemblePrototype(parts: { css: string; section: string }[], lang = "fr"): string {
  const css = parts.map((p) => p.css).join("\n");
  const body = parts.map((p) => p.section).join("\n");
  return sanitizePrototypeHtml(
    `<!doctype html><html lang="${lang}"><head><style>${BASE_CSS}</style><style>${css}</style></head><body>\n${body}\n</body></html>`,
  );
}

/* ---------- Moteur injecté dans le cadre ---------- */

export type RuntimeMode = "play" | "edit" | "static";

/**
 * Le moteur, en JavaScript simple (ES2017) : écrit en texte pour que rien ne le transforme à la compilation.
 * play : navigation et rapport de chaque geste ; edit : choisir un élément à relier ; static : un écran, rien d'autre.
 */
const RUNTIME = `(function(){
var C=__CFG__;
var screens=[].slice.call(document.querySelectorAll('section[data-screen]'));
var cur=null,hist=[],t0=Date.now();
var SEL=${JSON.stringify(CLICKABLE)};
function post(m){m.am=1;try{parent.postMessage(m,'*')}catch(e){}}
function exists(id){return screens.some(function(s){return s.getAttribute('data-screen')===id})}
function show(id,push){
  if(!exists(id))return false;
  if(push&&cur)hist.push(cur);
  cur=id;
  screens.forEach(function(s){if(s.getAttribute('data-screen')===id)s.removeAttribute('hidden');else s.setAttribute('hidden','')});
  window.scrollTo(0,0);
  post({type:'screen',screen:id,depth:hist.length});
  return true;
}
function label(el){if(!el)return '';var t=el.getAttribute('aria-label')||el.innerText||el.value||el.getAttribute('alt')||el.getAttribute('title')||el.getAttribute('placeholder')||'';return String(t).replace(/\\s+/g,' ').trim().slice(0,80)}
function size(){var d=document.documentElement;return{w:Math.max(d.scrollWidth,1),h:Math.min(Math.max(d.scrollHeight,1),C.cap)}}
function targetOf(el){
  if(!el||!el.closest)return null;
  var g=el.closest('[data-goto]');
  if(g&&g.tagName==='FORM'){
    var b=el.closest('button,input[type=submit],input[type=image]');
    if(b&&(b.tagName==='INPUT'||!b.getAttribute('type')||b.getAttribute('type')==='submit'))return g.getAttribute('data-goto');
    return null;
  }
  return g?g.getAttribute('data-goto'):null;
}
function go(to){if(to==='back'){var p=hist.pop();if(p)show(p,false);return true}return show(to,true)}
if(C.mode==='edit'){
  var st=document.createElement('style');
  st.textContent='[data-goto]{outline:2px dashed rgba(18,18,18,.55)!important;outline-offset:2px}[data-am-hover]{outline:3px solid #FF5B00!important;outline-offset:2px;cursor:crosshair!important}';
  document.head.appendChild(st);
  document.addEventListener('mouseover',function(e){var el=e.target.closest&&e.target.closest(SEL);[].forEach.call(document.querySelectorAll('[data-am-hover]'),function(x){x.removeAttribute('data-am-hover')});if(el)el.setAttribute('data-am-hover','')},true);
}
document.addEventListener('click',function(e){
  var el=e.target&&e.target.closest?e.target.closest(SEL):null;
  if(C.mode==='static'){e.preventDefault();return}
  if(C.mode==='edit'){
    e.preventDefault();e.stopPropagation();
    if(el){var all=[].slice.call(document.querySelectorAll(SEL));post({type:'pick',index:all.indexOf(el),label:label(el),goto:el.getAttribute('data-goto'),screen:cur})}
    return;
  }
  var to=targetOf(e.target);
  if(e.target.closest&&(e.target.closest('a')||e.target.closest('[data-goto]')||e.target.closest('button[type=submit],button:not([type]),input[type=submit]')))e.preventDefault();
  var s=size();
  var ok=to&&(to==='back'||exists(to));
  post({type:'step',s:cur,x:Math.min(1,Math.max(0,e.pageX/s.w)),y:Math.min(1,Math.max(0,e.pageY/s.h)),el:label(el),to:ok&&to!=='back'?to:(ok&&to==='back'?(hist[hist.length-1]||null):null),t:Date.now()-t0});
  if(ok)go(to);
},true);
document.addEventListener('submit',function(e){
  e.preventDefault();
  if(C.mode!=='play')return;
  var to=e.target.getAttribute&&e.target.getAttribute('data-goto');
  if(to&&exists(to)){post({type:'step',s:cur,x:0,y:0,el:'Entrée',to:to,t:Date.now()-t0});go(to)}
},true);
window.addEventListener('message',function(e){var m=e.data;if(!m||m.am!==1)return;if(m.type==='go'){hist=[];show(m.screen,false)}});
show(C.screen&&exists(C.screen)?C.screen:(screens[0]&&screens[0].getAttribute('data-screen')),false);
post({type:'ready',screens:screens.map(function(s){return s.getAttribute('data-screen')})});
})();`;

function nonce(): string {
  const a = new Uint8Array(12);
  globalThis.crypto.getRandomValues(a);
  return Array.from(a, (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Document à placer dans <iframe sandbox="allow-scripts" srcdoc>. `origin` autorise les images
 * hébergées par Angle mort (/api/media) ; rien d'autre ne sort du cadre.
 */
export function buildSrcDoc(html: string, opts: { mode: RuntimeMode; screen?: string | null; format: "mobile" | "desktop"; origin?: string }): string {
  const n = nonce();
  const vp = VIEWPORT[opts.format];
  const csp = [
    "default-src 'none'",
    `img-src data: blob:${opts.origin ? ` ${opts.origin}` : ""}`,
    "style-src 'unsafe-inline'",
    "font-src data:",
    `script-src 'nonce-${n}'`,
    "form-action 'none'",
    "base-uri 'none'",
  ].join("; ");
  const cfg = JSON.stringify({ mode: opts.mode, screen: opts.screen ?? null, cap: SCREEN_CAP[opts.format] });
  const head =
    `<meta http-equiv="Content-Security-Policy" content="${csp}">` +
    `<meta name="viewport" content="width=${opts.format === "mobile" ? "device-width" : vp.width}, initial-scale=1">` +
    `<script nonce="${n}">document.addEventListener('DOMContentLoaded',function(){${RUNTIME.replace("__CFG__", cfg)}});</script>`;
  const clean = sanitizePrototypeHtml(html);
  return /<head[^>]*>/i.test(clean) ? clean.replace(/<head([^>]*)>/i, `<head$1>${head}`) : `<!doctype html><html><head>${head}</head><body>${clean}</body></html>`;
}

/** Noms lisibles des écrans, pour les rapports. */
export function screenNames(screens: Pick<ProtoScreen, "id" | "name">[]): Map<string, string> {
  return new Map(screens.map((s) => [s.id, s.name]));
}

/* ---------- Remplacer des écrans (correctif v2 en code, DEC-62) ---------- */

/** Découpe un fragment en écrans : chaque <section data-screen> de premier niveau, jusqu'à la suivante. */
export function sectionsOf(html: string): Map<string, string> {
  const body = /<body[^>]*>([\s\S]*)<\/body>/i.exec(html)?.[1] ?? html;
  const starts = [...body.matchAll(SCREEN_RE)].map((m) => ({ id: m[1], at: m.index ?? 0 }));
  const out = new Map<string, string>();
  starts.forEach((s, i) => {
    const chunk = body.slice(s.at, i + 1 < starts.length ? starts[i + 1].at : body.length);
    const end = chunk.lastIndexOf("</section>");
    if (end > 0 && !out.has(s.id)) out.set(s.id, chunk.slice(0, end + "</section>".length));
  });
  return out;
}

/** Remplace des écrans existants (mêmes identifiants) et ajoute des règles CSS à la fin de l'en-tête. */
export function replaceSections(html: string, replacements: Map<string, string>, extraCss = ""): string {
  const current = sectionsOf(html);
  let out = html;
  for (const [id, section] of replacements) {
    const old = current.get(id);
    if (old) out = out.replace(old, () => section);
  }
  if (extraCss.trim()) out = out.replace(/<\/head>/i, () => `<style>${extraCss}</style></head>`);
  return sanitizePrototypeHtml(out);
}
