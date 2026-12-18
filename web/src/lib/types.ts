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
  sur: "Sans aucun doute",
  pense: "Je pense",
  devine: "J'ai deviné",
};

/** Q-04 : le troisième bouton peut s'appeler « J'ai deviné » ou « Au hasard » (moins un aveu). La valeur mesurée reste la même. */
export type GuessLabel = "devine" | "hasard";
export const GUESS_LABELS: Record<GuessLabel, string> = { devine: "J'ai deviné", hasard: "Au hasard" };

export function confidenceLabel(c: Confidence, guess: GuessLabel = "devine"): string {
  return c === "devine" ? GUESS_LABELS[guess] : CONFIDENCE_LABELS[c];
}

export type Format = "mobile" | "desktop";

export type Test = {
  id: string;
  title: string;
  format: Format;
  image: string | null;
  /** D'où vient la maquette : importée, retouchée par l'IA (à vérifier), de la démo, ou capturée sur une URL. */
  imageSource: "import" | "ia" | "demo" | "url" | "prototype";
  /** Page capturée par le robot (source URL ou GitHub, DEC-45). */
  sourceUrl: string | null;
  /** Éléments cliquables relevés sur la page capturée, avec leur nom accessible. */
  pageElements: PageElement[];
  /** Audit rapide du code de la page capturée. */
  audit: AuditIssue[];
  /** Libellé du troisième bouton de confiance (Q-04). */
  guessLabel: GuessLabel;
  /** Suivi du regard proposé aux participants, avec leur accord (IDEE-02, DEC-52). */
  eyeTracking: boolean;
  imageW: number | null;
  imageH: number | null;
  mission: string;
  missionShort: string;
  correctZones: CorrectZone[];
  betRate: number | null;
  betRisks: RiskZone[];
  /** Quand le pari a été posé. Il peut l'être après le partage du lien, mais toujours avant la révélation (DEC-64). */
  betAt: string | null;
  /** Le test est figé (mission, maquette ou prototype) : un lien peut être partagé. */
  sealedAt: string | null;
  revealedAt: string | null;
  parentId: string | null;
  demo: boolean;
  /** Prototype interactif recréé par l'IA (DEC-61) : le test devient un test de parcours. */
  prototypeId: string | null;
  /** Écran d'où part le participant, et écrans qui valent réussite quand il les atteint. */
  startScreen: string | null;
  goalScreens: string[];
  /** Pourquoi l'IA a proposé ce test, et où elle pense que les gens vont se tromper. */
  aiNotes: { pourquoi: string; risque: string } | null;
  createdAt: string;
  updatedAt: string;
};

/** Une étape d'un parcours : un geste sur un écran, et l'écran où il mène (ou rien). */
export type PathStep = {
  /** Écran sur lequel le geste a eu lieu. */
  s: string;
  /** Point touché, normalisé sur le rendu de l'écran (0 à 1). */
  x: number;
  y: number;
  /** Libellé de l'élément touché, s'il y en a un. */
  el: string;
  /** Écran atteint par ce geste, ou null si le geste ne mène nulle part. */
  to: string | null;
  /** Millisecondes depuis l'affichage du premier écran. */
  t: number;
  /** Pensée du persona (panel IA seulement). */
  th?: string;
};

/** Élément cliquable d'un écran de prototype, relevé au rendu. Coordonnées normalisées sur l'image de l'écran. */
export type ProtoTarget = Rect & { label: string; goto: string | null };

export type ProtoScreen = {
  id: string;
  name: string;
  /** Recréé d'après la source, ou imaginé par l'IA pour compléter un parcours (à vérifier). */
  origin: "source" | "imagine";
  /** D'où vient l'écran : route, adresse, fichier, capture. */
  source: string;
  image: string | null;
  imageW: number | null;
  imageH: number | null;
  targets: ProtoTarget[];
};

export type StudioSourceType = "github" | "url" | "code" | "images" | "files";

export type Prototype = {
  id: string;
  title: string;
  format: Format;
  sourceType: StudioSourceType;
  sourceRef: string;
  focus: string;
  html: string;
  screens: ProtoScreen[];
  status: "running" | "done" | "error";
  progress: string;
  error: string | null;
  warnings: string[];
  cost: number;
  model: string;
  originId: string | null;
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
  /** Objectif de réponses : la séance se ferme d'elle-même quand il est atteint (DEC-49). */
  target: number | null;
  /** Date de clôture automatique d'un lien à partager (DEC-49). */
  closesAt: string | null;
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
  /** Trace du regard sur la maquette avant le geste, si le participant l'a acceptée (DEC-52). */
  gaze: { x: number; y: number; t: number }[] | null;
  /** Parcours complet sur un prototype (DEC-61). */
  path: PathStep[] | null;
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
  path: PathStep[] | null;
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
