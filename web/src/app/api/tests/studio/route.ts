import { writeUpload } from "@/lib/media";
import { imageInfo } from "@/lib/image-size";
import { hasKey } from "@/lib/openrouter";
import { newId } from "@/lib/repo";
import { startStudio } from "@/lib/studio";
import type { SourceInput } from "@/lib/studio-sources";

/*
 * Lancer le studio IA (DEC-61). JSON pour un dépôt, une adresse ou du code ; formulaire multipart pour
 * des captures. La réponse arrive tout de suite : la génération tourne en coulisse, la page la suit.
 */

const MAX_IMAGE = 10 * 1024 * 1024;

export async function POST(req: Request) {
  if (!hasKey()) return Response.json({ error: "Clé OpenRouter absente : ajoute OPENROUTER_API_KEY dans web/.env.local, puis relance le serveur." }, { status: 400 });
  let source: SourceInput;
  let format: "mobile" | "desktop";
  let focus = "";
  let label = "";
  let share = true;
  let panel = true;
  if ((req.headers.get("content-type") ?? "").startsWith("multipart/form-data")) {
    const form = await req.formData();
    format = form.get("format") === "desktop" ? "desktop" : "mobile";
    focus = String(form.get("focus") ?? "");
    label = String(form.get("label") ?? "");
    share = form.get("share") !== "0";
    panel = form.get("panel") !== "0";
    const files = form.getAll("files").filter((f): f is File => f instanceof File).slice(0, 6);
    if (!files.length) return Response.json({ error: "Ajoute au moins une capture d'écran." }, { status: 400 });
    const stored: { file: string; name: string }[] = [];
    for (const [i, f] of files.entries()) {
      if (f.size > MAX_IMAGE) return Response.json({ error: `« ${f.name} » dépasse 10 Mo.` }, { status: 413 });
      const bytes = new Uint8Array(await f.arrayBuffer());
      const info = imageInfo(bytes);
      if (!info) return Response.json({ error: `« ${f.name} » : formats acceptés PNG, JPEG ou WebP.` }, { status: 415 });
      const file = `studio-${newId()}-${i + 1}.${info.ext}`;
      await writeUpload(file, bytes);
      stored.push({ file, name: f.name.replace(/\.[a-z]+$/i, "").slice(0, 60) || `Capture ${i + 1}` });
    }
    source = { type: "images", files: stored };
  } else {
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) return Response.json({ error: "Requête illisible" }, { status: 400 });
    format = body.format === "desktop" ? "desktop" : "mobile";
    focus = typeof body.focus === "string" ? body.focus : "";
    label = typeof body.label === "string" ? body.label : "";
    share = body.share !== false;
    panel = body.panel !== false;
    const value = typeof body.value === "string" ? body.value.trim() : "";
    if (!value) return Response.json({ error: "La source est vide." }, { status: 400 });
    if (body.type === "github") source = { type: "github", repo: value };
    else if (body.type === "url") source = { type: "url", url: value };
    else if (body.type === "code") {
      if (value.length < 40) return Response.json({ error: "Colle au moins un écran complet de code." }, { status: 400 });
      source = { type: "code", code: value.slice(0, 150_000) };
    } else return Response.json({ error: "Source inconnue" }, { status: 400 });
  }
  const proto = startStudio({ source, format, focus, label, share, panel });
  return Response.json({ id: proto.id });
}
