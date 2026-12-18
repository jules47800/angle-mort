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

/**
 * Relier un élément désigné par son texte visible (outil MCP link_element, DEC-65). Le document est chargé
 * dans Chrome, sans réseau ; l'élément le plus proche du texte donné (exact d'abord, puis le plus court qui
 * le contient) reçoit data-goto, ou le perd si `to` est vide. Renvoie le nouveau HTML et ce qui a été touché.
 */
export async function relinkByLabel(html: string, screen: string, label: string, to: string | null, all = false): Promise<{ html: string; matched: string[] }> {
  const executablePath = chromePath();
  if (!executablePath) throw new Error("Chrome introuvable sur cet ordinateur : définis CHROME_PATH dans web/.env.local.");
  const browser = await puppeteer.launch({ executablePath, headless: true, args: ["--no-first-run", "--disable-extensions", "--mute-audio"] });
  try {
    const page = await browser.newPage();
    await page.setRequestInterception(true);
    page.on("request", (req) => void (req.url().startsWith("data:") || req.url() === "about:blank" ? req.continue() : req.abort()).catch(() => {}));
    await page.setContent(html, { waitUntil: "load", timeout: 30_000 });
    const out = await page.evaluate(
      (screenId: string, wanted: string, target: string | null, everyMatch: boolean, sel: string) => {
        const norm = (t: string) => t.replace(/\s+/g, " ").trim().toLowerCase();
        const section = [...document.querySelectorAll("section[data-screen]")].find((s) => s.getAttribute("data-screen") === screenId);
        if (!section) return { html: "", matched: [] as string[], error: "écran introuvable" };
        const text = (el: Element) => norm(el.getAttribute("aria-label") || (el as HTMLElement).textContent || (el as HTMLInputElement).value || el.getAttribute("alt") || "");
        const w = norm(wanted);
        const candidates = [...section.querySelectorAll(sel)].filter((el) => text(el).includes(w));
        const exact = candidates.filter((el) => text(el) === w);
        const pool = (exact.length ? exact : candidates).sort((a, b) => text(a).length - text(b).length);
        const chosen = everyMatch ? pool : pool.slice(0, 1);
        for (const el of chosen) {
          if (target) el.setAttribute("data-goto", target);
          else el.removeAttribute("data-goto");
        }
        const available = [...new Set([...section.querySelectorAll(sel)].map((el) => text(el).slice(0, 60)).filter(Boolean))].slice(0, 25);
        return {
          html: `<!doctype html>${document.documentElement.outerHTML}`,
          matched: chosen.map((el) => text(el).slice(0, 80)),
          error: chosen.length
            ? null
            : `aucun élément cliquable ne contient ce texte. Éléments cliquables de cet écran : ${available.map((a) => `« ${a} »`).join(", ") || "aucun"}. Pour rendre cliquable un simple texte, utilise update_screen (balise <a data-goto="…">)`,
        };
      },
      screen,
      label,
      to,
      all,
      CLICKABLE,
    );
    if (out.error) throw new Error(`Lien non posé : ${out.error}.`);
    return { html: out.html, matched: out.matched };
  } finally {
    await browser.close();
  }
}
