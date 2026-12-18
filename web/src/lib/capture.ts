import "server-only";
import { existsSync } from "node:fs";
import puppeteer from "puppeteer-core";
import { assertPublicUrl, looksPrivateHost } from "./net-guard";
import type { AuditIssue, Format, PageElement } from "./types";

/*
 * Robot de capture (DEC-19, DEC-45) : ouvre une page publique dans Chrome sans interface, au format
 * d'un téléphone ou d'un ordinateur, et rend l'écran tel qu'il s'affiche à l'ouverture (c'est ce que
 * voit un participant avant son premier geste). Il relève aussi les éléments cliquables visibles,
 * avec leur nom accessible, et un audit rapide de ce qu'il lit dans le code.
 */

const CHROME_PATHS = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
];

const VIEWPORTS: Record<Format, { width: number; height: number; deviceScaleFactor: number; isMobile: boolean; hasTouch: boolean; userAgent?: string }> = {
  mobile: {
    width: 390,
    height: 844,
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
  },
  desktop: { width: 1440, height: 900, deviceScaleFactor: 1, isMobile: false, hasTouch: false },
};

export type Capture = { png: Uint8Array; width: number; height: number; title: string; finalUrl: string; elements: PageElement[]; audit: AuditIssue[] };

export function chromePath(): string | null {
  return CHROME_PATHS.find((p): p is string => Boolean(p) && existsSync(p!)) ?? null;
}

export async function capturePage(rawUrl: string, format: Format): Promise<Capture> {
  const url = await assertPublicUrl(rawUrl);
  const executablePath = chromePath();
  if (!executablePath) throw new Error("Chrome introuvable sur cet ordinateur : définis CHROME_PATH dans web/.env.local.");
  const vp = VIEWPORTS[format];
  const browser = await puppeteer.launch({ executablePath, headless: true, args: ["--no-first-run", "--disable-extensions", "--mute-audio"] });
  try {
    const page = await browser.newPage();
    // La page capturée ne doit pas pouvoir atteindre le réseau local à travers le robot.
    await page.setRequestInterception(true);
    page.on("request", (req) => {
      try {
        const u = new URL(req.url());
        if (["http:", "https:"].includes(u.protocol) && looksPrivateHost(u.hostname)) return void req.abort().catch(() => {});
      } catch {
        // adresses data:, blob: : laissées passer
      }
      // Si la page se ferme pendant la requête, la promesse échoue : sans importance, on l'ignore.
      void req.continue().catch(() => {});
    });
    if (vp.userAgent) await page.setUserAgent(vp.userAgent);
    await page.setViewport({ width: vp.width, height: vp.height, deviceScaleFactor: vp.deviceScaleFactor, isMobile: vp.isMobile, hasTouch: vp.hasTouch });
    await page.goto(url.href, { waitUntil: "networkidle2", timeout: 30_000 });
    await new Promise((r) => setTimeout(r, 600)); // animations d'arrivée
    const finalUrl = page.url();
    if (looksPrivateHost(new URL(finalUrl).hostname)) throw new Error("La page a redirigé vers une adresse locale : capture annulée.");

    const { elements, audit, title } = await page.evaluate(() => {
      const W = window.innerWidth;
      const H = window.innerHeight;
      const visible = (el: Element) => {
        const r = el.getBoundingClientRect();
        const s = getComputedStyle(el);
        // Plus de 2 px : on écarte les éléments masqués visuellement (liens d'évitement, textes pour lecteurs d'écran).
        return r.width > 2 && r.height > 2 && r.bottom > 0 && r.top < H && r.right > 0 && r.left < W && s.visibility !== "hidden" && s.display !== "none" && Number(s.opacity) > 0.05;
      };
      const nameOf = (el: Element): string => {
        const aria = el.getAttribute("aria-label");
        if (aria?.trim()) return aria.trim();
        const by = el.getAttribute("aria-labelledby");
        if (by) {
          const t = by
            .split(/\s+/)
            .map((id) => document.getElementById(id)?.textContent ?? "")
            .join(" ")
            .trim();
          if (t) return t;
        }
        if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) {
          const lab = el.id ? document.querySelector(`label[for="${CSS.escape(el.id)}"]`)?.textContent?.trim() : "";
          if (lab) return lab;
          const wrap = el.closest("label")?.textContent?.trim();
          if (wrap) return wrap;
          if (el instanceof HTMLInputElement && ["submit", "button"].includes(el.type) && el.value) return el.value;
          return el.getAttribute("placeholder")?.trim() ? `(indice) ${el.getAttribute("placeholder")}` : "";
        }
        const text = (el as HTMLElement).innerText?.replace(/\s+/g, " ").trim();
        if (text) return text;
        const img = el.querySelector("img[alt]")?.getAttribute("alt")?.trim();
        if (img) return img;
        return el.getAttribute("title")?.trim() ?? "";
      };
      const roleOf = (el: Element) =>
        el.getAttribute("role") ?? ({ A: "lien", BUTTON: "bouton", INPUT: "champ", SELECT: "liste", TEXTAREA: "champ", SUMMARY: "bouton" } as Record<string, string>)[el.tagName] ?? "cliquable";

      const nodes = [...document.querySelectorAll("a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], [role=link], [role=tab], [role=menuitem], [onclick]")].filter(visible);
      const elements = nodes.slice(0, 120).map((el) => {
        const r = el.getBoundingClientRect();
        const x = Math.max(0, r.left) / W;
        const y = Math.max(0, r.top) / H;
        return {
          x,
          y,
          w: Math.min(W, r.right) / W - x,
          h: Math.min(H, r.bottom) / H - y,
          name: nameOf(el).slice(0, 120),
          role: roleOf(el),
          cssW: Math.round(r.width),
          cssH: Math.round(r.height),
        };
      });

      const issue = (code: string, wcag: string, label: string, examples: string[]) => ({ code, wcag, label, count: examples.length, examples: examples.slice(0, 4) });
      const noName = elements.filter((e) => !e.name || e.name.startsWith("(indice)")).map((e) => `${e.role} à ${Math.round(e.x * 100)} %, ${Math.round(e.y * 100)} %`);
      const small = elements.filter((e) => e.cssW < 24 || e.cssH < 24).map((e) => `${e.name || e.role} (${e.cssW} × ${e.cssH} px)`);
      const imgs = [...document.querySelectorAll("img")].filter((i) => visible(i) && !i.hasAttribute("alt")).map((i) => (i.getAttribute("src") ?? "").split("/").pop()?.slice(0, 40) ?? "image");
      const tinyText = [...document.querySelectorAll("p, span, a, li, small, label, td")]
        .filter((el) => visible(el) && (el as HTMLElement).innerText?.trim() && parseFloat(getComputedStyle(el).fontSize) < 12)
        .map((el) => `« ${(el as HTMLElement).innerText.trim().slice(0, 40)} » (${getComputedStyle(el).fontSize})`);
      const audit = [
        issue("sans-nom", "4.1.2", "Éléments cliquables sans nom accessible : un lecteur d'écran ou un agent IA ne sait pas ce qu'ils font", noName),
        issue("cible-petite", "2.5.8", "Cibles de moins de 24 × 24 px : difficiles à toucher du doigt", small),
        issue("image-sans-alt", "1.1.1", "Images sans attribut alt", imgs),
        issue("texte-petit", "1.4.4", "Textes de moins de 12 px : souvent ceux qu'on rate (comme notre note sur les crédits IA)", tinyText),
        ...(document.documentElement.lang ? [] : [issue("sans-lang", "3.1.1", "Page sans langue déclarée (attribut lang)", ["<html>"])]),
      ].filter((i) => i.count > 0);
      return { elements: elements.map((e) => ({ x: e.x, y: e.y, w: e.w, h: e.h, name: e.name, role: e.role })), audit, title: document.title };
    });

    const png = await page.screenshot({ type: "png" });
    return { png: new Uint8Array(png), width: vp.width * vp.deviceScaleFactor, height: vp.height * vp.deviceScaleFactor, title, finalUrl, elements, audit };
  } finally {
    await browser.close();
  }
}
