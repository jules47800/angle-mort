import { getTest, latestAgentRuns, latestDiagnostic, latestRun, listSessions, sessionCounts } from "@/lib/repo";

/**
 * État léger d'un test, sondé par l'interface (progression du panel, compteur de la salle,
 * diagnostic). Ne renvoie jamais de clics ni de résultats avant la révélation (DEC-04).
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const test = getTest(id);
  if (!test) return Response.json({ error: "Test introuvable" }, { status: 404 });
  const run = latestRun(id);
  const sessions = listSessions(id).map((s) => ({ code: s.code, mode: s.mode, status: s.status, openedAt: s.openedAt, label: s.label, ...sessionCounts(s.id) }));
  const diag = latestDiagnostic(id);
  return Response.json(
    {
      revealed: Boolean(test.revealedAt),
      panel: run && { status: run.status, done: run.done, failed: run.failed, total: run.total, error: run.error },
      sessions,
      diagnostic: diag && { status: diag.status, error: diag.error },
      agents: (() => {
        const runs = latestAgentRuns(id);
        return runs.length ? { total: runs.length, done: runs.filter((r) => r.status !== "running").length } : null;
      })(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
