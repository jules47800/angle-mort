"use client";

import { useEffect, useRef, useState, useTransition, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { BlindSpotSummary, gapSentence, MapView, mapSentence, Matrix, Numbers } from "@/components/reveal-parts";
import { Shot, ZoneBox } from "@/components/shot";
import type { ClientReport } from "@/lib/load";
import { gazeSummary } from "@/lib/gaze-math";
import { inRect } from "@/lib/results";
import { Heatmap } from "@/components/heatmap";
import { confidenceLabel, type Hypothesis } from "@/lib/types";
import { usePoll, type TestStatus } from "@/lib/use-poll";
import { CompareView, VersionsNote } from "@/components/compare-view";
import { CopySummary } from "@/components/copy-summary";
import { JourneyView } from "@/components/journey-view";
import { VersionPicker, type VersionOption } from "@/components/version-picker";
import { duplicateAsV2Action, feedbackAction, generateV2Action, startAgentsAction, startDiagnosticAction } from "../../../actions";

const TABS = [
  { id: "resume", label: "Résumé" },
  { id: "parcours", label: "Parcours" },
  { id: "avant-apres", label: "Avant / après" },
  { id: "carte", label: "Carte" },
  { id: "angle-mort", label: "Angle mort" },
  { id: "diagnostic", label: "Diagnostic IA" },
  { id: "agents", label: "Agents IA" },
  { id: "participants", label: "Participants" },
] as const;

type TabId = (typeof TABS)[number]["id"];

export function ReportTabs({ report, initialTab, hasKey, versions }: { report: ClientReport; initialTab: string; hasKey: boolean; versions: VersionOption[] }) {
  // « Avant / après » n'existe que si une version précédente a été révélée (DEC-54).
  // « Parcours » n'existe que pour un test de parcours sur prototype (DEC-61).
  const tabs = TABS.filter((t) => (t.id !== "avant-apres" || report.versions.previous) && (t.id !== "parcours" || report.journey)).map((t) =>
    t.id === "carte" && report.journey ? { ...t, label: "Premier geste" } : t,
  );
  const [tab, setTab] = useState<TabId>(tabs.some((t) => t.id === initialTab) ? (initialTab as TabId) : "resume");
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  // Onglets au clavier : flèches gauche et droite, Début, Fin (motif WAI-ARIA).
  const onKey = (e: KeyboardEvent, i: number) => {
    const TABS = tabs;
    const last = TABS.length - 1;
    const to = e.key === "ArrowRight" ? (i === last ? 0 : i + 1) : e.key === "ArrowLeft" ? (i === 0 ? last : i - 1) : e.key === "Home" ? 0 : e.key === "End" ? last : null;
    if (to == null) return;
    e.preventDefault();
    setTab(TABS[to].id);
    refs.current[to]?.focus();
  };

  return (
    <>
      <div className="tabs no-print" role="tablist" aria-label="Sections du rapport">
        {tabs.map((t, i) => (
          <button
            key={t.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            id={`tab-${t.id}`}
            className="tab"
            role="tab"
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            tabIndex={tab === t.id ? 0 : -1}
            onClick={() => setTab(t.id)}
            onKeyDown={(e) => onKey(e, i)}
          >
            {t.label}
          </button>
        ))}
        <span className="spacer" />
        <CopySummary report={report} />
        <button className="btn2 sm" style={{ alignSelf: "center", marginLeft: 8 }} onClick={() => window.print()}>
          Exporter en PDF
        </button>
      </div>
      <main className="page report">
        <Panel id="resume" tab={tab}>
          <div className="stack" style={{ gap: 6 }}>
            <span className="lab">Résumé · N = {report.results.n}</span>
            <h1 className="h1">{gapSentence(report.results.gap, report.results)}</h1>
          </div>
          <Numbers report={report} />
          <VersionsNote report={report} onCompare={() => setTab("avant-apres")} />
          <BlindSpotSummary report={report} />
          {!report.versions.previous && versions.length > 0 && (
            <details className="no-print card" style={{ padding: "12px 16px" }}>
              <summary style={{ cursor: "pointer", fontWeight: 600, minHeight: 24 }}>Comparer avec une version précédente</summary>
              <div style={{ marginTop: 12, maxWidth: 480 }}>
                <VersionPicker
                  testId={report.test.id}
                  value={report.test.parentId}
                  options={versions}
                  help="Choisis la version que celle-ci corrige : un onglet Avant / après apparaîtra, avec un verdict qui tient compte du hasard."
                />
              </div>
            </details>
          )}
        </Panel>
        {report.journey && (
          <Panel id="parcours" tab={tab}>
            <JourneyView report={report} />
          </Panel>
        )}
        {report.versions.previous && (
          <Panel id="avant-apres" tab={tab}>
            <CompareView report={report} previous={report.versions.previous} />
          </Panel>
        )}
        <Panel id="carte" tab={tab}>
          <span className="lab">Où les gens ont touché en premier</span>
          <MapView report={report} shotWidth={report.test.format === "mobile" ? 320 : "min(640px, 100%)"} />
          <p className="disp" style={{ fontSize: 20, fontWeight: 700 }}>
            {mapSentence(report)}
          </p>
        </Panel>
        <Panel id="angle-mort" tab={tab}>
          <span className="lab">Se tromper en étant sûr de soi</span>
          <div style={{ display: "flex", gap: 48, flexWrap: "wrap" }}>
            <Matrix report={report} spotlight={false} />
            <div style={{ flex: "1 1 340px", minWidth: 0 }}>
              <BlindSpotSummary report={report} />
            </div>
          </div>
          <GazePanel report={report} />
        </Panel>
        <Panel id="diagnostic" tab={tab}>
          <Diagnostic report={report} hasKey={hasKey} />
        </Panel>
        <Panel id="agents" tab={tab}>
          <Agents report={report} hasKey={hasKey} />
        </Panel>
        <Panel id="participants" tab={tab}>
          <Participants report={report} />
        </Panel>
      </main>
    </>
  );
}

function Panel({ id, tab, children }: { id: TabId; tab: TabId; children: React.ReactNode }) {
  return (
    <section id={`panel-${id}`} role="tabpanel" aria-labelledby={`tab-${id}`} hidden={tab !== id} className="stack" style={{ gap: 24 }}>
      {children}
    </section>
  );
}

/* ---------- Regard (IDEE-02, DEC-52) ---------- */

function GazePanel({ report }: { report: ClientReport }) {
  const { test, humans } = report;
  const g = gazeSummary(humans, test.correctZones);
  if (!test.eyeTracking && !g.tracked) return null;
  const target = test.correctZones[0]?.label ?? "la bonne réponse";
  const points = humans.filter((h) => !h.success && (h.gaze?.length ?? 0) >= 5).flatMap((h) => h.gaze ?? []);
  return (
    <section className="card stack" style={{ padding: 20, gap: 14 }} aria-labelledby="regard-titre">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h2 id="regard-titre" className="disp" style={{ fontSize: 20, fontWeight: 800 }}>
          Ce qu&apos;ils ont regardé avant de se tromper
        </h2>
        <span className="chip dash">Expérimental · webcam</span>
      </div>
      {g.tracked === 0 ? (
        <p className="muted">Aucun participant n&apos;a encore accepté le suivi du regard. Il est proposé sur ordinateur, en HTTPS ou en local.</p>
      ) : (
        <div style={{ display: "flex", gap: 28, flexWrap: "wrap", alignItems: "flex-start" }}>
          {test.image && points.length > 0 && (
            <Shot image={test.image} imageW={test.imageW!} imageH={test.imageH!} format={test.format} width={test.format === "mobile" ? 220 : "min(420px, 100%)"}>
              <Heatmap points={points} radius={0.12} />
              {test.correctZones.map((z, i) => (
                <ZoneBox key={i} rect={z} kind="correct" />
              ))}
            </Shot>
          )}
          <div className="stack" style={{ flex: "1 1 320px", gap: 10 }}>
            <p style={{ fontSize: 17 }}>
              {g.tracked} participant{g.tracked > 1 ? "s" : ""} suivi{g.tracked > 1 ? "s" : ""}, dont {g.failed} trompé{g.failed > 1 ? "s" : ""}.
            </p>
            <div className="calc-line mono">
              <span>ONT VU {target.toUpperCase()}, SANS LA CHOISIR</span>
              <strong>{g.vue}</strong>
            </div>
            <div className="calc-line mono">
              <span>NE L&apos;ONT JAMAIS REGARDÉE</span>
              <strong>{g.pasVue}</strong>
            </div>
            <p className="muted" style={{ fontSize: 14 }}>
              {g.vue > g.pasVue
                ? "L'information est vue mais mal comprise : retravaille le message, pas seulement sa taille."
                : g.pasVue > 0
                  ? "L'information passe inaperçue : un problème de visibilité, avant d'être un problème de texte."
                  : "Pas assez de regards pour conclure."}
            </p>
            <p className="muted" style={{ fontSize: 12 }}>
              Une webcam situe le regard à quelques centimètres près : la zone est élargie, et le verdict demande au moins deux estimations dedans. Carte : regards des
              participants trompés.
            </p>
          </div>
        </div>
      )}
    </section>
  );
}

/* ---------- Diagnostic IA (DEC-09) ---------- */

function Diagnostic({ report, hasKey }: { report: ClientReport; hasKey: boolean }) {
  const router = useRouter();
  const d = report.diagnostic;
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const running = d?.status === "running";
  const status = usePoll<TestStatus>(`/api/tests/${report.test.id}/status`, 2000, running);

  useEffect(() => {
    if (running && status?.diagnostic && status.diagnostic.status !== "running") router.refresh();
  }, [running, status, router]);

  const launch = () =>
    startTransition(async () => {
      setError(null);
      const res = await startDiagnosticAction(report.test.id);
      if (!res.ok) setError(res.error ?? "Lancement impossible");
      router.refresh();
    });

  if (!d || d.status === "error")
    return (
      <div className="stack" style={{ gap: 14, maxWidth: 640 }}>
        <span className="lab">Diagnostic IA</span>
        <h1 className="h1">Pourquoi se sont-ils trompés ?</h1>
        <p className="muted">L&apos;IA lit les clics, la confiance, ton pari et le panel, puis propose des hypothèses avec leurs preuves. Pas des verdicts.</p>
        {d?.error && (
          <details className="muted" style={{ fontSize: 13 }}>
            <summary>Le dernier diagnostic a échoué</summary>
            <span className="mono">{d.error}</span>
          </details>
        )}
        {(error || !hasKey) && (
          <p role="alert" className="callout">
            {error ?? "Clé OpenRouter absente : ajoute OPENROUTER_API_KEY dans web/.env.local, puis relance le serveur."}
          </p>
        )}
        <button className="btn" style={{ alignSelf: "flex-start" }} disabled={pending || !hasKey} onClick={launch}>
          {pending ? "Lancement…" : d ? "Relancer le diagnostic" : "Lancer le diagnostic IA"}
        </button>
      </div>
    );

  if (running)
    return (
      <div className="stack" style={{ gap: 14 }} aria-live="polite" aria-busy="true">
        <span className="lab">Diagnostic IA · en cours</span>
        <h1 className="h1">L&apos;IA relit les {report.results.n} réponses…</h1>
        <div className="progress" style={{ maxWidth: 420 }}>
          <div style={{ width: "60%", animation: "pulse 1.6s ease-in-out infinite" }} />
        </div>
        <p className="muted">Environ 20 secondes. Elle n&apos;a accès qu&apos;aux chiffres calculés et à la maquette.</p>
      </div>
    );

  const hyps = d.hypotheses;
  const main = hyps.find((h) => h.angle_mort) ?? hyps[0];
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 32 }}>
      <section aria-label="Hypothèses" style={{ flex: "999 1 560px", minWidth: 0, display: "flex", flexDirection: "column", gap: 16 }}>
        <div>
          <span className="lab">
            Diagnostic IA · {hyps.length} hypothèse{hyps.length > 1 ? "s" : ""}
          </span>
          <h1 className="h1" style={{ marginTop: 6 }}>
            {report.results.matrix.sureFail > 0
              ? `Pourquoi ${report.results.matrix.sureFail} personne${report.results.matrix.sureFail > 1 ? "s se sont trompées" : " s'est trompée"}`
              : "Ce qui a fait hésiter"}
          </h1>
          <p className="muted" style={{ marginTop: 6 }}>
            Des hypothèses, pas des verdicts. L&apos;IA aussi peut se tromper, et on mesure ça aussi.
          </p>
          {report.results.n < 10 && (
            <p className="note" style={{ marginTop: 12 }}>
              Avec {report.results.n} réponse{report.results.n > 1 ? "s" : ""}, ces hypothèses restent fragiles : relance le diagnostic quand tu auras au moins 10 participants.
            </p>
          )}
        </div>
        {hyps.map((h, i) => (
          <HypothesisCard key={i} h={h} index={i} diagnosticId={d.id} testId={report.test.id} main={h === main} hasKey={hasKey} />
        ))}
        <div className="row" style={{ gap: 12 }}>
          <p className="mono muted" style={{ fontSize: 12 }}>
            Modèle : {d.model}
            {d.cost ? ` · coût ${d.cost.toFixed(3)} $` : ""}
          </p>
          {hasKey && !report.test.demo && (
            <button className="btn2 sm thin no-print" disabled={pending} onClick={launch}>
              {pending ? "Lancement…" : "Relancer le diagnostic"}
            </button>
          )}
          {error && (
            <span role="alert" className="muted" style={{ fontSize: 13 }}>
              {error}
            </span>
          )}
        </div>
      </section>
      {main?.zone && report.test.image && (
        <aside aria-label="Correctif proposé" style={{ flex: "1 1 340px", display: "flex", flexDirection: "column", gap: 12 }}>
          <span className="lab">Correctif proposé · hypothèse {hyps.indexOf(main) + 1}</span>
          <div className="card graph stage">
            <Shot image={report.test.image} imageW={report.test.imageW!} imageH={report.test.imageH!} format={report.test.format} width={report.test.format === "mobile" ? 240 : "100%"}>
              <ZoneBox rect={main.zone} kind="fix" tag="À changer" tagBelow />
            </Shot>
          </div>
          <p className="callout">{main.correctif}</p>
          <p className="muted" style={{ fontSize: 13 }}>
            Pointillés : ce que l&apos;IA propose de changer, dessiné sur ta maquette.
          </p>
        </aside>
      )}
    </div>
  );
}

function HypothesisCard({ h, index, diagnosticId, testId, main, hasKey }: { h: Hypothesis; index: number; diagnosticId: string; testId: string; main: boolean; hasKey: boolean }) {
  const [generating, startGenerate] = useTransition();
  const [genError, setGenError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState(h.feedback ?? null);
  const send = (v: Hypothesis["feedback"]) => {
    const value = feedback === v ? null : (v ?? null);
    setFeedback(value);
    void feedbackAction(diagnosticId, index, value);
  };
  return (
    <article className="card stack" style={{ padding: 20, gap: 14, borderWidth: main ? 2 : 1, position: "relative" }}>
      <div className="row" style={{ justifyContent: "space-between", gap: 12 }}>
        <span className="lab">
          {h.angle_mort && <span style={{ display: "inline-block", width: 10, height: 10, background: "#E8500F", marginRight: 8, verticalAlign: -1 }} aria-hidden="true" />}
          Hypothèse {index + 1}
          {h.angle_mort ? " · angle mort" : ""}
        </span>
        <span className="chip">Confiance de l&apos;IA : {h.confiance}</span>
      </div>
      <h2 className="disp" style={{ fontSize: main ? 24 : 20, lineHeight: 1.2, fontWeight: 800, maxWidth: 520 }}>
        {h.titre}
      </h2>
      {main && (
        <span className="stamp" style={{ position: "absolute", right: 22, top: 58 }}>
          À vérifier
        </span>
      )}
      <div>
        {h.preuves.map((p, i) => (
          <div key={i} className="ev">
            <strong className="mono">{p.valeur}</strong>
            <span>{p.texte}</span>
          </div>
        ))}
      </div>
      <div className="callout">
        <strong>Correctif proposé :</strong> {h.correctif}
      </div>
      <div className="row" style={{ gap: 10 }}>
        {/* Correctif v2 généré (DEC-38) : l'IA retouche la maquette, le designer vérifie avant de parier. */}
        <button
          className={main ? "btn" : "btn2"}
          disabled={!hasKey || generating}
          title={!hasKey ? "Clé OpenRouter absente" : undefined}
          onClick={() =>
            startGenerate(async () => {
              setGenError(null);
              const res = await generateV2Action(testId, index);
              if (res && !res.ok) setGenError(res.error);
            })
          }
        >
          {generating ? "L'IA retouche ta maquette…" : "Générer la v2 avec l'IA"}
        </button>
        <form action={duplicateAsV2Action.bind(null, testId)}>
          <button className="btn2">Importer ma v2</button>
        </form>
        <span className="spacer" />
        {/* « Utile » / « Pas convaincu » mesurent la qualité du diagnostic (DEC-09). */}
        <button className="btn2 sm" aria-pressed={feedback === "utile"} style={feedback === "utile" ? { background: "#121212", color: "#F4F2ED" } : undefined} onClick={() => send("utile")}>
          Utile
        </button>
        <button className="btn2 sm" aria-pressed={feedback === "pas_convaincu"} style={feedback === "pas_convaincu" ? { background: "#121212", color: "#F4F2ED" } : undefined} onClick={() => send("pas_convaincu")}>
          Pas convaincu
        </button>
      </div>
      {generating && (
        <p className="muted" style={{ fontSize: 13 }} aria-live="polite">
          20 à 60 secondes. Tu vérifieras l&apos;image avant de lancer le test.
        </p>
      )}
      {genError && (
        <p role="alert" className="muted" style={{ fontSize: 13 }}>
          {genError}
        </p>
      )}
    </article>
  );
}

/* ---------- Compatibilité agents (DEC-37) ---------- */

function Agents({ report, hasKey }: { report: ClientReport; hasKey: boolean }) {
  const router = useRouter();
  const runs = report.agents;
  const running = runs.some((a) => a.status === "running");
  const status = usePoll<TestStatus>(`/api/tests/${report.test.id}/status`, 1500, running);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (running && status?.agents && status.agents.done === status.agents.total) router.refresh();
  }, [running, status, router]);

  const launch = () =>
    startTransition(async () => {
      setError(null);
      const res = await startAgentsAction(report.test.id);
      if (!res.ok) setError(res.error ?? "Lancement impossible");
      router.refresh();
    });

  const done = runs.filter((a) => a.status === "done");
  const ok = done.filter((a) => a.success).length;
  const trapped = done.filter((a) => !a.success && a.confidence === "sur").length;
  const short = (m: string) => m.split("/").pop() ?? m;

  return (
    <div className="stack" style={{ gap: 20 }}>
      <div className="stack" style={{ gap: 6, maxWidth: 720 }}>
        <span className="lab">Compatibilité agents</span>
        <h1 className="h1">
          {done.length ? `${ok} agent${ok > 1 ? "s" : ""} sur ${done.length} ${ok > 1 ? "réussissent" : "réussit"} la mission` : "Et si ton utilisateur était un agent IA ?"}
        </h1>
        <p className="muted">
          Un agent agit pour un humain à partir d&apos;une capture d&apos;écran. S&apos;il se trompe en étant sûr de lui, il transmet l&apos;angle mort à son
          utilisateur : regarde ce qu&apos;il lui aurait répondu.
        </p>
        {trapped > 0 && (
          <p className="note">
            {trapped > 1 ? `${trapped} agents sont tombés` : "1 agent est tombé"} dans le piège en étant sûr de lui : le même angle mort que les humains.
          </p>
        )}
      </div>
      {error && (
        <p role="alert" className="callout">
          {error}
        </p>
      )}
      {running && (
        <p aria-live="polite" className="lab">
          Les agents travaillent… {status?.agents ? `${status.agents.done} / ${status.agents.total}` : ""}
        </p>
      )}
      {runs.length > 0 && report.test.image && (
        <div style={{ display: "flex", gap: 32, flexWrap: "wrap", alignItems: "flex-start" }}>
          <Shot
            image={report.test.image}
            imageW={report.test.imageW!}
            imageH={report.test.imageH!}
            format={report.test.format}
            width={report.test.format === "mobile" ? 260 : "min(520px, 100%)"}
          >
            {report.test.correctZones.map((z, i) => (
              <ZoneBox key={i} rect={z} kind="correct-faint" />
            ))}
            {done.map((a, i) => {
              if (a.x == null || a.y == null) return null;
              // Marqueurs superposés : décalés de 18 px chacun pour rester lisibles.
              const overlap = done.slice(0, i).filter((b) => b.x != null && b.y != null && Math.hypot(b.x - a.x!, b.y - a.y!) < 0.04).length;
              return (
                <span
                  key={a.model}
                  className="mono"
                  aria-hidden="true"
                  style={{
                    position: "absolute",
                    left: `${a.x * 100}%`,
                    top: `${a.y * 100}%`,
                    transform: `translate(calc(-50% + ${overlap * 18}px), -50%)`,
                    width: 22,
                    height: 22,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    background: "#121212",
                    color: "#F4F2ED",
                    fontSize: 11,
                    fontWeight: 700,
                    border: "2px solid #F4F2ED",
                  }}
                >
                  {i + 1}
                </span>
              );
            })}
          </Shot>
          <div style={{ flex: "1 1 360px", display: "flex", flexDirection: "column", gap: 12, minWidth: 0 }}>
            {runs.map((a) => (
              <article key={a.model} className="card stack" style={{ padding: 16, gap: 8 }}>
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <strong className="mono" style={{ fontSize: 14 }}>
                    {a.status === "done" ? `${done.indexOf(a) + 1} · ` : ""}
                    {short(a.model)}
                  </strong>
                  {a.status === "done" ? (
                    <span
                      className="chip"
                      style={!a.success && a.confidence === "sur" ? { background: "#E8500F" } : a.success ? { background: "#121212", color: "#F4F2ED" } : undefined}
                    >
                      {a.success ? "Réussi" : a.confidence === "sur" ? "Raté, sûr de lui" : "Raté"}
                    </span>
                  ) : (
                    <span className="chip dash">{a.status === "running" ? "En cours" : "Erreur"}</span>
                  )}
                </div>
                {a.status === "done" && (
                  <>
                    <span style={{ fontSize: 14 }}>
                      A cliqué sur <strong>{a.element}</strong>
                      {a.confidence ? ` · ${confidenceLabel(a.confidence, report.test.guessLabel).toLowerCase()}` : ""}
                    </span>
                    <span className="muted" style={{ fontSize: 14 }}>
                      {a.reasoning}
                    </span>
                    <p className="callout" style={{ fontSize: 14 }}>
                      Ce qu&apos;il aurait répondu à son utilisateur : « {a.answer} »
                    </p>
                  </>
                )}
                {a.status === "error" && (
                  <span className="muted mono" style={{ fontSize: 12 }}>
                    {a.error}
                  </span>
                )}
              </article>
            ))}
          </div>
        </div>
      )}
      {!running && (
        <button className={runs.length ? "btn2 sm" : "btn"} style={{ alignSelf: "flex-start" }} disabled={!hasKey || pending} onClick={launch}>
          {pending ? "Lancement…" : runs.length ? "Relancer les agents" : "Lancer les agents"}
        </button>
      )}
      {!hasKey && (
        <p className="muted" style={{ fontSize: 13 }}>
          Clé OpenRouter absente : ajoute OPENROUTER_API_KEY dans web/.env.local.
        </p>
      )}
    </div>
  );
}

/* ---------- Participants ---------- */

function Participants({ report }: { report: ClientReport }) {
  const { humans, panel, sessions, results, test } = report;
  const label = (p: { x: number; y: number }) => {
    const c = results.clusters.find((cl) => Math.hypot(cl.x - p.x, (cl.y - p.y) * report.aspect) <= 0.08);
    if (c) return c.label;
    const z = test.correctZones.find((zz) => inRect(p, zz));
    return z?.label ?? "ailleurs";
  };
  const sessionLabel = (id: string) => sessions.find((s) => s.id === id)?.label ?? "—";
  return (
    <>
      <div className="stack" style={{ gap: 12 }}>
        <h2 className="disp" style={{ fontSize: 20, fontWeight: 700 }}>
          Humains · {humans.length}
        </h2>
        <p className="muted" style={{ fontSize: 14 }}>
          Anonymes : ni nom, ni compte, ni cookie publicitaire.
        </p>
        <div style={{ overflowX: "auto" }}>
          <table className="t" style={{ minWidth: 640 }}>
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col">Séance</th>
                <th scope="col">Premier geste</th>
                <th scope="col">Confiance</th>
                <th scope="col">Résultat</th>
                <th scope="col">Temps</th>
              </tr>
            </thead>
            <tbody>
              {humans.map((h, i) => (
                <tr key={i}>
                  <td className="num-cell">{i + 1}</td>
                  <td>{sessionLabel(h.sessionId)}</td>
                  <td>{label(h)}</td>
                  <td>{confidenceLabel(h.confidence, test.guessLabel)}</td>
                  <td>
                    {h.success ? "Réussi" : "Raté"}
                    {!h.success && h.confidence === "sur" && (
                      <span className="chip" style={{ marginLeft: 8, background: "#E8500F" }}>
                        Angle mort
                      </span>
                    )}
                  </td>
                  <td className="num-cell">{h.timeMs != null ? `${(h.timeMs / 1000).toFixed(1)} s` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {panel.length > 0 && (
        <div className="stack" style={{ gap: 12 }}>
          <h2 className="disp" style={{ fontSize: 20, fontWeight: 700 }}>
            Panel IA · {panel.length} réponses simulées
          </h2>
          <p className="muted" style={{ fontSize: 14 }}>
            Ce que chaque persona s&apos;est dit. Utile pour comprendre, jamais pour remplacer les humains.
          </p>
          <div style={{ overflowX: "auto" }}>
            <table className="t" style={{ minWidth: 720 }}>
              <thead>
                <tr>
                  <th scope="col">Persona</th>
                  <th scope="col">A touché</th>
                  <th scope="col">Confiance</th>
                  <th scope="col">Résultat</th>
                  <th scope="col" style={{ width: "40%" }}>
                    Ce qu&apos;il s&apos;est dit
                  </th>
                </tr>
              </thead>
              <tbody>
                {panel.map((p, i) => (
                  <tr key={i}>
                    <td>{p.personaName}</td>
                    <td>{p.element}</td>
                    <td>{confidenceLabel(p.confidence, test.guessLabel)}</td>
                    <td>{p.success ? "Réussi" : "Raté"}</td>
                    <td className="muted">« {p.thought} »</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
