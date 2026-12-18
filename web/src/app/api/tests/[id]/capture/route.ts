import { writeFile } from "node:fs/promises";
import path from "node:path";
import { capturePage } from "@/lib/capture";
import { UPLOAD_DIR } from "@/lib/db";
import { removeUpload } from "@/lib/media";
import { getTest, newId, updateTest } from "@/lib/repo";

/** Source URL (DEC-45) : le robot capture la page et en fait la maquette du test. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const test = getTest(id);
  if (!test) return Response.json({ error: "Test introuvable" }, { status: 404 });
  if (test.sealedAt) return Response.json({ error: "Le pari est scellé : la maquette ne bouge plus." }, { status: 409 });
  const body = (await req.json().catch(() => null)) as { url?: unknown; format?: unknown } | null;
  const url = typeof body?.url === "string" ? body.url : "";
  const format = body?.format === "desktop" ? "desktop" : "mobile";
  try {
    const cap = await capturePage(url, format);
    const name = `${id}-${newId()}.png`;
    await writeFile(path.join(UPLOAD_DIR, name), cap.png);
    if (test.image) await removeUpload(test.image);
    updateTest(id, {
      image: name,
      imageSource: "url",
      imageW: cap.width,
      imageH: cap.height,
      format,
      sourceUrl: cap.finalUrl,
      pageElements: cap.elements,
      audit: cap.audit,
      correctZones: [],
      ...(test.title === "Nouveau test" && cap.title ? { title: cap.title.slice(0, 80) } : {}),
    });
    return Response.json({ image: name, w: cap.width, h: cap.height, title: cap.title, elements: cap.elements, audit: cap.audit, url: cap.finalUrl });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 422 });
  }
}
