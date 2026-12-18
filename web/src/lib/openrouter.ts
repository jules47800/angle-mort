import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { UPLOAD_DIR } from "./db";

/* Un seul point d'accès aux modèles (DEC-08). La clé reste côté serveur, dans .env.local. */

export const PANEL_MODEL = process.env.OPENROUTER_MODEL_PANEL || "google/gemini-3.8-flash";
export const DIAGNOSTIC_MODEL = process.env.OPENROUTER_MODEL_DIAGNOSTIC || "anthropic/claude-sonnet-5.5";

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

/** Appel avec sortie structurée (JSON Schema strict). Renvoie l'objet et le coût en dollars. */
export async function completeJson<T>(opts: {
  model: string;
  system: string;
  text: string;
  imageUrl?: string;
  schemaName: string;
  schema: JsonSchema;
  temperature?: number;
  maxTokens?: number;
}): Promise<{ data: T; cost: number }> {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new OpenRouterError("Clé OpenRouter absente : ajoute OPENROUTER_API_KEY dans web/.env.local.");

  const content: unknown[] = [{ type: "text", text: opts.text }];
  if (opts.imageUrl) content.push({ type: "image_url", image_url: { url: opts.imageUrl } });

  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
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
      temperature: opts.temperature ?? 0.7,
      max_tokens: opts.maxTokens ?? 1200,
      response_format: {
        type: "json_schema",
        json_schema: { name: opts.schemaName, strict: true, schema: opts.schema },
      },
      provider: { require_parameters: true },
      usage: { include: true },
    }),
    signal: AbortSignal.timeout(90_000),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new OpenRouterError(`OpenRouter ${res.status} : ${body.slice(0, 300)}`);
  }
  const payload = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
    usage?: { cost?: number };
    error?: { message?: string };
  };
  if (payload.error) throw new OpenRouterError(payload.error.message ?? "Erreur OpenRouter");
  const raw = payload.choices?.[0]?.message?.content ?? "";
  // Certains modèles entourent malgré tout le JSON de balises de code.
  const cleaned = raw.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
  try {
    return { data: JSON.parse(cleaned) as T, cost: Number(payload.usage?.cost ?? 0) };
  } catch {
    throw new OpenRouterError(`Réponse illisible du modèle : ${cleaned.slice(0, 200)}`);
  }
}
