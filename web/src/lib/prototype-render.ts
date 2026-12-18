import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import puppeteer from "puppeteer-core";
import { chromePath } from "./capture";
import { UPLOAD_DIR } from "./db";
import { writeUpload } from "./media";
import { CLICKABLE, SCREEN_CAP, VIEWPORT } from "./prototype";
import { newId } from "./repo";
import type { Format, ProtoTarget } from "./types";

/*
 * Rendu des écrans d'un prototype (DEC-61), dans Chrome sans interface et SANS réseau :
 * une image par écran (le panel IA la regarde, le rapport y pose les cartes de clics, le pari y dessine
 * ses zones à risque) et la liste des éléments cliquables avec leur destination (le panel IA s'en sert
 * pour savoir où mène son geste).
 */

export type RenderedScreen = { id: string; image: string; imageW: number; imageH: number; targets: ProtoTarget[] };

const MIME: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif", svg: "image/svg+xml" };

/** Les images hébergées (/api/media/…) sont intégrées au document : le rendu n'a besoin d'aucun serveur. */
export async function inlineMedia(html: string): Promise<string> {
  const files = [...new Set([...html.matchAll(/\/api\/media\/([A-Za-z0-9._-]+)/g)].map((m) => m[1]))];
  let out = html;
  for (const f of files) {
    const mime = MIME[path.extname(f).slice(1).toLowerCase()];
    if (!mime) continue;
    const buf = await readFile(path.join(UPLOAD_DIR, path.basename(f))).catch(() => null);
    if (buf) out = out.split(`/api/media/${f}`).join(`data:${mime};base64,${buf.toString("base64")}`);
  }
  return out;
}

export async function renderPrototype(html: string, format: Format, prefix: string, only?: string[]): Promise<RenderedScreen[]> {
  const executablePath = chromePath();
  if (!executablePath) throw new Error("Chrome introuvable sur cet ordinateur : définis CHROME_PATH dans web/.env.local.");
  const vp = VIEWPORT[format];
  const dsf = format === "mobile" ? 2 : 1;
  const cap = SCREEN_CAP[format];
  // Sans balise viewport, Chrome en mode téléphone mettrait la page en page sur 980 px.
  const doc = (await inlineMedia(html)).replace(/<head([^>]*)>/i, '<head$1><meta name="viewport" content="width=device-width, initial-scale=1">');
  const browser = await puppeteer.launch({ executablePath, headless: true, args: ["--no-first-run", "--disable-extensions", "--mute-audio"] });
  try {
    const page = await browser.newPage();
    // Aucun accès réseau : seules les données intégrées (data:) passent.
    await page.setRequestInterception(true);
    page.on("request", (req) => {
      const u = req.url();
      if (u.startsWith("data:") || u === "about:blank") void req.continue().catch(() => {});
      else void req.abort().catch(() => {});
    });
    await page.setViewport({ width: vp.width, height: vp.height, deviceScaleFactor: dsf, isMobile: format === "mobile", hasTouch: format === "mobile" });
    await page.setContent(doc, { waitUntil: "load", timeout: 30_000 });
    const ids = await page.evaluate(() => [...document.querySelectorAll("section[data-screen]")].map((s) => s.getAttribute("data-screen") ?? ""));
    const out: RenderedScreen[] = [];
    for (const id of ids.filter((i) => i && (!only || only.includes(i)))) {
      const measured = await page.evaluate(
        (screenId: string, sel: string, capPx: number) => {
          for (const s of document.querySelectorAll("section[data-screen]")) {
            if (s.getAttribute("data-screen") === screenId) s.removeAttribute("hidden");
            else s.setAttribute("hidden", "");
          }
          window.scrollTo(0, 0);
          const d = document.documentElement;
          const W = Math.max(d.scrollWidth, 1);
          const H = Math.min(Math.max(d.scrollHeight, 1), capPx);
          const label = (el: Element) =>
            String(
              el.getAttribute("aria-label") ||
                (el as HTMLElement).innerText ||
                (el as HTMLInputElement).value ||
                el.getAttribute("alt") ||
                el.getAttribute("title") ||
                el.getAttribute("placeholder") ||
                "",
            )
              .replace(/\s+/g, " ")
              .trim()
              .slice(0, 80);
          const gotoOf = (el: Element): string | null => {
            const g = el.closest("[data-goto]");
            if (!g) return null;
            if (g.tagName !== "FORM") return g.getAttribute("data-goto");
            const b = el.closest("button,input[type=submit]");
            return b && (b.tagName === "INPUT" || !b.getAttribute("type") || b.getAttribute("type") === "submit") ? g.getAttribute("data-goto") : null;
          };
          const targets = [...document.querySelectorAll(sel)]
            .filter((el) => {
              const r = el.getBoundingClientRect();
              const st = getComputedStyle(el);
              return r.width > 2 && r.height > 2 && r.top + window.scrollY < H && st.visibility !== "hidden" && st.display !== "none";
            })
            .slice(0, 150)
            .map((el) => {
              const r = el.getBoundingClientRect();
              const top = r.top + window.scrollY;
              return {
                x: Math.max(0, r.left) / W,
                y: Math.max(0, top) / H,
                w: Math.min(r.width, W - Math.max(0, r.left)) / W,
                h: Math.min(r.height, H - Math.max(0, top)) / H,
                label: label(el),
                goto: gotoOf(el),
              };
            });
          return { W, H, targets };
        },
        id,
        CLICKABLE,
        cap,
      );
      const png = await page.screenshot({ type: "png", clip: { x: 0, y: 0, width: measured.W, height: measured.H }, captureBeyondViewport: true });
      const file = `${prefix}-${id}-${newId()}.png`;
      await writeUpload(file, new Uint8Array(png));
      out.push({ id, image: file, imageW: Math.round(measured.W * dsf), imageH: Math.round(measured.H * dsf), targets: measured.targets });
    }
    return out;
  } finally {
    await browser.close();
  }
}
