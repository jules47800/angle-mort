import "server-only";
import { graphOf, summarizeJourneys } from "./prototype";
import {
  getPrototype,
  getTest,
  latestDiagnostic,
  latestAgentRuns,
  latestRun,
  isDescendant,
  listAnswers,
  listChildren,
  listTests,
  listPanelAnswers,
  listSessions,
  testState,
} from "./repo";
import { personaName } from "./persona-store";
import { computeResults } from "./results";
import { compareRates, median, wilsonPct, type Interval, type RateDiff } from "./stats";
import type { Answer, PathStep, Test } from "./types";

export type VersionStats = {
  n: number;
  success: number;
  rate: number;
  /** Marge à 95 % du taux de réussite, en points (DEC-55). */
  ci: Interval;
  sureFail: number;
  /** Part des participants « sûrs mais ratés », en points. */
  sureFailRate: number;
  medianMs: number | null;
};

export function versionStats(answers: Pick<Answer, "success" | "confidence" | "timeMs">[]): VersionStats {
  const n = answers.length;
  const success = answers.filter((a) => a.success).length;
  const sureFail = answers.filter((a) => !a.success && a.confidence === "sur").length;
  return {
    n,
    success,
    rate: n ? Math.round((success / n) * 100) : 0,
    ci: wilsonPct(success, n),
    sureFail,
    sureFailRate: n ? Math.round((sureFail / n) * 100) : 0,
    medianMs: median(answers.map((a) => a.timeMs).filter((t): t is number => t != null)),
  };
}

const revealedWithAnswers = (t: Test | null) => (t?.revealedAt ? listAnswers(t.id) : []);

/**
 * Avant / après (DEC-54) : si ce test a une version précédente révélée, on compare les deux.
 * Et si des versions suivantes ont été révélées, on les signale depuis la v1.
 */
function loadVersions(test: Test, answers: Answer[]) {
  const parent = test.parentId ? getTest(test.parentId) : null;
  const before = revealedWithAnswers(parent);
  const after = versionStats(answers);
  const previous =
    parent && before.length && answers.length
      ? {
          test: {
            id: parent.id,
            title: parent.title,
            image: parent.image,
            imageW: parent.imageW,
            imageH: parent.imageH,
            format: parent.format,
            correctZones: parent.correctZones,
          },
          stats: versionStats(before),
          points: before.filter((a) => a.x != null && a.y != null).map((a) => ({ x: a.x, y: a.y })),
          diff: compareRates(versionStats(before), after),
        }
      : null;
  const later = listChildren(test.id)
    .map((child) => ({ child, childAnswers: revealedWithAnswers(child) }))
    .filter(({ childAnswers }) => childAnswers.length && answers.length)
    .map(({ child, childAnswers }): { id: string; title: string; diff: RateDiff } => ({
      id: child.id,
      title: child.title,
      diff: compareRates(after, versionStats(childAnswers)),
    }));
  return { parentTitle: parent?.title ?? null, previous, later, current: after };
}

/** Tout ce qu'il faut pour afficher la révélation ou le rapport d'un test. */
export function loadReport(id: string) {
  const test = getTest(id);
  if (!test) return null;
  const sessions = listSessions(id);
  const answers = listAnswers(id);
  const run = latestRun(id);
  const panelAnswers = run ? listPanelAnswers(run.id) : [];
  const aspect = test.imageW && test.imageH ? test.imageH / test.imageW : 2;
  const journey = loadJourney(test, answers, panelAnswers);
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
    versions: loadVersions(test, answers),
    journey,
  };
}

/**
 * Test de parcours (DEC-61) : écrans du prototype et synthèse des chemins, humains et panel IA.
 * Les parcours eux-mêmes restent anonymes : on n'envoie au client que les gestes, sans jeton.
 */
function loadJourney(test: Test, answers: Answer[], panel: { path: PathStep[] | null; success: boolean; confidence: string }[]) {
  const proto = test.prototypeId ? getPrototype(test.prototypeId) : null;
  if (!proto || !test.startScreen) return null;
  const graph = graphOf(proto.html);
  return {
    prototypeId: proto.originId ?? proto.id,
    start: test.startScreen,
    goals: test.goalScreens,
    screens: proto.screens.map((s) => ({ id: s.id, name: s.name, origin: s.origin, image: s.image, imageW: s.imageW, imageH: s.imageH })),
    humans: summarizeJourneys(answers, graph, test.startScreen, test.goalScreens),
    panel: panel.length ? summarizeJourneys(panel, graph, test.startScreen, test.goalScreens) : null,
  };
}

/** Tests qu'on peut choisir comme version précédente : ni lui-même, ni ses propres suites. Révélés d'abord. */
export function versionOptions(testId: string): { id: string; title: string; revealed: boolean }[] {
  return listTests()
    .filter((t) => t.id !== testId && !isDescendant(t.id, testId))
    .map((t) => ({ id: t.id, title: t.title, revealed: Boolean(t.revealedAt) }))
    .sort((a, b) => Number(b.revealed) - Number(a.revealed));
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
      path: a.path,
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
      path: p.path,
    })),
    run: r.run && { model: r.run.model, total: r.run.total, done: r.run.done, status: r.run.status },
    diagnostic: r.diagnostic,
    versions: r.versions,
    journey: r.journey,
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
