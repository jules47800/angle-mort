import { readFile } from "node:fs/promises";
import path from "node:path";
import { UPLOAD_DIR } from "@/lib/db";

const TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif", svg: "image/svg+xml" };

export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const name = path.basename(file);
  const type = TYPES[path.extname(name).slice(1).toLowerCase()];
  if (!type) return new Response("Format non pris en charge", { status: 404 });
  try {
    const body = await readFile(path.join(UPLOAD_DIR, name));
    // Les noms de fichiers sont uniques : l'image ne change jamais à une adresse donnée.
    // Les SVG viennent de sites ou de dépôts tiers (studio, DEC-61) : ouverts directement, ils ne doivent rien exécuter.
    return new Response(new Uint8Array(body), {
      headers: {
        "Content-Type": type,
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
        ...(type === "image/svg+xml" ? { "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox" } : {}),
      },
    });
  } catch {
    return new Response("Introuvable", { status: 404 });
  }
}
