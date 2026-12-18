"use client";

import { useEffect, useRef, useState, useTransition, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { BlindSpotSummary, gapSentence, MapView, mapSentence, Matrix, Numbers } from "@/components/reveal-parts";
import { Shot, ZoneBox } from "@/components/shot";
import type { ClientReport } from "@/lib/load";
import { personaById } from "@/lib/personas";
import { inRect } from "@/lib/results";
import { CONFIDENCE_LABELS, type Hypothesis } from "@/lib/types";
import { usePoll, type TestStatus } from "@/lib/use-poll";
import { duplicateAsV2Action, feedbackAction, startDiagnosticAction } from "../../../actions";

const TABS = [
  { id: "resume", label: "Résumé" },
  { id: "carte", label: "Carte" },
  { id: "angle-mort", label: "Angle mort" },
  { id: "diagnostic", label: "Diagnostic IA" },
  { id: "participants", label: "Participants" },
] as const;

type TabId = (typeof TABS)[number]["id"];

export function ReportTabs({ report, initialTab, hasKey }: { report: ClientReport; initialTab: string; hasKey: boolean }) {
  const [tab, setTab] = useState<TabId>(TABS.some((t) => t.id === initialTab) ? (initialTab as TabId) : "resume");
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  // Onglets au clavier : flèches gauche et droite, Début, Fin (motif WAI-ARIA).
  const onKey = (e: KeyboardEvent, i: number) => {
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
        {TABS.map((t, i) => (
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
        <button className="btn2 sm" style={{ alignSelf: "center" }} onClick={() => window.print()}>
          Exporter en PDF
        </button>
      </div>
      <main className="page report">
        <Panel id="resume" tab={tab}>
          <div className="stack" style={{ gap: 6 }}>
            <span className="lab">Résumé · N = {report.results.n}</span>
            <h1 className="h1">{gapSentence(report.results.gap)}</h1>
          </div>
          <Numbers report={report} />
          <BlindSpotSummary report={report} />
        </Panel>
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
        </Panel>
        <Panel id="diagnostic" tab={tab}>
          <Diagnostic report={report} hasKey={hasKey} />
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
          <HypothesisCard key={i} h={h} index={i} diagnosticId={d.id} testId={report.test.id} main={h === main} />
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

function HypothesisCard({ h, index, diagnosticId, testId, main }: { h: Hypothesis; index: number; diagnosticId: string; testId: string; main: boolean }) {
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
        <form action={duplicateAsV2Action.bind(null, testId)}>
          <button className={main ? "btn" : "btn2"}>Tester ce correctif (v2)</button>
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
    </article>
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
          Anonymes : ni nom, ni compte, ni cookie publicitaire (DEC-11).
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
                  <td>{CONFIDENCE_LABELS[h.confidence]}</td>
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
            Ce que chaque persona s&apos;est dit. Utile pour comprendre, jamais pour remplacer les humains (DEC-06).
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
                    <td>{personaById(p.persona)?.name ?? p.persona}</td>
                    <td>{p.element}</td>
                    <td>{CONFIDENCE_LABELS[p.confidence]}</td>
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
