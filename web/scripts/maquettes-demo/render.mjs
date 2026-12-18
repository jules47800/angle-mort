// Rend les maquettes de démo (tarifs v1 piégés, v2 corrigés) en PNG 900 × 1800 avec Chrome sans interface.
// Usage : npm run maquettes  (CHROME=/chemin/vers/chrome pour un autre navigateur)
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, "..", "..", "public", "demo");
const candidates = [
  process.env.CHROME,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
].filter(Boolean);
const chrome = candidates.find((c) => existsSync(c));
if (!chrome) throw new Error("Chrome introuvable : définis la variable CHROME.");

for (const v of ["v1", "v2"]) {
  execFileSync(chrome, [
    "--headless=new",
    "--disable-gpu",
    "--hide-scrollbars",
    "--force-device-scale-factor=3",
    "--window-size=300,600",
    "--virtual-time-budget=4000",
    `--screenshot=${path.join(out, `tarifs-${v}.png`)}`,
    pathToFileURL(path.join(here, `tarifs-${v}.html`)).href,
  ]);
  console.log(`tarifs-${v}.png`);
}
