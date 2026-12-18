import "server-only";
import {
  getTest,
  latestDiagnostic,
  latestAgentRuns,
  latestRun,
  listAnswers,
  listPanelAnswers,
  listSessions,
  testState,
} from "./repo";
import { personaName } from "./persona-store";
import { computeResults } from "./results";

/** Tout ce qu'il faut pour afficher la révélation ou le rapport d'un test. */
export function loadReport(id: string) {
  const test = getTest(id);
  if (!test) return null;
  const sessions = listSessions(id);
  const answers = listAnswers(id);
  const run = latestRun(id);
  const panelAnswers = run ? listPanelAnswers(run.id) : [];
  const aspect = test.imageW && test.imageH ? test.imageH / test.imageW : 2;
  const results = computeResults({
    humans: answers,
    panel: panelAnswers.length ? panelAnswers : null,
    aspect,
    correctZones: test.correctZones,
    risks: test.betRisks,
    bet: test.betRate,
  });
  return {
    test,
    state: testState(test, sessions),
    sessions,
    answers,
    run,
    panelAnswers,
    results,
    aspect,
    diagnostic: latestDiagnostic(id),
    agents: latestAgentRuns(id),
  };
}

export type Report = NonNullable<ReturnType<typeof loadReport>>;

/** Version sérialisable pour les composants client (on n'envoie jamais les jetons des participants). */
export function clientReport(r: Report) {
  return {
    test: r.test,
    state: r.state,
    aspect: r.aspect,
    results: r.results,
    sessions: r.sessions.map((s) => ({ id: s.id, label: s.label, mode: s.mode, code: s.code })),
    humans: r.answers.map((a) => ({
      x: a.x,
      y: a.y,
      confidence: a.confidence,
      success: a.success,
      sessionId: a.sessionId,
      timeMs: a.timeMs,
      gaze: a.gaze,
    })),
    panel: r.panelAnswers.map((p) => ({
      x: p.x,
      y: p.y,
      confidence: p.confidence,
      success: p.success,
      persona: p.persona,
      personaName: personaName(p.persona),
      element: p.element,
      thought: p.thought,
    })),
    run: r.run && { model: r.run.model, total: r.run.total, done: r.run.done, status: r.run.status },
    diagnostic: r.diagnostic,
    agents: r.agents.map((a) => ({
      model: a.model,
      status: a.status,
      x: a.x,
      y: a.y,
      confidence: a.confidence,
      success: a.success,
      element: a.element,
      reasoning: a.reasoning,
      answer: a.answer,
      error: a.error,
    })),
  };
}

export type ClientReport = ReturnType<typeof clientReport>;
