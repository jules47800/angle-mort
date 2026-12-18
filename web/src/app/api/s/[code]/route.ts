import { cleanPath, reachedGoal, visited } from "@/lib/prototype";
import { getParticipant, getPrototype, getSessionByCode, getTest, joinSession, listAnswers, recordAnswer, withdrawParticipant } from "@/lib/repo";
import { isSuccess, matrixOf } from "@/lib/results";
import type { Confidence } from "@/lib/types";

/*
 * API du participant, anonyme (DEC-11) : rejoindre, répondre, et voir son résultat
 * seulement après la révélation et seulement s'il le demande (DEC-21).
 */

const CONF: Confidence[] = ["sur", "pense", "devine"];
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });

export async function GET(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const session = getSessionByCode(code);
  if (!session) return json({ error: "Séance introuvable" }, 404);
  const test = getTest(session.testId);
  if (!test) return json({ error: "Séance introuvable" }, 404);
  const token = new URL(req.url).searchParams.get("token");
  const me = token ? getParticipant(token) : null;
  const mine = me && me.sessionId === session.id ? me : null;

  let result = null;
  if (test.revealedAt && mine?.answeredAt && new URL(req.url).searchParams.get("result") === "1") {
    const all = listAnswers(test.id);
    const m = matrixOf(all);
    result = {
      success: mine.success,
      confidence: mine.confidence,
      x: mine.x,
      y: mine.y,
      correctZones: test.correctZones,
      n: all.length,
      successCount: all.filter((a) => a.success).length,
      sureFail: m.sureFail,
      journey: (() => {
        const proto = test.prototypeId ? getPrototype(test.prototypeId) : null;
        if (!proto || !test.startScreen) return null;
        const name = (id: string) => proto.screens.find((s) => s.id === id)?.name ?? id;
        return { seen: visited(mine.path ?? [], test.startScreen).map(name), goals: test.goalScreens.map(name) };
      })(),
    };
  }
  return json({
    open: session.status === "open",
    revealed: Boolean(test.revealedAt),
    joined: Boolean(mine),
    answered: Boolean(mine?.answeredAt),
    result,
  });
}

export async function POST(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const session = getSessionByCode(code);
  if (!session) return json({ error: "Séance introuvable" }, 404);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return json({ error: "Requête illisible" }, 400);

  if (body.action === "join") {
    if (session.status !== "open") return json({ error: "Cette séance est close." }, 409);
    const p = joinSession(session);
    return json({ token: p.token });
  }

  if (body.action === "answer") {
    if (session.status !== "open") return json({ error: "Cette séance est close : ta réponse n'a pas pu compter." }, 409);
    const me = typeof body.token === "string" ? getParticipant(body.token) : null;
    if (!me || me.sessionId !== session.id) return json({ error: "Participant inconnu" }, 403);
    const test = getTest(session.testId)!;
    const confidenceIn = body.confidence as Confidence;
    // Test de parcours (DEC-61) : la réussite se calcule ici, à partir du chemin, jamais côté navigateur.
    if (test.prototypeId) {
      const proto = getPrototype(test.prototypeId);
      if (!proto || !test.startScreen || !CONF.includes(confidenceIn)) return json({ error: "Réponse invalide" }, 400);
      const path = cleanPath(body.path, new Set(proto.screens.map((s) => s.id)));
      const first = path.find((s) => s.s === test.startScreen) ?? null;
      const ok = recordAnswer(me.token, {
        x: first?.x ?? null,
        y: first?.y ?? null,
        confidence: confidenceIn,
        success: reachedGoal(path, test.startScreen, test.goalScreens),
        timeMs: Math.min(3_600_000, Math.max(0, Number(body.timeMs) || 0)),
        path,
      });
      getSessionByCode(code);
      return json({ ok: true, duplicate: !ok });
    }
    const x = Number(body.x);
    const y = Number(body.y);
    const confidence = body.confidence as Confidence;
    if (!(x >= 0 && x <= 1 && y >= 0 && y <= 1) || !CONF.includes(confidence)) return json({ error: "Réponse invalide" }, 400);
    // Trace du regard (DEC-52) : seulement si le test la propose ; points validés, 300 au plus.
    const gaze =
      test.eyeTracking && Array.isArray(body.gaze)
        ? (body.gaze as unknown[])
            .slice(0, 300)
            .map((g) => g as { x?: unknown; y?: unknown; t?: unknown })
            .filter((g) => [g.x, g.y, g.t].every((v) => typeof v === "number" && Number.isFinite(v)) && (g.x as number) >= 0 && (g.x as number) <= 1 && (g.y as number) >= 0 && (g.y as number) <= 1)
            .map((g) => ({ x: Math.round((g.x as number) * 1000) / 1000, y: Math.round((g.y as number) * 1000) / 1000, t: Math.round(g.t as number) }))
        : null;
    const ok = recordAnswer(me.token, {
      x,
      y,
      confidence,
      success: isSuccess({ x, y }, test.correctZones),
      timeMs: Math.min(600_000, Math.max(0, Number(body.timeMs) || 0)),
      gaze,
    });
    // L'objectif de réponses atteint ferme la séance (DEC-49).
    getSessionByCode(code);
    // Un seul geste compte (DEC-14) : une deuxième réponse est ignorée.
    return json({ ok: true, duplicate: !ok });
  }

  return json({ error: "Action inconnue" }, 400);
}

/** Retirer sa réponse, à tout moment, avec le jeton gardé sur son téléphone (DEC-44). */
export async function DELETE(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const session = getSessionByCode(code);
  const body = (await req.json().catch(() => null)) as { token?: unknown } | null;
  const me = typeof body?.token === "string" ? getParticipant(body.token) : null;
  if (!session || !me || me.sessionId !== session.id) return json({ error: "Réponse introuvable" }, 404);
  withdrawParticipant(me.token);
  return json({ ok: true });
}
