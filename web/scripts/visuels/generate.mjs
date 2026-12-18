// Génère les visuels de la direction artistique (DEC-25) avec un modèle d'image via OpenRouter.
// Usage : npm run visuels            (tous)
//         npm run visuels -- fin-salle (un seul)
// La clé est lue dans web/.env.local ; elle n'est jamais affichée. Sortie : public/visuels/<nom>.webp
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..", "..");
const out = path.join(root, "public", "visuels");

const env = Object.fromEntries(
  (await readFile(path.join(root, ".env.local"), "utf8"))
    .split(/\r?\n/)
    .filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]),
);
const KEY = process.env.OPENROUTER_API_KEY || env.OPENROUTER_API_KEY;
const MODEL = process.env.OPENROUTER_MODEL_IMAGE || env.OPENROUTER_MODEL_IMAGE || "google/gemini-nano-banana-3";
if (!KEY) throw new Error("OPENROUTER_API_KEY absente de web/.env.local");

// Direction A « Instrument » : papier, encre, une seule touche d'orange, réservée à l'angle mort.
const STYLE =
  "Editorial illustration printed in risograph style on warm off-white paper (#F4F2ED) with a faint square graph grid. " +
  "Deep ink black (#121212) confident linework and flat shapes, subtle grain. Swiss design sensibility: calm, precise, a little playful. " +
  "No gradients, no photorealism, no 3D, no logos, no watermark, and no text or letters unless explicitly asked.";

const VISUELS = {
  "seance-salle": {
    width: 1600,
    ratio: [16, 7],
    // Le modèle n'accepte que des ratios standard : on génère en 21:9 et on recadre en 16:7.
    apiRatio: "21:9",
    prompt:
      "A small classroom seen from behind: about a dozen people of varied ages and styles, each holding a smartphone. " +
      "On the front wall, a projected screen shows a large QR code next to the three capital letters GVA (the only text in the image). " +
      "One single small square on the screen is vivid orange (#E8500F); everything else is ink on paper. Wide panoramic composition, generous empty space above.",
  },
  "accueil-reticule": {
    width: 1200,
    ratio: [4, 3],
    prompt:
      "A friendly crosshair reticle character: a thick ink-black circle with four short tick marks and a solid dot at its center, " +
      "waving hello with a tiny hand drawn as a single line. Centered, small in the frame, lots of empty paper around it. Joyful but minimal.",
  },
  "fin-salle": {
    width: 1200,
    ratio: [1, 1],
    prompt:
      "Back rows of a room facing a large projected screen; silhouettes in ink black, some holding phones up. " +
      "On the screen, a 2×2 grid of squares: the top-left square is vivid orange (#E8500F) and glows like a theatre spotlight, the others stay paper white. " +
      "Suspense, the moment just before a reveal. Square composition.",
  },
};

async function generate(name, { width, ratio, apiRatio, prompt }) {
  const asked = apiRatio ?? `${ratio[0]}:${ratio[1]}`;
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json", "X-Title": "Angle mort" },
    body: JSON.stringify({
      model: MODEL,
      modalities: ["image", "text"],
      image_config: { aspect_ratio: asked },
      messages: [{ role: "user", content: `${prompt}\n\nStyle: ${STYLE}\nAspect ratio ${asked}.` }],
      usage: { include: true },
    }),
    signal: AbortSignal.timeout(180_000),
  });
  if (!res.ok) throw new Error(`${name} : OpenRouter ${res.status} ${(await res.text()).slice(0, 200)}`);
  const json = await res.json();
  const url = json.choices?.[0]?.message?.images?.[0]?.image_url?.url;
  if (!url) throw new Error(`${name} : pas d'image dans la réponse`);
  const buf = Buffer.from(url.slice(url.indexOf(",") + 1), "base64");
  const height = Math.round((width * ratio[1]) / ratio[0]);
  // Recadrage au bon ratio, puis WebP : quelques dizaines de Ko au lieu de plusieurs Mo.
  await sharp(buf).resize(width, height, { fit: "cover" }).webp({ quality: 82 }).toFile(path.join(out, `${name}.webp`));
  console.log(`${name}.webp  ${width}×${height}  coût ${Number(json.usage?.cost ?? 0).toFixed(3)} $`);
}

await mkdir(out, { recursive: true });
const only = process.argv.slice(2);
for (const [name, spec] of Object.entries(VISUELS)) {
  if (only.length && !only.includes(name)) continue;
  await generate(name, spec);
}
