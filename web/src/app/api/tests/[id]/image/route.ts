import { writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import { UPLOAD_DIR } from "@/lib/db";
import { getTest, newId, updateTest } from "@/lib/repo";

const EXT: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };
const MAX = 10 * 1024 * 1024;

/** Import de la maquette (image). Le SVG est refusé : il peut contenir du script, et les modèles de vision ne le lisent pas. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const test = getTest(id);
  if (!test) return Response.json({ error: "Test introuvable" }, { status: 404 });
  if (test.sealedAt) return Response.json({ error: "Le pari est scellé : la maquette ne bouge plus." }, { status: 409 });

  const form = await req.formData();
  const file = form.get("file");
  const w = Math.round(Number(form.get("w")));
  const h = Math.round(Number(form.get("h")));
  if (!(file instanceof File)) return Response.json({ error: "Aucun fichier reçu" }, { status: 400 });
  const ext = EXT[file.type];
  if (!ext) return Response.json({ error: "Formats acceptés : PNG, JPEG, WebP." }, { status: 415 });
  if (file.size > MAX) return Response.json({ error: "10 Mo maximum." }, { status: 413 });
  if (!(w > 0 && h > 0 && w <= 12000 && h <= 30000)) return Response.json({ error: "Dimensions de l'image illisibles." }, { status: 400 });

  const name = `${id}-${newId()}.${ext}`;
  await writeFile(path.join(UPLOAD_DIR, name), new Uint8Array(await file.arrayBuffer()));
  if (test.image) await unlink(path.join(UPLOAD_DIR, path.basename(test.image))).catch(() => {});
  // Nouvelle image : les zones dessinées sur l'ancienne n'ont plus de sens.
  updateTest(id, { image: name, imageSource: "import", imageW: w, imageH: h, correctZones: [], format: w > h ? "desktop" : "mobile" });
  return Response.json({ image: name, w, h });
}
