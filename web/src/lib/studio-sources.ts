import "server-only";
import path from "node:path";
import puppeteer, { type Browser } from "puppeteer-core";
import { chromePath } from "./capture";
import { detectRoutes, IGNORED, localImports, parseRepo } from "./github-parse";
import { writeUpload } from "./media";
import { assertPublicUrl, looksPrivateHost } from "./net-guard";
import { imageDataUrl } from "./openrouter";
import { SCREEN_CAP, VIEWPORT } from "./prototype";
import { newId } from "./repo";
import type { Format, StudioSourceType } from "./types";

/*
 * Studio (DEC-61) : lire une source pour que l'IA puisse la recréer.
 * - GitHub : arborescence, écrans repérés (routes), et pour chaque écran son fichier et ses imports locaux.
 * - Page web : le robot l'ouvre (sans accès au réseau local), relève un DOM allégé, les styles calculés,
 *   les liens internes, et télécharge les images visibles pour les héberger nous-mêmes.
 * - Code collé, ou captures d'écran.
 * Rien n'est gardé de la source au-delà de ce qui sert au prototype (images hébergées comprises).
 */

export type Candidate = { ref: string; label: string };
export type Material = { text: string; imageUrls: string[] };
export type Asset = { url: string; alt: string; from: string };

export type Source = {
  kind: StudioSourceType;
  title: string;
  /** Ce que lit l'IA qui choisit les écrans et les parcours. */
  summary: string;
  candidates: Candidate[];
  planImages: string[];
  /** Ce que lit l'IA qui recrée un écran donné. */
  material(ref: string): Promise<Material>;
  close(): Promise<void>;
};

const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n)}\n[… tronqué]` : s);

/* ---------- Images hébergées par Angle mort ---------- */

const IMG_EXT: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif", "image/svg+xml": "svg" };

async function hostImage(url: string, prefix: string): Promise<string | null> {
  try {
    const u = await assertPublicUrl(url);
    const res = await fetch(u, { signal: AbortSignal.timeout(10_000), redirect: "follow" });
    if (!res.ok) return null;
    if (looksPrivateHost(new URL(res.url).hostname)) return null;
    const type = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    const ext = IMG_EXT[type];
    if (!ext) return null;
    const buf = new Uint8Array(await res.arrayBuffer());
    if (buf.byteLength > 2_000_000) return null;
    const file = `${prefix}-img-${newId()}.${ext}`;
    await writeUpload(file, buf);
    return `/api/media/${file}`;
  } catch {
    return null;
  }
}

const assetsText = (assets: Asset[]) =>
  assets.length
    ? `Images disponibles (utilise EXACTEMENT ces adresses dans src, aucune autre) :\n${assets.map((a) => `- ${a.url} — ${a.alt || "sans texte alternatif"} (origine : ${a.from})`).join("\n")}`
    : "Aucune image disponible : remplace les photos et logos par des blocs neutres ou du SVG en ligne.";

/* ---------- Page web ---------- */

type Snapshot = { url: string; title: string; dom: string; styles: string; links: { text: string; href: string }[]; images: { src: string; alt: string }[]; shots: string[] };

async function snapshot(browser: Browser, raw: string, format: Format): Promise<Snapshot> {
  const url = await assertPublicUrl(raw);
  const vp = VIEWPORT[format];
  const page = await browser.newPage();
  try {
    await page.setRequestInterception(true);
    page.on("request", (req) => {
      try {
        const u = new URL(req.url());
        if (["http:", "https:"].includes(u.protocol) && looksPrivateHost(u.hostname)) return void req.abort().catch(() => {});
      } catch {
        // data:, blob:
      }
      void req.continue().catch(() => {});
    });
    if (format === "mobile")
      await page.setUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1");
    await page.setViewport({ width: vp.width, height: vp.height, deviceScaleFactor: format === "mobile" ? 2 : 1, isMobile: format === "mobile", hasTouch: format === "mobile" });
    await page.goto(url.href, { waitUntil: "networkidle2", timeout: 30_000 });
    if (looksPrivateHost(new URL(page.url()).hostname)) throw new Error("La page a redirigé vers une adresse locale : lecture annulée.");
    const cap = SCREEN_CAP[format];
    // Défilement progressif : les images chargées à la demande apparaissent.
    await page.evaluate(async (capPx: number) => {
      const h = Math.min(document.documentElement.scrollHeight, capPx);
      for (let y = 0; y < h; y += Math.round(window.innerHeight * 0.8)) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 120));
      }
      window.scrollTo(0, 0);
    }, cap);
    await new Promise((r) => setTimeout(r, 400));
    const data = await page.evaluate(() => {
      const keep = new Set(["class", "id", "href", "src", "alt", "aria-label", "role", "type", "placeholder", "name", "value", "for", "title", "aria-expanded", "aria-current", "disabled", "checked", "selected", "colspan"]);
      const clone = document.body.cloneNode(true) as HTMLElement;
      clone.querySelectorAll("script,style,noscript,iframe,template,link,meta,canvas,video,audio").forEach((e) => e.remove());
      clone.querySelectorAll("svg").forEach((s) => {
        const r = document.createElement("svg-icone");
        const l = s.getAttribute("aria-label") ?? s.querySelector("title")?.textContent;
        if (l) r.setAttribute("aria-label", l.slice(0, 60));
        s.replaceWith(r);
      });
      clone.querySelectorAll("*").forEach((el) => {
        for (const a of [...el.attributes]) {
          if (!keep.has(a.name)) el.removeAttribute(a.name);
          else if (a.value.length > 140) el.setAttribute(a.name, a.value.slice(0, 140));
        }
      });
      const dom = clone.innerHTML.replace(/\s+/g, " ").replace(/>\s+</g, "><");
      const pick = ["body", "header", "nav", "main", "h1", "h2", "h3", "p", "a", "button", "input", "footer", "[class*=card]", "[class*=price]"];
      const props = ["font-family", "font-size", "font-weight", "line-height", "color", "background-color", "border", "border-radius", "padding", "letter-spacing", "text-transform", "box-shadow"];
      const styles = pick
        .map((sel) => {
          const el = [...document.querySelectorAll(sel)].find((e) => (e as HTMLElement).offsetParent !== null || sel === "body");
          if (!el) return "";
          const cs = getComputedStyle(el);
          return `${sel} { ${props.map((p) => `${p}: ${cs.getPropertyValue(p)}`).join("; ")} }`;
        })
        .filter(Boolean)
        .join("\n");
      const root = getComputedStyle(document.documentElement);
      const vars = [...root].filter((p) => p.startsWith("--")).slice(0, 60).map((p) => `${p}: ${root.getPropertyValue(p).trim()}`).join("; ");
      const seen = new Set<string>();
      const links = [...document.querySelectorAll("a[href]")]
        .map((a) => ({ text: ((a as HTMLElement).innerText || a.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim().slice(0, 60), href: (a as HTMLAnchorElement).href }))
        .filter((l) => {
          try {
            const u = new URL(l.href);
            if (u.origin !== location.origin || !l.text) return false;
            const key = u.pathname + u.search;
            if (key === location.pathname + location.search || seen.has(key)) return false;
            seen.add(key);
            return true;
          } catch {
            return false;
          }
        })
        .slice(0, 40);
      const images = [...document.images]
        .filter((i) => i.naturalWidth >= 24 && i.getBoundingClientRect().width >= 24 && (i.currentSrc || i.src).startsWith("http"))
        .slice(0, 12)
        .map((i) => ({ src: i.currentSrc || i.src, alt: i.alt.slice(0, 80) }));
      return { title: document.title, dom, styles: `${styles}\n:root { ${vars} }`, links, images, height: document.documentElement.scrollHeight, width: document.documentElement.scrollWidth };
    });
    const top = await page.screenshot({ type: "jpeg", quality: 80 });
    const full = await page.screenshot({ type: "jpeg", quality: 70, clip: { x: 0, y: 0, width: data.width, height: Math.min(data.height, cap) }, captureBeyondViewport: true });
    const shots = [top, full].map((b) => `data:image/jpeg;base64,${Buffer.from(b).toString("base64")}`);
    return { url: page.url(), title: data.title, dom: data.dom, styles: data.styles, links: data.links, images: data.images, shots };
  } finally {
    await page.close().catch(() => {});
  }
}

async function urlSource(raw: string, format: Format, prefix: string): Promise<Source> {
  const executablePath = chromePath();
  if (!executablePath) throw new Error("Chrome introuvable sur cet ordinateur : définis CHROME_PATH dans web/.env.local.");
  const browser = await puppeteer.launch({ executablePath, headless: true, args: ["--no-first-run", "--disable-extensions", "--mute-audio"] });
  try {
    const start = await snapshot(browser, raw, format);
    const cache = new Map<string, Snapshot>([[start.url, start]]);
    const startRef = start.url;
    return {
      kind: "url",
      title: start.title || new URL(start.url).hostname,
      summary: [
        `Page d'accueil analysée : ${start.url} — « ${start.title} »`,
        `Liens internes de cette page (chacun peut devenir un écran) :\n${start.links.map((l) => `- « ${l.text} » → ${l.href}`).join("\n") || "(aucun)"}`,
        `DOM allégé de la page :\n${cut(start.dom, 30_000)}`,
      ].join("\n\n"),
      candidates: [{ ref: startRef, label: `Page analysée (${new URL(start.url).pathname})` }, ...start.links.map((l) => ({ ref: l.href, label: `« ${l.text} » (${new URL(l.href).pathname})` }))],
      planImages: [start.shots[0]],
      async material(ref) {
        let snap = cache.get(ref);
        if (!snap) {
          snap = await snapshot(browser, ref, format);
          cache.set(ref, snap);
        }
        const assets: Asset[] = [];
        for (const img of snap.images.slice(0, 10)) {
          const hosted = await hostImage(img.src, prefix);
          if (hosted) assets.push({ url: hosted, alt: img.alt, from: path.basename(new URL(img.src).pathname).slice(0, 60) });
        }
        return {
          text: [
            `Page source : ${snap.url} — « ${snap.title} »`,
            `Styles calculés des éléments clés :\n${cut(snap.styles, 6000)}`,
            assetsText(assets),
            `DOM allégé (texte exact à reprendre) :\n${cut(snap.dom, 45_000)}`,
            "Images jointes : 1) l'écran tel qu'il s'affiche à l'ouverture ; 2) la page entière (jusqu'à la limite de hauteur).",
          ].join("\n\n"),
          imageUrls: snap.shots,
        };
      },
      close: () => browser.close(),
    };
  } catch (e) {
    await browser.close().catch(() => {});
    throw e;
  }
}

/* ---------- GitHub ---------- */

const GH_HEADERS = { Accept: "application/vnd.github+json", "User-Agent": "angle-mort-app" };

async function gh<T>(p: string): Promise<T> {
  const res = await fetch(`https://api.github.com${p}`, { headers: GH_HEADERS, signal: AbortSignal.timeout(20_000) });
  if (res.status === 404) throw new Error("Dépôt introuvable ou privé : Angle mort ne lit que les dépôts publics.");
  if (res.status === 403) throw new Error("Limite de l'API GitHub atteinte (60 lectures par heure sans compte). Réessaie plus tard.");
  if (!res.ok) throw new Error(`GitHub ${res.status}`);
  return (await res.json()) as T;
}

async function githubSource(input: string, prefix: string): Promise<Source> {
  const parsed = parseRepo(input);
  if (!parsed) throw new Error("Adresse de dépôt invalide : github.com/propriétaire/dépôt");
  const { owner, name } = parsed;
  const meta = await gh<{ default_branch: string; description: string | null; private: boolean; full_name: string }>(`/repos/${owner}/${name}`);
  if (meta.private) throw new Error("Dépôt privé : Angle mort ne lit que les dépôts publics.");
  const tree = await gh<{ tree: { path: string; type: string }[] }>(`/repos/${owner}/${name}/git/trees/${encodeURIComponent(meta.default_branch)}?recursive=1`);
  const all = tree.tree.filter((t) => t.type === "blob").map((t) => t.path);
  const paths = new Set(all);
  const routes = detectRoutes(all);
  if (!routes.length) throw new Error("Aucun écran repéré dans ce dépôt (Next.js, Nuxt, SvelteKit, Astro ou HTML statique).");
  const cache = new Map<string, string>();
  const raw = async (file: string): Promise<string> => {
    if (cache.has(file)) return cache.get(file)!;
    const res = await fetch(`https://raw.githubusercontent.com/${owner}/${name}/${encodeURIComponent(meta.default_branch)}/${file.split("/").map(encodeURIComponent).join("/")}`, {
      signal: AbortSignal.timeout(15_000),
    });
    const text = res.ok ? (await res.text()).slice(0, 120_000) : "";
    cache.set(file, text);
    return text;
  };
  const find = (re: RegExp, limit: number) => all.filter((p) => re.test(p) && !IGNORED.test(p)).slice(0, limit);
  const styleFiles = find(/(^|\/)(globals?|index|app|main|styles?)\.(css|scss)$/i, 3);
  const configFiles = find(/(^|\/)tailwind\.config\.(js|ts|cjs|mjs)$/, 1);
  const layoutFiles = find(/(^|\/)(src\/)?app\/layout\.(tsx|jsx)$|(^|\/)pages\/_app\.(tsx|jsx)$|(^|\/)app\.vue$|(^|\/)src\/routes\/\+layout\.svelte$/, 2);
  const [readme, pkg, ...shared] = await Promise.all([
    raw(all.find((p) => /^readme\.md$/i.test(p)) ?? "README.md"),
    raw(all.find((p) => p === "package.json") ?? "package.json"),
    ...[...styleFiles, ...configFiles, ...layoutFiles].map(raw),
  ]);
  const sharedNames = [...styleFiles, ...configFiles, ...layoutFiles];
  const styleHint = sharedNames.map((f, i) => `--- ${f}\n${cut(shared[i], 12_000)}`).join("\n\n");
  const usable = routes.filter((r) => !/(^|\/)(api|admin|auth\/callback)(\/|$)/.test(r.path)).slice(0, 30);
  const previews = await Promise.all(usable.slice(0, 14).map(async (r) => `--- ${r.path} (${r.file})\n${cut(await raw(r.file), 2500)}`));
  const publicFiles = all.filter((p) => /^(public|static)\/.+\.(png|jpe?g|webp|gif|svg)$/i.test(p));
  const hosted = new Map<string, string>();

  return {
    kind: "github",
    title: meta.full_name,
    summary: [
      `Dépôt ${meta.full_name}. ${meta.description ?? ""}`,
      `package.json :\n${cut(pkg, 3000)}`,
      `README :\n${cut(readme, 3000)}`,
      `Écrans repérés (routes) :\n${usable.map((r) => `- ${r.path}${r.dynamic ? " (paramètre dynamique)" : ""} — ${r.file}`).join("\n")}`,
      `Aperçu du code des écrans :\n${previews.join("\n\n")}`,
    ].join("\n\n"),
    candidates: usable.map((r) => ({ ref: r.path, label: `${r.path} (${r.file})` })),
    planImages: [],
    async material(ref) {
      const route = usable.find((r) => r.path === ref) ?? usable[0];
      const files = [route.file];
      // Le fichier de l'écran, puis ses imports locaux sur deux niveaux, 14 fichiers au plus.
      for (let depth = 0; depth < 2; depth++) {
        for (const f of [...files]) {
          for (const imp of localImports(f, await raw(f), paths)) if (!files.includes(imp) && files.length < 14) files.push(imp);
        }
      }
      const texts = await Promise.all(files.map(raw));
      let budget = 70_000;
      const code = files
        .map((f, i) => {
          const t = cut(texts[i], Math.max(1500, Math.min(20_000, budget)));
          budget -= t.length;
          return `--- ${f}\n${t}`;
        })
        .join("\n\n");
      // Images du dossier public citées dans ce code : hébergées pour le prototype.
      const assets: Asset[] = [];
      for (const pub of publicFiles) {
        const webPath = pub.replace(/^(public|static)/, "");
        if (!code.includes(webPath) || assets.length >= 8) continue;
        let url = hosted.get(pub);
        if (!url) {
          url = (await hostImage(`https://raw.githubusercontent.com/${owner}/${name}/${encodeURIComponent(meta.default_branch)}/${pub.split("/").map(encodeURIComponent).join("/")}`, prefix)) ?? "";
          hosted.set(pub, url);
        }
        if (url) assets.push({ url, alt: path.basename(pub), from: webPath });
      }
      return {
        text: [`Écran ${route.path} du dépôt ${meta.full_name}.`, `Styles et gabarits partagés :\n${styleHint || "(aucun trouvé)"}`, assetsText(assets), `Code de l'écran et de ses composants :\n${code}`].join("\n\n"),
        imageUrls: [],
      };
    },
    close: async () => {},
  };
}

/* ---------- Code collé, captures ---------- */

function codeSource(code: string): Source {
  const text = code.slice(0, 150_000);
  return {
    kind: "code",
    title: "Code collé",
    summary: `Code fourni par le designer :\n${cut(text, 50_000)}`,
    candidates: [{ ref: "code", label: "Le code collé (un ou plusieurs écrans)" }],
    planImages: [],
    async material() {
      return { text: `${assetsText([])}\n\nCode source à reproduire :\n${cut(text, 80_000)}`, imageUrls: [] };
    },
    close: async () => {},
  };
}

async function imagesSource(files: { file: string; name: string }[]): Promise<Source> {
  const urls = await Promise.all(files.map((f) => imageDataUrl(f.file)));
  return {
    kind: "images",
    title: files[0]?.name ?? "Captures",
    summary: `Captures d'écran fournies par le designer, dans l'ordre :\n${files.map((f, i) => `- capture-${i + 1} : ${f.name}`).join("\n")}\nLes images sont jointes dans le même ordre.`,
    candidates: files.map((f, i) => ({ ref: `capture-${i + 1}`, label: f.name })),
    planImages: urls.slice(0, 6),
    async material(ref) {
      const i = Math.max(0, Number(ref.replace("capture-", "")) - 1);
      return { text: `${assetsText([])}\n\nCapture à reproduire : ${files[i]?.name ?? ref}. Lis chaque texte sur l'image et reprends-le à l'identique.`, imageUrls: urls[i] ? [urls[i]] : [] };
    },
    close: async () => {},
  };
}

export type SourceInput =
  | { type: "github"; repo: string }
  | { type: "url"; url: string }
  | { type: "code"; code: string }
  | { type: "images"; files: { file: string; name: string }[] };

export async function openSource(input: SourceInput, format: Format, prefix: string): Promise<Source> {
  switch (input.type) {
    case "github":
      return githubSource(input.repo, prefix);
    case "url":
      return urlSource(input.url, format, prefix);
    case "code":
      return codeSource(input.code);
    case "images":
      return imagesSource(input.files);
  }
}
