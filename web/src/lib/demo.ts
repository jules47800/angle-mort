import "server-only";
import { copyFile } from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { db, UPLOAD_DIR } from "./db";
import {
  addPanelAnswer,
  closeAllSessions,
  createDiagnostic,
  createRun,
  createTest,
  getTest,
  finishDiagnostic,
  finishRun,
  listTests,
  newId,
  now,
  openSession,
  updateTest,
} from "./repo";
import { isSuccess } from "./results";
import type { Confidence, CorrectZone, Hypothesis, RiskZone } from "./types";

/*
 * Démo de soutenance (DEC-23) : nos propres tarifs, piégés exprès (erreur B6 de Baymard).
 * 1. « Tarifs v1 » prêt à parier en direct devant le jury.
 * 2. Un exemple déjà révélé, marqué « données fictives » partout, pour montrer les écrans sans séance.
 */

const W = 900;
const H = 1800;
// Coordonnées relevées sur la maquette de 300 × 600 px (même repère que la haute fidélité).
const px = (x: number, y: number, w: number, h: number) => ({ x: x / 300, y: y / 600, w: w / 300, h: h / 600 });

const MISSION = "Tu veux lancer un test avec 50 participants ce mois-ci. Combien vas-tu payer, tout compris ?";
const CORRECT: CorrectZone[] = [{ ...px(8, 382, 262, 30), label: "la note « crédits IA »" }];
const RISKS: RiskZone[] = [
  { ...px(22, 156, 160, 62), label: "Le prix « 19 € »", reason: "Les gens vont croire que c'est le total." },
  { ...px(24, 310, 252, 56), label: "« Choisir Pro »", reason: "On cherche le prix exact plus loin dans le parcours." },
];

async function copyMockup(version: "v1" | "v2", testId: string): Promise<string> {
  const name = `${testId}-${newId()}.png`;
  await copyFile(path.join(process.cwd(), "public", "demo", `tarifs-${version}.png`), path.join(UPLOAD_DIR, name));
  return name;
}

/** Générateur pseudo-aléatoire à graine fixe : la démo est identique à chaque fois. */
function rng(seed: number) {
  let a = seed;
  const next = () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const gauss = () => Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next());
  return { next, gauss };
}

type Spot = { cx: number; cy: number; sx: number; sy: number; clampY?: [number, number] };
const PRICE: Spot = { cx: 80 / 300, cy: 187 / 600, sx: 0.045, sy: 0.018 };
const NOTE: Spot = { cx: 139 / 300, cy: 397 / 600, sx: 0.09, sy: 0.006, clampY: [386 / 600, 408 / 600] };
const PRO: Spot = { cx: 150 / 300, cy: 338 / 600, sx: 0.13, sy: 0.012 };

function pick(r: ReturnType<typeof rng>, s: Spot) {
  let y = s.cy + r.gauss() * s.sy;
  if (s.clampY) y = Math.min(s.clampY[1], Math.max(s.clampY[0], y));
  return { x: Math.min(0.97, Math.max(0.03, s.cx + r.gauss() * s.sx)), y };
}

const LIVE_TITLE = "Tarifs v1 — page produit";
const EXAMPLE_TITLE = "Exemple — tarifs v1";
const EXAMPLE_V2_TITLE = "Exemple — tarifs v2";

/** Prépare la démo sans rien dupliquer : ne crée que ce qui manque (démo rejouable). */
/** La démo est-elle incomplète (test vierge, exemple v1 ou exemple v2 manquant) ? */
export function demoMissing(tests: { title: string; demo: boolean; sealedAt: string | null }[]): boolean {
  return (
    !tests.some((t) => t.title === LIVE_TITLE && !t.sealedAt) ||
    !tests.some((t) => t.demo && t.title === EXAMPLE_TITLE) ||
    !tests.some((t) => t.demo && t.title === EXAMPLE_V2_TITLE)
  );
}

export async function seedDemo(): Promise<void> {
  const existing = listTests();
  // 1. Le test de la soutenance, vierge et prêt pour le pari en direct.
  if (!existing.some((t) => t.title === LIVE_TITLE && !t.sealedAt)) await seedLive();
  // 2. L'exemple révélé, données fictives.
  const example = existing.find((t) => t.demo && t.title === EXAMPLE_TITLE)?.id ?? (await seedExample());
  // 3. Sa v2 corrigée, révélée elle aussi (fictive) : montre la boucle complète et l'onglet Avant / après (DEC-54).
  if (!existing.some((t) => t.demo && t.title === EXAMPLE_V2_TITLE)) await seedExampleV2(example);
}

async function seedLive(): Promise<void> {
  const live = createTest({ title: LIVE_TITLE, mission: MISSION });
  updateTest(live.id, {
    image: await copyMockup("v1", live.id),
    imageSource: "demo",
    imageW: W,
    imageH: H,
    missionShort: "Coût total, 50 participants",
    correctZones: CORRECT,
  });
}

async function seedExample(): Promise<string> {
  const ex = createTest({ title: EXAMPLE_TITLE, mission: MISSION, demo: true });
  updateTest(ex.id, {
    image: await copyMockup("v1", ex.id),
    imageSource: "demo",
    imageW: W,
    imageH: H,
    missionShort: "Coût total, 50 participants",
    correctZones: CORRECT,
    betRate: 75,
    betRisks: RISKS,
    sealedAt: now(),
  });

  const r = rng(2026);
  const session = openSession(ex.id, "live", "Étudiants (fictif)");
  // 34 participants : 18 sur le prix, 11 sur la note, 5 sur « Choisir Pro » ; 14 « sûrs mais ratés ».
  const plan: { spot: Spot; conf: Confidence[] }[] = [
    { spot: PRICE, conf: [...Array(12).fill("sur"), ...Array(4).fill("pense"), ...Array(2).fill("devine")] },
    { spot: NOTE, conf: [...Array(7).fill("sur"), ...Array(3).fill("pense"), "devine"] },
    { spot: PRO, conf: ["sur", "sur", "pense", "pense", "devine"] },
  ];
  const insert = db.prepare(
    `INSERT INTO participants (id, token, session_id, test_id, joined_at, answered_at, x, y, confidence, success, time_ms)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const { spot, conf } of plan) {
    for (const c of conf) {
      const p = pick(r, spot);
      const t = now();
      insert.run(newId(), randomBytes(18).toString("base64url"), session.id, ex.id, t, t, p.x, p.y, c, isSuccess(p, CORRECT) ? 1 : 0, Math.round(4000 + r.next() * 9000));
    }
  }
  closeAllSessions(ex.id);
  addDemoGaze(ex.id);

  // Panel IA fictif : 6 personas × 5 passages.
  const run = createRun(ex.id, "exemple (fictif)", 5, 30);
  type Line = [string, Spot, Confidence, string, string];
  const L = (...l: Line): Line => l;
  const panelPlan: Line[] = [
    ...rep(5, L("methodique", NOTE, "sur", "La note sur les crédits IA", "L'astérisque renvoie à une note : le vrai prix doit y être.")),
    ...rep(4, L("peu-a-laise", NOTE, "pense", "La petite note sous la carte", "Il y a une étoile, je cherche ce qu'elle veut dire.")),
    L("peu-a-laise", PRO, "devine", "Le bouton Choisir Pro", "Je clique sur le gros bouton, on verra bien."),
    ...rep(4, L("fle", NOTE, "pense", "Le texte « crédits IA en plus »", "« En plus » : donc 19 € n'est pas tout.")),
    L("fle", PRO, "devine", "Choisir Pro", "Le bouton va peut-être montrer le total."),
    ...rep(2, L("habitue-ailleurs", NOTE, "pense", "La note de bas de carte", "Ailleurs, les crédits sont toujours en petit.")),
    ...rep(2, L("habitue-ailleurs", PRICE, "pense", "Le prix 19 €", "Le prix affiché, c'est ce que je paie.")),
    L("habitue-ailleurs", PRICE, "sur", "Le prix 19 €", "C'est écrit en gros : 19 € par mois."),
    ...rep(2, L("presse", PRICE, "sur", "Le prix 19 €", "19 €, c'est réglé.")),
    ...rep(2, L("presse", PRICE, "pense", "Le gros prix", "Le chiffre en gros doit être le total.")),
    L("presse", PRICE, "devine", "Le prix", "Sûrement ça."),
    ...rep(3, L("basse-vision", PRICE, "pense", "Le grand « 19 € »", "Je ne lis bien que le grand chiffre.")),
    L("basse-vision", NOTE, "devine", "La ligne soulignée", "Il y a un lien souligné, peut-être un détail."),
    L("basse-vision", PRO, "pense", "Le bouton noir", "Le bouton noir est ce que je vois le mieux."),
  ];
  const passes = new Map<string, number>();
  for (const [persona, spot, confidence, element, thought] of panelPlan) {
    const p = pick(r, spot);
    const pass = (passes.get(persona) ?? 0) + 1;
    passes.set(persona, pass);
    addPanelAnswer({ runId: run.id, testId: ex.id, persona, pass, ...p, confidence, success: isSuccess(p, CORRECT), element, thought });
  }
  db.prepare("UPDATE panel_runs SET done = total WHERE id = ?").run(run.id);
  finishRun(run.id, "done");

  updateTest(ex.id, { revealedAt: now() });

  const diag = createDiagnostic(ex.id, "exemple (fictif)");
  const hypotheses: Hypothesis[] = [
    {
      titre: "Le prix « 19 € » est lu comme le coût total.",
      angle_mort: true,
      confiance: "moyenne",
      preuves: [
        { valeur: "18", texte: "ont touché le prix, dont 12 « Sans aucun doute »" },
        { valeur: "R1", texte: "tu l'avais pressenti dans ton pari" },
        { valeur: "2 / 6", texte: "personas ont fait pareil : Pressé, Habitué ailleurs" },
      ],
      correctif: "Afficher le coût total à côté du prix, crédits IA compris. Baymard : 67 % des grands sites ne le font pas.",
      zone: px(16, 130, 268, 110),
      feedback: null,
    },
    {
      titre: "La note sur les crédits IA est trop petite pour être lue.",
      angle_mort: false,
      confiance: "élevée",
      preuves: [
        { valeur: "11", texte: "personnes seulement l'ont trouvée" },
        { valeur: "10,5 px", texte: "le plus petit texte de la page" },
      ],
      correctif: "Remonter l'information dans la carte, à la taille du texte courant, au lieu d'un astérisque.",
      zone: px(8, 382, 262, 30),
      feedback: null,
    },
  ];
  finishDiagnostic(diag.id, { status: "done", hypotheses });
  return ex.id;
}

// Repères de la maquette v2 (coût total affiché dans la carte).
const TOTAL_V2: Spot = { cx: 90 / 300, cy: 231 / 600, sx: 0.06, sy: 0.012 };
const PRICE_V2: Spot = { cx: 100 / 300, cy: 175 / 600, sx: 0.05, sy: 0.005 };
const PRO_V2: Spot = { cx: 150 / 300, cy: 392 / 600, sx: 0.12, sy: 0.008 };

async function seedExampleV2(parentId: string): Promise<void> {
  const v2 = createTest({ title: EXAMPLE_V2_TITLE, mission: MISSION, demo: true, parentId });
  await applyDemoV2(v2.id);
  updateTest(v2.id, { missionShort: "Coût total, 50 participants", betRate: 70, sealedAt: now() });
  const r = rng(2027);
  const session = openSession(v2.id, "link", "Étudiants (fictif)");
  // 31 participants : 22 sur le coût total, 5 encore sur le prix, 4 sur « Choisir Pro » ; 3 « sûrs mais ratés ».
  const plan: { spot: Spot; conf: Confidence[] }[] = [
    { spot: TOTAL_V2, conf: [...Array(15).fill("sur"), ...Array(5).fill("pense"), "devine", "devine"] },
    { spot: PRICE_V2, conf: ["sur", "sur", "pense", "pense", "devine"] },
    { spot: PRO_V2, conf: ["sur", "pense", "pense", "devine"] },
  ];
  const correct = getTest(v2.id)!.correctZones;
  const insert = db.prepare(
    `INSERT INTO participants (id, token, session_id, test_id, joined_at, answered_at, x, y, confidence, success, time_ms)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const { spot, conf } of plan) {
    for (const c of conf) {
      const p = pick(r, spot);
      const t = now();
      insert.run(newId(), randomBytes(18).toString("base64url"), session.id, v2.id, t, t, p.x, p.y, c, isSuccess(p, correct) ? 1 : 0, Math.round(3000 + r.next() * 6000));
    }
  }
  closeAllSessions(v2.id);
  updateTest(v2.id, { revealedAt: now() });
}

/** v2 corrigée : le coût total est affiché dans la carte (la bonne réponse change de place). */
export async function applyDemoV2(testId: string): Promise<void> {
  updateTest(testId, {
    image: await copyMockup("v2", testId),
    imageSource: "demo",
    imageW: W,
    imageH: H,
    correctZones: [{ ...px(26, 192, 248, 76), label: "le coût total affiché" }],
  });
}

function rep<T>(n: number, item: T): T[] {
  return Array.from({ length: n }, () => item);
}

/**
 * Traces de regard fictives pour l'exemple (DEC-52), étiquetées comme le reste de l'exemple :
 * parmi les « sûrs mais ratés » sur le prix, 5 ont regardé la note sans la choisir, 7 ne l'ont jamais vue.
 */
export function addDemoGaze(testId: string): void {
  updateTest(testId, { eyeTracking: true });
  const r = rng(52);
  const rows = db
    .prepare("SELECT id, x, y FROM participants WHERE test_id = ? AND confidence = 'sur' AND success = 0 AND y < 0.45 ORDER BY id")
    .all(testId) as { id: string; x: number; y: number }[];
  const update = db.prepare("UPDATE participants SET gaze = ? WHERE id = ?");
  rows.forEach((p, i) => {
    const sawNote = i < 5;
    const trace = Array.from({ length: 24 }, (_, k) => {
      // D'abord le haut de la carte, puis (pour certains) un passage sur la note, et retour au prix.
      const onNote = sawNote && k >= 10 && k < 13;
      const cx = onNote ? 0.42 : 0.3 + 0.1 * Math.sin(k / 3);
      const cy = onNote ? 0.66 : 0.22 + (k / 24) * 0.12;
      return { x: Math.round(Math.min(1, Math.max(0, cx + r.gauss() * 0.03)) * 1000) / 1000, y: Math.round(Math.min(1, Math.max(0, cy + r.gauss() * 0.015)) * 1000) / 1000, t: k * 150 };
    });
    update.run(JSON.stringify(trace), p.id);
  });
}
