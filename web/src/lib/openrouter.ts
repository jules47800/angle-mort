import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { UPLOAD_DIR } from "./db";

/* Un seul point d'accès aux modèles (DEC-08). La clé reste côté serveur, dans .env.local. */

export const PANEL_MODEL = process.env.OPENROUTER_MODEL_PANEL || "google/gemini-3.8-flash";
export const DIAGNOSTIC_MODEL = process.env.OPENROUTER_MODEL_DIAGNOSTIC || "anthropic/claude-sonnet-5.5";
/** Relecture de mission : rapide et peu cher. */
export const FAST_MODEL = process.env.OPENROUTER_MODEL_FAST || PANEL_MODEL;
/** Retouche de la maquette pour le correctif v2 (modèle qui sort des images). */
export const IMAGE_MODEL = process.env.OPENROUTER_MODEL_IMAGE || "google/gemini-nano-banana-3";
/** Studio (DEC-61) : recréer une interface en HTML demande un modèle fort en code et en vision. */
export const PROTOTYPE_MODEL = process.env.OPENROUTER_MODEL_PROTOTYPE || DIAGNOSTIC_MODEL;
/** Compatibilité agents : de vrais modèles d'agents, donc ici varier les modèles a du sens (Q-01). */
export const AGENT_MODELS = (process.env.OPENROUTER_MODELS_AGENTS || "anthropic/claude-sonnet-5.5,openai/gpt-5.6-terra,google/gemini-3.8-flash")
  .split(",")
  .map((m) => m.trim())
  .filter(Boolean);

export function hasKey(): boolean {
  return Boolean(process.env.OPENROUTER_API_KEY);
}

export class OpenRouterError extends Error {}

type JsonSchema = Record<string, unknown>;

export async function imageDataUrl(file: string): Promise<string> {
  const buf = await readFile(path.join(UPLOAD_DIR, path.basename(file)));
  const ext = path.extname(file).slice(1).toLowerCase();
  const mime = ext === "jpg" || ext === "jpeg" ? "image/jpeg" : ext === "webp" ? "image/webp" : "image/png";
  return `data:${mime};base64,${buf.toString("base64")}`;
}

type Payload = {
  choices?: { message?: { content?: string }; finish_reason?: string }[];
  usage?: { cost?: number };
  error?: { message?: string };
};

/** Message lisible à partir d'une erreur OpenRouter (le corps JSON peut être long). */
function explain(status: number, body: string, model: string): string {
  let message = body.slice(0, 300);
  try {
    const parsed = JSON.parse(body) as { error?: { message?: string } };
    message = parsed.error?.message ?? message;
  } catch {
    // corps non JSON : on garde le début du texte
  }
  if (status === 404 && /No endpoints found/i.test(message))
    return `Aucun fournisseur de ${model} n'accepte ces réglages sur OpenRouter. Choisis un autre modèle dans web/.env.local. (${message})`;
  if (status === 401) return "Clé OpenRouter refusée : vérifie OPENROUTER_API_KEY dans web/.env.local.";
  if (status === 402) return "Crédit OpenRouter insuffisant pour cet appel.";
  return `OpenRouter ${status} : ${message}`;
}

/**
 * Appel avec sortie structurée (JSON Schema strict). Renvoie l'objet et le coût en dollars.
 * Pas de `temperature` : plusieurs modèles récents la refusent, et la valeur par défaut (1)
 * convient au panel, qui a besoin de réponses variées.
 */
export async function completeJson<T>(opts: {
  model: string;
  system: string;
  text: string;
  imageUrl?: string;
  /** Plusieurs images (captures d'écran d'une même app). */
  imageUrls?: string[];
  schemaName: string;
  schema: JsonSchema;
  maxTokens?: number;
  /** Effort de réflexion des modèles qui raisonnent avant de répondre ; les tokens de réflexion comptent dans maxTokens. */
  reasoning?: "minimal" | "low" | "medium" | "high";
  timeoutMs?: number;
}): Promise<{ data: T; cost: number }> {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new OpenRouterError("Clé OpenRouter absente : ajoute OPENROUTER_API_KEY dans web/.env.local.");

  const content: unknown[] = [{ type: "text", text: opts.text }];
  for (const url of [opts.imageUrl, ...(opts.imageUrls ?? [])]) if (url) content.push({ type: "image_url", image_url: { url } });

  const call = (strictRouting: boolean) =>
    fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        "X-Title": "Angle mort",
      },
      body: JSON.stringify({
        model: opts.model,
        messages: [
          { role: "system", content: opts.system },
          { role: "user", content },
        ],
        max_tokens: opts.maxTokens ?? 2000,
        ...(opts.reasoning ? { reasoning: { effort: opts.reasoning, exclude: true } } : {}),
        response_format: {
          type: "json_schema",
          json_schema: { name: opts.schemaName, strict: true, schema: opts.schema },
        },
        // D'abord, seulement les fournisseurs qui respectent le schéma JSON ;
        // s'il n'y en a aucun, on réessaie sans ce filtre et on valide la réponse nous-mêmes.
        provider: { require_parameters: strictRouting },
        usage: { include: true },
      }),
      signal: AbortSignal.timeout(opts.timeoutMs ?? 90_000),
    });

  let res = await call(true);
  if (res.status === 404) {
    const body = await res.text().catch(() => "");
    if (!/No endpoints found/i.test(body)) throw new OpenRouterError(explain(404, body, opts.model));
    res = await call(false);
  }
  if (!res.ok) throw new OpenRouterError(explain(res.status, await res.text().catch(() => ""), opts.model));

  const payload = (await res.json()) as Payload;
  if (payload.error) throw new OpenRouterError(payload.error.message ?? "Erreur OpenRouter");
  const choice = payload.choices?.[0];
  const raw = choice?.message?.content ?? "";
  const cost = Number(payload.usage?.cost ?? 0);
  if (choice?.finish_reason === "length")
    throw new OpenRouterError("Réponse coupée : le modèle a atteint la limite de longueur. Relance, ou augmente maxTokens.");
  const data = parseJson<T>(raw);
  if (data === undefined) throw new OpenRouterError(`Réponse illisible du modèle : ${raw.slice(0, 200)}`);
  return { data, cost };
}

/**
 * Appel en texte libre (DEC-61) : pour produire du HTML, un schéma JSON obligerait le modèle à
 * échapper chaque guillemet du code, ce qui coûte des jetons et casse plus souvent.
 */
export async function completeText(opts: {
  model: string;
  system: string;
  text: string;
  imageUrls?: string[];
  maxTokens?: number;
  reasoning?: "minimal" | "low" | "medium" | "high";
  timeoutMs?: number;
}): Promise<{ text: string; cost: number }> {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new OpenRouterError("Clé OpenRouter absente : ajoute OPENROUTER_API_KEY dans web/.env.local.");
  const content: unknown[] = [{ type: "text", text: opts.text }];
  for (const url of opts.imageUrls ?? []) content.push({ type: "image_url", image_url: { url } });
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "X-Title": "Angle mort" },
    body: JSON.stringify({
      model: opts.model,
      messages: [
        { role: "system", content: opts.system },
        { role: "user", content },
      ],
      max_tokens: opts.maxTokens ?? 16_000,
      ...(opts.reasoning ? { reasoning: { effort: opts.reasoning, exclude: true } } : {}),
      usage: { include: true },
    }),
    signal: AbortSignal.timeout(opts.timeoutMs ?? 300_000),
  });
  if (!res.ok) throw new OpenRouterError(explain(res.status, await res.text().catch(() => ""), opts.model));
  const payload = (await res.json()) as Payload;
  if (payload.error) throw new OpenRouterError(payload.error.message ?? "Erreur OpenRouter");
  const choice = payload.choices?.[0];
  if (choice?.finish_reason === "length") throw new OpenRouterError("Réponse coupée : l'écran est trop long pour une seule génération.");
  return { text: choice?.message?.content ?? "", cost: Number(payload.usage?.cost ?? 0) };
}

/** Lit le JSON d'une réponse, même entouré de balises de code ou de texte. */
function parseJson<T>(raw: string): T | undefined {
  const cleaned = raw.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
  for (const candidate of [cleaned, cleaned.slice(cleaned.indexOf("{"), cleaned.lastIndexOf("}") + 1)]) {
    try {
      return JSON.parse(candidate) as T;
    } catch {
      // on essaie la forme suivante
    }
  }
  return undefined;
}

type ImagePayload = Payload & {
  choices?: { message?: { images?: { image_url?: { url?: string } }[]; content?: unknown } }[];
};

/** Retouche d'image : renvoie l'image produite (data URL) et le coût en dollars. */
export async function editImage(opts: { model: string; instruction: string; imageUrl: string }): Promise<{ dataUrl: string; note: string; cost: number }> {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new OpenRouterError("Clé OpenRouter absente : ajoute OPENROUTER_API_KEY dans web/.env.local.");
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "X-Title": "Angle mort" },
    body: JSON.stringify({
      model: opts.model,
      modalities: ["image", "text"],
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: opts.instruction },
            { type: "image_url", image_url: { url: opts.imageUrl } },
          ],
        },
      ],
      usage: { include: true },
    }),
    signal: AbortSignal.timeout(180_000),
  });
  if (!res.ok) throw new OpenRouterError(explain(res.status, await res.text().catch(() => ""), opts.model));
  const payload = (await res.json()) as ImagePayload;
  if (payload.error) throw new OpenRouterError(payload.error.message ?? "Erreur OpenRouter");
  const message = payload.choices?.[0]?.message;
  const dataUrl = message?.images?.find((i) => i.image_url?.url?.startsWith("data:image/"))?.image_url?.url;
  if (!dataUrl) throw new OpenRouterError(`Le modèle ${opts.model} n'a pas renvoyé d'image.`);
  const note = typeof message?.content === "string" ? message.content.slice(0, 400) : "";
  return { dataUrl, note, cost: Number(payload.usage?.cost ?? 0) };
}
