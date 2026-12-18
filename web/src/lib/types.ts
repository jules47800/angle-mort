/** Rectangle normalisé : toutes les valeurs entre 0 et 1, relatives à l'image testée. */
export type Rect = { x: number; y: number; w: number; h: number };

export type Point = { x: number; y: number };

/** Une bonne réponse dessinée par le designer (DEC-02 : on peut avoir plusieurs chemins justes). */
export type CorrectZone = Rect & { label: string };

/** Une zone à risque du pari : un nom et une raison en une ligne (DEC-02). */
export type RiskZone = Rect & { label: string; reason: string };

/** Les trois niveaux de confiance, demandés après le clic (DEC-05). */
/** Élément cliquable relevé par le robot de capture, coordonnées normalisées. */
export type PageElement = Rect & { name: string; role: string };

/** Problème relevé dans le code d'une page capturée, avec le critère WCAG concerné. */
export type AuditIssue = { code: string; wcag: string; label: string; count: number; examples: string[] };

export type Confidence = "sur" | "pense" | "devine";

export const CONFIDENCE_LABELS: Record<Confidence, string> = {
  sur: "J'en suis sûr",
  pense: "Je pense",
  devine: "J'ai deviné",
};

export type Format = "mobile" | "desktop";

export type Test = {
  id: string;
  title: string;
  format: Format;
  image: string | null;
  /** D'où vient la maquette : importée, retouchée par l'IA (à vérifier), de la démo, ou capturée sur une URL. */
  imageSource: "import" | "ia" | "demo" | "url";
  /** Page capturée par le robot (source URL ou GitHub, DEC-45). */
  sourceUrl: string | null;
  /** Éléments cliquables relevés sur la page capturée, avec leur nom accessible. */
  pageElements: PageElement[];
  /** Audit rapide du code de la page capturée. */
  audit: AuditIssue[];
  imageW: number | null;
  imageH: number | null;
  mission: string;
  missionShort: string;
  correctZones: CorrectZone[];
  betRate: number | null;
  betRisks: RiskZone[];
  sealedAt: string | null;
  revealedAt: string | null;
  parentId: string | null;
  demo: boolean;
  createdAt: string;
  updatedAt: string;
};

export type SessionMode = "live" | "link";

export type Session = {
  id: string;
  testId: string;
  code: string;
  label: string;
  mode: SessionMode;
  status: "open" | "closed";
  openedAt: string;
  closedAt: string | null;
};

export type Participant = {
  id: string;
  token: string;
  sessionId: string;
  testId: string;
  joinedAt: string;
  answeredAt: string | null;
  x: number | null;
  y: number | null;
  confidence: Confidence | null;
  success: boolean | null;
  timeMs: number | null;
};

/** Une réponse humaine complète (le participant a touché l'écran et donné sa confiance). */
export type Answer = Participant & { x: number; y: number; confidence: Confidence; success: boolean };

export type PanelRun = {
  id: string;
  testId: string;
  model: string;
  passes: number;
  status: "running" | "done" | "error";
  total: number;
  done: number;
  failed: number;
  cost: number;
  error: string | null;
  startedAt: string;
  finishedAt: string | null;
};

export type PanelAnswer = {
  id: string;
  runId: string;
  testId: string;
  persona: string;
  pass: number;
  x: number;
  y: number;
  confidence: Confidence;
  success: boolean;
  element: string;
  thought: string;
};

export type Hypothesis = {
  titre: string;
  angle_mort: boolean;
  confiance: "faible" | "moyenne" | "élevée";
  preuves: { valeur: string; texte: string }[];
  correctif: string;
  zone: Rect | null;
  feedback?: "utile" | "pas_convaincu" | null;
};

export type Diagnostic = {
  id: string;
  testId: string;
  model: string;
  status: "running" | "done" | "error";
  hypotheses: Hypothesis[];
  error: string | null;
  cost: number;
  createdAt: string;
};

/** Compatibilité agents : un vrai modèle d'agent tente la mission (DEC-19, Q-01). */
export type AgentRun = {
  id: string;
  testId: string;
  batch: string;
  model: string;
  status: "running" | "done" | "error";
  x: number | null;
  y: number | null;
  confidence: Confidence | null;
  success: boolean | null;
  element: string;
  reasoning: string;
  /** Ce que l'agent répondrait à son utilisateur à ce stade. */
  answer: string;
  error: string | null;
  cost: number;
  createdAt: string;
};

/** Relecture de mission par l'IA (D2). */
export type MissionReview = {
  verdict: "ok" | "a_revoir";
  problemes: { type: "souffle_la_reponse" | "decrit_une_action" | "ambigue" | "plusieurs_taches" | "trop_longue" | "autre"; explication: string; extrait: string }[];
  proposition: string;
};

export type TestState = "brouillon" | "scelle" | "direct" | "attente" | "revele";
