import "server-only";
import { randomBytes, randomInt } from "node:crypto";
import { db } from "./db";
import type {
  AgentRun,
  AuditIssue,
  PageElement,
  Answer,
  Confidence,
  CorrectZone,
  Diagnostic,
  Format,
  Hypothesis,
  PanelAnswer,
  PanelRun,
  Participant,
  PathStep,
  ProtoScreen,
  Prototype,
  StudioSourceType,
  RiskZone,
  Session,
  SessionMode,
  Test,
  TestState,
} from "./types";

/* Accès aux données. Le pilote node:sqlite est synchrone : dans un composant serveur,
   appeler `await io()` (next/cache) avant de lire, pour que la lecture ait lieu à la requête. */

type Row = Record<string, unknown>;

export const now = () => new Date().toISOString();

export function newId(): string {
  return randomBytes(6).toString("base64url").replace(/[-_]/g, "x").slice(0, 8).toLowerCase();
}

function json<T>(value: unknown, fallback: T): T {
  if (typeof value !== "string") return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

const str = (v: unknown) => (v == null ? null : String(v));
const num = (v: unknown) => (v == null ? null : Number(v));

/* ---------- Tests ---------- */

function toTest(r: Row): Test {
  return {
    id: String(r.id),
    title: String(r.title),
    format: (r.format as Format) ?? "mobile",
    image: str(r.image),
    imageSource: (r.image_source as Test["imageSource"]) ?? "import",
    sourceUrl: str(r.source_url),
    pageElements: json<PageElement[]>(r.page_elements, []),
    audit: json<AuditIssue[]>(r.audit, []),
    guessLabel: r.guess_label === "hasard" ? "hasard" : "devine",
    eyeTracking: Number(r.eye_tracking) === 1,
    imageW: num(r.image_w),
    imageH: num(r.image_h),
    mission: String(r.mission ?? ""),
    missionShort: String(r.mission_short ?? ""),
    correctZones: json<CorrectZone[]>(r.correct_zones, []),
    betRate: num(r.bet_rate),
    betRisks: json<RiskZone[]>(r.bet_risks, []),
    betAt: str(r.bet_at) ?? (r.bet_rate == null ? null : str(r.sealed_at)),
    sealedAt: str(r.sealed_at),
    revealedAt: str(r.revealed_at),
    parentId: str(r.parent_id),
    demo: Number(r.demo) === 1,
    prototypeId: str(r.prototype_id),
    startScreen: str(r.start_screen),
    goalScreens: json<string[]>(r.goal_screens, []),
    aiNotes: json<Test["aiNotes"]>(r.ai_notes, null),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

export function listTests(): Test[] {
  return (db.prepare("SELECT * FROM tests ORDER BY updated_at DESC").all() as Row[]).map(toTest);
}

export function getTest(id: string): Test | null {
  const r = db.prepare("SELECT * FROM tests WHERE id = ?").get(id) as Row | undefined;
  return r ? toTest(r) : null;
}

export function createTest(input: { title: string; format?: Format; mission?: string; parentId?: string | null; demo?: boolean }): Test {
  const id = newId();
  const t = now();
  db.prepare(
    `INSERT INTO tests (id, title, format, mission, parent_id, demo, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, input.title, input.format ?? "mobile", input.mission ?? "", input.parentId ?? null, input.demo ? 1 : 0, t, t);
  return getTest(id)!;
}

type TestPatch = Partial<{
  title: string;
  format: Format;
  image: string | null;
  imageSource: Test["imageSource"];
  sourceUrl: string | null;
  pageElements: PageElement[];
  audit: AuditIssue[];
  guessLabel: Test["guessLabel"];
  eyeTracking: boolean;
  imageW: number | null;
  imageH: number | null;
  mission: string;
  missionShort: string;
  correctZones: CorrectZone[];
  betRate: number | null;
  betRisks: RiskZone[];
  betAt: string | null;
  sealedAt: string | null;
  revealedAt: string | null;
  parentId: string | null;
  prototypeId: string | null;
  startScreen: string | null;
  goalScreens: string[];
  aiNotes: Test["aiNotes"];
}>;

const COLUMNS: Record<keyof TestPatch, string> = {
  title: "title",
  format: "format",
  image: "image",
  imageSource: "image_source",
  sourceUrl: "source_url",
  pageElements: "page_elements",
  audit: "audit",
  guessLabel: "guess_label",
  eyeTracking: "eye_tracking",
  imageW: "image_w",
  imageH: "image_h",
  mission: "mission",
  missionShort: "mission_short",
  correctZones: "correct_zones",
  betRate: "bet_rate",
  betRisks: "bet_risks",
  betAt: "bet_at",
  sealedAt: "sealed_at",
  revealedAt: "revealed_at",
  parentId: "parent_id",
  prototypeId: "prototype_id",
  startScreen: "start_screen",
  goalScreens: "goal_screens",
  aiNotes: "ai_notes",
};

export function updateTest(id: string, patch: TestPatch): void {
  const sets: string[] = [];
  const values: (string | number | null)[] = [];
  for (const [key, value] of Object.entries(patch) as [keyof TestPatch, unknown][]) {
    if (value === undefined) continue;
    sets.push(`${COLUMNS[key]} = ?`);
    values.push(
      Array.isArray(value) || (value !== null && typeof value === "object") ? JSON.stringify(value) : typeof value === "boolean" ? (value ? 1 : 0) : (value as string | number | null),
    );
  }
  if (!sets.length) return;
  sets.push("updated_at = ?");
  values.push(now(), id);
  db.prepare(`UPDATE tests SET ${sets.join(", ")} WHERE id = ?`).run(...values);
}

export function deleteTest(id: string): void {
  // Les versions suivantes perdent leur « version précédente » au lieu de pointer dans le vide.
  db.prepare("UPDATE tests SET parent_id = NULL WHERE parent_id = ?").run(id);
  db.prepare("DELETE FROM tests WHERE id = ?").run(id);
}

/** Versions suivantes d'un test (v2, v3…), de la plus ancienne à la plus récente. */
export function listChildren(id: string): Test[] {
  return (db.prepare("SELECT * FROM tests WHERE parent_id = ? ORDER BY created_at").all(id) as Row[]).map(toTest);
}

/** Vrai si `candidate` descend de `id` : interdit de choisir son propre descendant comme version précédente. */
export function isDescendant(candidate: string, id: string): boolean {
  let cur: string | null = candidate;
  for (let i = 0; cur && i < 50; i++) {
    if (cur === id) return true;
    cur = getTest(cur)?.parentId ?? null;
  }
  return false;
}

/* ---------- Séances (live ou lien à partager, DEC-22) ---------- */

function toSession(r: Row): Session {
  return {
    id: String(r.id),
    testId: String(r.test_id),
    code: String(r.code),
    label: String(r.label),
    mode: r.mode as SessionMode,
    status: r.status as Session["status"],
    openedAt: String(r.opened_at),
    closedAt: str(r.closed_at),
    target: num(r.target),
    closesAt: str(r.closes_at),
  };
}

// Lettres lisibles au vidéoprojecteur : ni I, ni O, ni Q (confondus avec 1, 0).
const CODE_LETTERS = "ABCDEFGHJKLMNPRSTUVWXYZ";

export function isCodeFree(code: string): boolean {
  return !db.prepare("SELECT 1 FROM sessions WHERE code = ?").get(code);
}

function freeCode(): string {
  for (let i = 0; i < 500; i++) {
    const code = Array.from({ length: 3 }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join("");
    if (isCodeFree(code)) return code;
  }
  throw new Error("Plus de code de séance disponible");
}

export function openSession(
  testId: string,
  mode: SessionMode,
  label: string,
  wanted?: string,
  options: { target?: number | null; closesAt?: string | null } = {},
): Session {
  const code = wanted && /^[A-Z]{3}$/.test(wanted) && isCodeFree(wanted) ? wanted : freeCode();
  const id = newId();
  db.prepare(
    "INSERT INTO sessions (id, test_id, code, label, mode, status, opened_at, target, closes_at) VALUES (?, ?, ?, ?, ?, 'open', ?, ?, ?)",
  ).run(id, testId, code, label, mode, now(), options.target ?? null, options.closesAt ?? null);
  return toSession(db.prepare("SELECT * FROM sessions WHERE id = ?").get(id) as Row);
}

export function listSessions(testId: string): Session[] {
  return (db.prepare("SELECT * FROM sessions WHERE test_id = ? ORDER BY opened_at").all(testId) as Row[]).map(toSession).map(enforceEnd);
}

export function getSessionByCode(code: string): Session | null {
  const r = db.prepare("SELECT * FROM sessions WHERE code = ?").get(code.toUpperCase()) as Row | undefined;
  return r ? enforceEnd(toSession(r)) : null;
}

/**
 * Clôture automatique (DEC-49) : une séance se ferme d'elle-même à son objectif de réponses ou à
 * sa date. Le designer n'a pas besoin de surveiller les arrivées, qui restent scellées (Q-08).
 */
export function enforceEnd(s: Session): Session {
  if (s.status !== "open") return s;
  const late = s.closesAt != null && Date.now() > new Date(s.closesAt).getTime();
  const full = s.target != null && sessionCounts(s.id).answered >= s.target;
  if (!late && !full) return s;
  closeSession(s.id);
  return { ...s, status: "closed", closedAt: now() };
}

export function closeSession(id: string): void {
  db.prepare("UPDATE sessions SET status = 'closed', closed_at = ? WHERE id = ? AND status = 'open'").run(now(), id);
}

export function closeAllSessions(testId: string): void {
  db.prepare("UPDATE sessions SET status = 'closed', closed_at = ? WHERE test_id = ? AND status = 'open'").run(now(), testId);
}

/* ---------- Participants (anonymes, sans compte, DEC-11) ---------- */

function toParticipant(r: Row): Participant {
  return {
    id: String(r.id),
    token: String(r.token),
    sessionId: String(r.session_id),
    testId: String(r.test_id),
    joinedAt: String(r.joined_at),
    answeredAt: str(r.answered_at),
    x: num(r.x),
    y: num(r.y),
    confidence: (r.confidence as Confidence) ?? null,
    success: r.success == null ? null : Number(r.success) === 1,
    timeMs: num(r.time_ms),
    gaze: r.gaze == null ? null : json<{ x: number; y: number; t: number }[] | null>(r.gaze, null),
    path: r.path == null ? null : json<PathStep[] | null>(r.path, null),
  };
}

export function joinSession(session: Session): Participant {
  const id = newId();
  const token = randomBytes(18).toString("base64url");
  db.prepare("INSERT INTO participants (id, token, session_id, test_id, joined_at) VALUES (?, ?, ?, ?, ?)").run(
    id,
    token,
    session.id,
    session.testId,
    now(),
  );
  return getParticipant(token)!;
}

export function getParticipant(token: string): Participant | null {
  const r = db.prepare("SELECT * FROM participants WHERE token = ?").get(token) as Row | undefined;
  return r ? toParticipant(r) : null;
}

/** Droit de retrait du participant (DEC-44) : sa ligne disparaît, le rapport se recalcule. */
export function withdrawParticipant(token: string): boolean {
  return Number(db.prepare("DELETE FROM participants WHERE token = ?").run(token).changes) > 0;
}

/** Un participant de parcours peut finir sans avoir touché l'écran (il abandonne) : x et y restent vides. */
export function recordAnswer(
  token: string,
  a: {
    x: number | null;
    y: number | null;
    confidence: Confidence;
    success: boolean;
    timeMs: number;
    gaze?: { x: number; y: number; t: number }[] | null;
    path?: PathStep[] | null;
  },
): boolean {
  const res = db
    .prepare(
      `UPDATE participants SET x = ?, y = ?, confidence = ?, success = ?, time_ms = ?, answered_at = ?, gaze = ?, path = ?
       WHERE token = ? AND answered_at IS NULL`,
    )
    .run(
      a.x,
      a.y,
      a.confidence,
      a.success ? 1 : 0,
      Math.round(a.timeMs),
      now(),
      a.gaze?.length ? JSON.stringify(a.gaze) : null,
      a.path ? JSON.stringify(a.path) : null,
      token,
    );
  return Number(res.changes) > 0;
}

export function listAnswers(testId: string): Answer[] {
  return (
    db
      .prepare("SELECT * FROM participants WHERE test_id = ? AND answered_at IS NOT NULL ORDER BY answered_at")
      .all(testId) as Row[]
  ).map(toParticipant) as Answer[];
}

export function sessionCounts(sessionId: string): { joined: number; answered: number } {
  const r = db
    .prepare("SELECT COUNT(*) AS joined, COUNT(answered_at) AS answered FROM participants WHERE session_id = ?")
    .get(sessionId) as Row;
  return { joined: Number(r.joined), answered: Number(r.answered) };
}

export function testCounts(testId: string): { joined: number; answered: number } {
  const r = db
    .prepare("SELECT COUNT(*) AS joined, COUNT(answered_at) AS answered FROM participants WHERE test_id = ?")
    .get(testId) as Row;
  return { joined: Number(r.joined), answered: Number(r.answered) };
}

/* ---------- Panel IA (DEC-06) ---------- */

function toRun(r: Row): PanelRun {
  return {
    id: String(r.id),
    testId: String(r.test_id),
    model: String(r.model),
    passes: Number(r.passes),
    status: r.status as PanelRun["status"],
    total: Number(r.total),
    done: Number(r.done),
    failed: Number(r.failed),
    cost: Number(r.cost),
    error: str(r.error),
    startedAt: String(r.started_at),
    finishedAt: str(r.finished_at),
  };
}

export function createRun(testId: string, model: string, passes: number, total: number): PanelRun {
  const id = newId();
  db.prepare(
    "INSERT INTO panel_runs (id, test_id, model, passes, status, total, started_at) VALUES (?, ?, ?, ?, 'running', ?, ?)",
  ).run(id, testId, model, passes, total, now());
  return toRun(db.prepare("SELECT * FROM panel_runs WHERE id = ?").get(id) as Row);
}

export function latestRun(testId: string): PanelRun | null {
  const r = db.prepare("SELECT * FROM panel_runs WHERE test_id = ? ORDER BY started_at DESC LIMIT 1").get(testId) as
    | Row
    | undefined;
  return r ? toRun(r) : null;
}

export function bumpRun(id: string, ok: boolean, cost: number): void {
  db.prepare(
    `UPDATE panel_runs SET done = done + ?, failed = failed + ?, cost = cost + ? WHERE id = ?`,
  ).run(ok ? 1 : 0, ok ? 0 : 1, cost, id);
}

export function finishRun(id: string, status: PanelRun["status"], error: string | null = null): void {
  db.prepare("UPDATE panel_runs SET status = ?, error = ?, finished_at = ? WHERE id = ?").run(status, error, now(), id);
}

export function addPanelAnswer(a: Omit<PanelAnswer, "id" | "path"> & { path?: PathStep[] | null }): void {
  db.prepare(
    `INSERT INTO panel_answers (id, run_id, test_id, persona, pass, x, y, confidence, success, element, thought, path)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(newId(), a.runId, a.testId, a.persona, a.pass, a.x, a.y, a.confidence, a.success ? 1 : 0, a.element, a.thought, a.path ? JSON.stringify(a.path) : null);
}

export function listPanelAnswers(runId: string): PanelAnswer[] {
  return (db.prepare("SELECT * FROM panel_answers WHERE run_id = ? ORDER BY persona, pass").all(runId) as Row[]).map(
    (r) => ({
      id: String(r.id),
      runId: String(r.run_id),
      testId: String(r.test_id),
      persona: String(r.persona),
      pass: Number(r.pass),
      x: Number(r.x),
      y: Number(r.y),
      confidence: r.confidence as Confidence,
      success: Number(r.success) === 1,
      element: String(r.element),
      thought: String(r.thought),
      path: r.path == null ? null : json<PathStep[] | null>(r.path, null),
    }),
  );
}

/* ---------- Diagnostic IA (DEC-09) ---------- */

function toDiagnostic(r: Row): Diagnostic {
  return {
    id: String(r.id),
    testId: String(r.test_id),
    model: String(r.model),
    status: r.status as Diagnostic["status"],
    hypotheses: json<Hypothesis[]>(r.hypotheses, []),
    error: str(r.error),
    cost: Number(r.cost),
    createdAt: String(r.created_at),
  };
}

export function createDiagnostic(testId: string, model: string): Diagnostic {
  const id = newId();
  db.prepare("INSERT INTO diagnostics (id, test_id, model, status, created_at) VALUES (?, ?, ?, 'running', ?)").run(
    id,
    testId,
    model,
    now(),
  );
  return toDiagnostic(db.prepare("SELECT * FROM diagnostics WHERE id = ?").get(id) as Row);
}

export function latestDiagnostic(testId: string): Diagnostic | null {
  const r = db.prepare("SELECT * FROM diagnostics WHERE test_id = ? ORDER BY created_at DESC LIMIT 1").get(testId) as
    | Row
    | undefined;
  return r ? toDiagnostic(r) : null;
}

export function finishDiagnostic(
  id: string,
  result: { status: Diagnostic["status"]; hypotheses?: Hypothesis[]; error?: string | null; cost?: number },
): void {
  db.prepare("UPDATE diagnostics SET status = ?, hypotheses = ?, error = ?, cost = ? WHERE id = ?").run(
    result.status,
    JSON.stringify(result.hypotheses ?? []),
    result.error ?? null,
    result.cost ?? 0,
    id,
  );
}

export function setHypothesisFeedback(diagnosticId: string, index: number, value: Hypothesis["feedback"]): void {
  const r = db.prepare("SELECT hypotheses FROM diagnostics WHERE id = ?").get(diagnosticId) as Row | undefined;
  if (!r) return;
  const list = json<Hypothesis[]>(r.hypotheses, []);
  if (!list[index]) return;
  list[index].feedback = value;
  db.prepare("UPDATE diagnostics SET hypotheses = ? WHERE id = ?").run(JSON.stringify(list), diagnosticId);
}

/* ---------- Compatibilité agents ---------- */

function toAgentRun(r: Row): AgentRun {
  return {
    id: String(r.id),
    testId: String(r.test_id),
    batch: String(r.batch),
    model: String(r.model),
    status: r.status as AgentRun["status"],
    x: num(r.x),
    y: num(r.y),
    confidence: (r.confidence as Confidence) ?? null,
    success: r.success == null ? null : Number(r.success) === 1,
    element: String(r.element ?? ""),
    reasoning: String(r.reasoning ?? ""),
    answer: String(r.answer ?? ""),
    error: str(r.error),
    cost: Number(r.cost ?? 0),
    createdAt: String(r.created_at),
  };
}

export function createAgentRun(testId: string, batch: string, model: string): string {
  const id = newId();
  db.prepare("INSERT INTO agent_runs (id, test_id, batch, model, status, created_at) VALUES (?, ?, ?, ?, 'running', ?)").run(id, testId, batch, model, now());
  return id;
}

export function finishAgentRun(
  id: string,
  r:
    | { status: "done"; x: number; y: number; confidence: Confidence; success: boolean; element: string; reasoning: string; answer: string; cost: number }
    | { status: "error"; error: string; cost?: number },
): void {
  if (r.status === "error") {
    db.prepare("UPDATE agent_runs SET status = 'error', error = ?, cost = ? WHERE id = ?").run(r.error, r.cost ?? 0, id);
    return;
  }
  db.prepare(
    "UPDATE agent_runs SET status = 'done', x = ?, y = ?, confidence = ?, success = ?, element = ?, reasoning = ?, answer = ?, cost = ? WHERE id = ?",
  ).run(r.x, r.y, r.confidence, r.success ? 1 : 0, r.element, r.reasoning, r.answer, r.cost, id);
}

/** Les passages du dernier lancement de la vérification agents. */
export function latestAgentRuns(testId: string): AgentRun[] {
  const last = db.prepare("SELECT batch FROM agent_runs WHERE test_id = ? ORDER BY created_at DESC LIMIT 1").get(testId) as Row | undefined;
  if (!last) return [];
  return (db.prepare("SELECT * FROM agent_runs WHERE batch = ? ORDER BY model").all(String(last.batch)) as Row[]).map(toAgentRun);
}

/* ---------- État d'un test, pour le tableau de bord ---------- */

export function testState(test: Test, sessions: Session[]): TestState {
  if (test.revealedAt) return "revele";
  if (!test.sealedAt) return "brouillon";
  if (sessions.some((s) => s.status === "open")) return "direct";
  if (sessions.length) return "attente";
  return "scelle";
}

/* ---------- Prototypes recréés par l'IA (DEC-61) ---------- */

function toPrototype(r: Row): Prototype {
  return {
    id: String(r.id),
    title: String(r.title),
    format: (r.format as Format) ?? "mobile",
    sourceType: r.source_type as StudioSourceType,
    sourceRef: String(r.source_ref ?? ""),
    focus: String(r.focus ?? ""),
    html: String(r.html ?? ""),
    screens: json<ProtoScreen[]>(r.screens, []),
    status: r.status as Prototype["status"],
    progress: String(r.progress ?? ""),
    error: str(r.error),
    warnings: json<string[]>(r.warnings, []),
    cost: Number(r.cost ?? 0),
    model: String(r.model ?? ""),
    originId: str(r.origin_id),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

export function createPrototype(input: { title: string; format: Format; sourceType: StudioSourceType; sourceRef: string; focus: string; model: string }): Prototype {
  const id = newId();
  const t = now();
  db.prepare(
    `INSERT INTO prototypes (id, title, format, source_type, source_ref, focus, status, progress, model, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 'running', 'Lecture de la source', ?, ?, ?)`,
  ).run(id, input.title, input.format, input.sourceType, input.sourceRef, input.focus, input.model, t, t);
  return getPrototype(id)!;
}

export function getPrototype(id: string): Prototype | null {
  const r = db.prepare("SELECT * FROM prototypes WHERE id = ?").get(id) as Row | undefined;
  return r ? toPrototype(r) : null;
}

/** Les analyses du studio (sans les copies faites pour un test scellé). */
export function listPrototypes(): Prototype[] {
  return (db.prepare("SELECT * FROM prototypes WHERE origin_id IS NULL ORDER BY created_at DESC").all() as Row[]).map(toPrototype);
}

type PrototypePatch = Partial<Pick<Prototype, "title" | "html" | "screens" | "status" | "progress" | "error" | "warnings" | "format">>;
const PROTO_COLUMNS: Record<keyof PrototypePatch, string> = {
  title: "title",
  html: "html",
  screens: "screens",
  status: "status",
  progress: "progress",
  error: "error",
  warnings: "warnings",
  format: "format",
};

export function updatePrototype(id: string, patch: PrototypePatch): void {
  const sets: string[] = [];
  const values: (string | number | null)[] = [];
  for (const [key, value] of Object.entries(patch) as [keyof PrototypePatch, unknown][]) {
    if (value === undefined) continue;
    sets.push(`${PROTO_COLUMNS[key]} = ?`);
    values.push(Array.isArray(value) ? JSON.stringify(value) : (value as string | null));
  }
  if (!sets.length) return;
  sets.push("updated_at = ?");
  values.push(now(), id);
  db.prepare(`UPDATE prototypes SET ${sets.join(", ")} WHERE id = ?`).run(...values);
}

export function addPrototypeCost(id: string, cost: number): void {
  db.prepare("UPDATE prototypes SET cost = cost + ? WHERE id = ?").run(cost, id);
}

export function testsUsingPrototype(id: string): Test[] {
  return (db.prepare("SELECT * FROM tests WHERE prototype_id = ? ORDER BY created_at").all(id) as Row[]).map(toTest);
}

/** Copie d'un prototype pour un test, quand l'original est figé par un autre test scellé. */
export function clonePrototype(p: Prototype, screens: ProtoScreen[], html: string): Prototype {
  const id = newId();
  const t = now();
  db.prepare(
    `INSERT INTO prototypes (id, title, format, source_type, source_ref, focus, html, screens, status, progress, warnings, cost, model, origin_id, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'done', '', ?, 0, ?, ?, ?, ?)`,
  ).run(id, p.title, p.format, p.sourceType, p.sourceRef, p.focus, html, JSON.stringify(screens), JSON.stringify(p.warnings), p.model, p.originId ?? p.id, t, t);
  return getPrototype(id)!;
}

export function deletePrototype(id: string): void {
  db.prepare("UPDATE tests SET prototype_id = NULL WHERE prototype_id = ?").run(id);
  db.prepare("DELETE FROM prototypes WHERE id = ?").run(id);
}

/** Vrai si un fichier d'upload sert encore à un test ou à un prototype. */
export function uploadInUse(file: string): boolean {
  if (db.prepare("SELECT 1 FROM tests WHERE image = ?").get(file)) return true;
  return Boolean(db.prepare("SELECT 1 FROM prototypes WHERE screens LIKE ? OR html LIKE ?").get(`%${file}%`, `%${file}%`));
}
