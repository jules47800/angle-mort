import { removeUpload } from "@/lib/media";
import { renderPrototype } from "@/lib/prototype-render";
import { getPrototype, testsUsingPrototype, updatePrototype, uploadInUse } from "@/lib/repo";
import { applyJourney } from "@/lib/studio";

/** Progression d'une analyse du studio, sondée par la page (DEC-61). */
export async function GET(_req: Request, { params }: { params: Promise<{ pid: string }> }) {
  const { pid } = await params;
  const p = getPrototype(pid);
  if (!p) return Response.json({ error: "Analyse introuvable" }, { status: 404 });
  return Response.json(
    {
      status: p.status,
      progress: p.progress,
      error: p.error,
      warnings: p.warnings,
      screens: p.screens.length,
      tests: testsUsingPrototype(p.id).map((t) => ({ id: t.id, title: t.title })),
      cost: p.cost,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

/**
 * Refaire le rendu des écrans (images et éléments cliquables), sans rappeler l'IA : utile si le rendu
 * a changé. Refusé si un test scellé utilise ce prototype (son pari porte sur ces images).
 */
export async function POST(req: Request, { params }: { params: Promise<{ pid: string }> }) {
  const { pid } = await params;
  const p = getPrototype(pid);
  if (!p || p.status !== "done") return Response.json({ error: "Analyse introuvable ou pas terminée" }, { status: 404 });
  const body = (await req.json().catch(() => null)) as { action?: string } | null;
  if (body?.action !== "render") return Response.json({ error: "Action inconnue" }, { status: 400 });
  if (testsUsingPrototype(pid).some((t) => t.sealedAt)) return Response.json({ error: "Un test scellé utilise ce prototype : ses écrans sont figés." }, { status: 409 });
  const rendered = await renderPrototype(p.html, p.format, `proto-${p.id}`);
  const old = p.screens.map((s) => s.image).filter((f): f is string => Boolean(f));
  const screens = p.screens.map((s) => {
    const r = rendered.find((x) => x.id === s.id);
    return r ? { ...s, image: r.image, imageW: r.imageW, imageH: r.imageH, targets: r.targets } : s;
  });
  updatePrototype(pid, { screens });
  const fresh = getPrototype(pid)!;
  for (const t of testsUsingPrototype(pid)) {
    // Nouvelle image de départ : on force la copie en vidant l'ancienne référence.
    await applyJourney(t.id, { ...fresh, screens: fresh.screens.map((s) => ({ ...s })) }, t.startScreen ?? screens[0].id, t.goalScreens, true);
  }
  for (const f of old) if (!uploadInUse(f)) await removeUpload(f);
  return Response.json({ ok: true, screens: screens.map((s) => ({ id: s.id, w: s.imageW, h: s.imageH, targets: s.targets.length })) });
}
