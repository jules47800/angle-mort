"use client";

import { wilsonPct } from "@/lib/stats";
import { useMemo, useState } from "react";
import type React from "react";
import type { ClientReport } from "@/lib/load";
import { inSentence, signed } from "@/lib/results";
import { CividisLegend, Heatmap } from "./heatmap";
import { Marker, Shot, ZoneBox } from "./shot";

/* Les trois temps de la révélation (DEC-04), réutilisés dans le rapport. */

export function gapSentence(gap: number | null, results?: { n: number; rate: number; bet: number | null }): string {
  // Sans pari (DEC-64), la phrase de tête porte sur ce que les gens ont fait.
  if (gap == null && results && results.n > 0 && results.bet == null) return `${results.rate} % ont réussi. Voyons où les autres ont buté.`;
  if (gap == null) return "Pas encore de réponse humaine.";
  const a = Math.abs(gap);
  if (a <= 5) return `Ton pari tombe à ${a} point${a > 1 ? "s" : ""} près. Voyons où les autres ont buté.`;
  if (gap < 0) return `Ton pari s'est trompé de ${a} points. Voyons où.`;
  return `Tu as sous-estimé ton interface de ${a} points. Voyons où ça accroche quand même.`;
}

/* ---------- R1 · Les chiffres ---------- */

export function Numbers({ report }: { report: ClientReport }) {
  const { results: r } = report;
  const marks = [
    { v: r.rate, label: `HUMAINS ${r.rate}`, strong: true },
    ...(r.panel ? [{ v: r.panel.rate, label: `IA ${r.panel.rate}`, strong: false }] : []),
    ...(r.bet != null ? [{ v: r.bet, label: `PARI ${r.bet}`, strong: false }] : []),
  ];
  return (
    <div className="stack" style={{ gap: 24 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 20 }}>
        <div className="k rise" style={{ border: "2px dashed #121212", background: "#fff" }}>
          <span className="lab">1 · Ton pari</span>
          <div className="big">{r.bet == null ? "—" : `${r.bet} %`}</div>
          <span className="muted">
            {r.bet == null
              ? "pas de pari pour ce test"
              : report.test.betAt && report.test.sealedAt && report.test.betAt > report.test.sealedAt
                ? "posé après le partage, sans voir de réponse"
                : "le designer, scellé avant le test"}
          </span>
        </div>
        <div className="k rise" style={{ border: "1px solid #121212", background: "#fff", animationDelay: ".5s" }}>
          <span className="lab">2 · Panel IA</span>
          <div className="big">{r.panel ? `${r.panel.rate} %` : "—"}</div>
          <span className="muted">{r.panel ? `${r.panel.n} réponses simulées` : "non lancé pour ce test"}</span>
        </div>
        <div className="k rise ink" style={{ animationDelay: "1s" }}>
          <span className="lab" style={{ color: "#D9D6CF" }}>
            3 · Humains
          </span>
          <div className="big">{r.rate} %</div>
          <span>
            {r.success} sur {r.n} participant{r.n > 1 ? "s" : ""}
          </span>
          {r.n > 0 && (
            // Marge à 95 % (DEC-55) : sur 20 ou 30 personnes, le taux réel peut s'écarter de plusieurs points.
            <span className="mono" style={{ fontSize: 12, color: "#D9D6CF" }} title="Intervalle de Wilson à 95 %">
              marge {wilsonPct(r.success, r.n).low} à {wilsonPct(r.success, r.n).high} %
            </span>
          )}
        </div>
      </div>
      {/* L'échelle arrive après la carte « Humains » (1 s) : sinon elle dévoile le chiffre avant sa carte. */}
      <div className="stack rise" style={{ gap: 8, padding: "0 4px", animationDelay: "1.5s" }}>
        <span className="lab">Échelle 0 → 100 % · bande grise = marge des humains</span>
        <div className="scale" role="img" aria-label={`Humains ${r.rate} %${r.panel ? `, panel IA ${r.panel.rate} %` : ""}${r.bet != null ? `, pari ${r.bet} %` : ""}`}>
          {r.n > 0 && (
            <div
              aria-hidden="true"
              title={`Marge à 95 % : ${wilsonPct(r.success, r.n).low} à ${wilsonPct(r.success, r.n).high} %`}
              style={{
                position: "absolute",
                left: `${wilsonPct(r.success, r.n).low}%`,
                width: `${wilsonPct(r.success, r.n).high - wilsonPct(r.success, r.n).low}%`,
                top: -3,
                height: 12,
                background: "rgba(18, 18, 18, 0.35)",
                borderRadius: 4,
              }}
            />
          )}
          {marks.map((m) => (
            <div key={m.label}>
              <div className="tick" style={{ left: `${m.v}%`, background: m.strong ? "#121212" : "#4A4844" }} />
              <div className="tl" style={{ left: `${Math.min(94, Math.max(6, m.v))}%`, color: m.strong ? "#121212" : "#4A4844" }}>
                {m.label}
              </div>
            </div>
          ))}
          {r.bet != null && r.gap != null && Math.abs(r.gap) >= 3 && (
            <>
              <div aria-hidden="true" style={{ position: "absolute", left: `${Math.min(r.rate, r.bet)}%`, width: `${Math.abs(r.gap)}%`, top: -22, borderTop: "2px solid #121212" }} />
              <div className="mono" style={{ position: "absolute", left: `${(r.rate + r.bet) / 2}%`, top: -46, transform: "translateX(-50%)", fontSize: 13, fontWeight: 700, background: "#F4F2ED", padding: "0 6px" }}>
                {signed(r.gap)}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------- R2 · La carte ---------- */

export function MapView({ report, shotWidth = 260, footer }: { report: ClientReport; shotWidth?: number | string; footer?: React.ReactNode }) {
  const { test, results: r, sessions, humans, panel } = report;
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [showPanel, setShowPanel] = useState(true);
  const [showBet, setShowBet] = useState(false);
  const toggle = (id: string) =>
    setHidden((h) => {
      const n = new Set(h);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const h of humans) m.set(h.sessionId, (m.get(h.sessionId) ?? 0) + 1);
    return m;
  }, [humans]);
  const active = sessions.filter((s) => (counts.get(s.id) ?? 0) > 0);
  // Avec plusieurs séances, la dernière (souvent le jury) s'affiche aussi en réticules.
  const reticleSession = active.length > 1 ? active[active.length - 1].id : null;
  // Un participant de parcours peut finir sans geste (DEC-61) : pas de point sur la carte.
  const heat = useMemo(() => humans.filter((h) => !hidden.has(h.sessionId) && h.x != null && h.y != null), [humans, hidden]);
  const top = r.clusters.slice(0, 3);

  return (
    <div style={{ display: "flex", gap: 48, flexWrap: "wrap", alignItems: "stretch" }}>
      <Shot image={test.image!} imageW={test.imageW!} imageH={test.imageH!} format={test.format} width={shotWidth} style={{ flex: "none" }}>
        <Heatmap points={heat} />
        {showBet && test.betRisks.map((z, i) => <ZoneBox key={`r${i}`} rect={z} kind="risk" tag={`R${i + 1}`} />)}
        {showPanel && panel.map((p, i) => <Marker key={`p${i}`} p={p} kind="ia" size={18} />)}
        {reticleSession && !hidden.has(reticleSession) && heat.filter((h) => h.sessionId === reticleSession).map((h, i) => <Marker key={`j${i}`} p={h} kind="reticle" />)}
      </Shot>
      <div style={{ flex: "1 1 360px", display: "flex", flexDirection: "column", gap: 18, minWidth: 0, alignSelf: "stretch" }}>
        <div role="group" aria-label="Couches affichées" className="row" style={{ gap: 8 }}>
          {active.map((s) => (
            <button key={s.id} className="tg" aria-pressed={!hidden.has(s.id)} onClick={() => toggle(s.id)}>
              {s.id === reticleSession ? (
                <svg width="14" height="14" viewBox="0 0 36 36" aria-hidden="true">
                  <circle cx="18" cy="18" r="9" fill="none" stroke="currentColor" strokeWidth="4" />
                  <path d="M18 1v10M18 25v10M1 18h10M25 18h10" stroke="currentColor" strokeWidth="4" />
                </svg>
              ) : (
                <span style={{ width: 14, height: 14, borderRadius: "50%", background: "radial-gradient(circle, #FFE945, #414D6B)" }} aria-hidden="true" />
              )}
              {s.label} · {counts.get(s.id)}
            </button>
          ))}
          {panel.length > 0 && (
            <button className="tg" aria-pressed={showPanel} onClick={() => setShowPanel((v) => !v)}>
              <span style={{ width: 14, height: 14, borderRadius: "50%", border: "2px dashed currentColor" }} aria-hidden="true" />
              Panel IA
            </button>
          )}
          {test.betRisks.length > 0 && (
            <button className="tg" aria-pressed={showBet} onClick={() => setShowBet((v) => !v)}>
              <span style={{ width: 14, height: 14, border: "1px solid currentColor", background: "repeating-linear-gradient(45deg, currentColor 0 2px, transparent 2px 5px)" }} aria-hidden="true" />
              Ton pari
            </button>
          )}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12 }}>
          {top.map((c) => (
            <div key={`${c.x}-${c.y}`} className="st">
              <span className="mono" style={{ fontSize: 48, fontWeight: 700, lineHeight: 1 }}>
                {c.count}
              </span>
              <span style={{ fontSize: 15 }}>
                {c.count > 1 ? "ont touché" : "a touché"} <strong>{inSentence(c.label)}</strong>
              </span>
              <span className="lab" style={{ fontSize: 11 }}>
                {c.correct ? "La bonne réponse" : c.risk ? `Ta zone ${c.risk} · bien vue` : "Personne ne l'avait vue venir"}
              </span>
            </div>
          ))}
        </div>
        <CividisLegend />
        {footer && <div style={{ marginTop: "auto" }}>{footer}</div>}
      </div>
    </div>
  );
}

export function mapSentence(report: ClientReport): string {
  const r = report.results;
  const trap = r.blindSpot ? inSentence(r.blindSpot.label) : null;
  if (!r.panel) return trap ? `Le piège principal : ${trap}.` : "Les clics se répartissent sans piège évident.";
  const head = `Le panel IA prévoyait ${r.panel.rate} %, les humains font ${r.rate} %.`;
  if (!trap) return head;
  if (r.panel.sawBlindSpot) return `${head} Il avait vu venir le piège : ${trap}.`;
  if (r.panel.trapped >= r.panel.n * 0.15) return `${head} Il est tombé dans le piège (${trap}), mais sans en être sûr.`;
  return `${head} Il n'a pas vu le piège : ${trap}.`;
}

/* ---------- R3 · L'angle mort ---------- */

export function Matrix({ report, spotlight }: { report: ClientReport; spotlight: boolean }) {
  const m = report.results.matrix;
  const n = report.results.n || 1;
  const hasBlind = m.sureFail > 0;
  return (
    <div style={{ display: "grid", gridTemplateColumns: "32px minmax(0, 300px) minmax(0, 300px)", gridTemplateRows: "28px 204px 204px", alignSelf: "flex-start" }} role="table" aria-label="Confiance et réussite">
      <div />
      <div className="ax" role="columnheader">
        Raté
      </div>
      <div className="ax" role="columnheader">
        Réussi
      </div>
      <div className="ax v" role="rowheader">
        Sûr
      </div>
      <div className={`q${hasBlind ? " blind" : ""}`} role="cell">
        {hasBlind && spotlight && <div className="spot" aria-hidden="true" />}
        <span className="ql" style={{ fontWeight: 700, position: "relative", zIndex: 6 }}>
          Sûrs, mais ratés
        </span>
        <div style={{ position: "relative", zIndex: 6 }}>
          <div className="qn" style={{ fontSize: hasBlind ? 92 : 64 }}>
            {m.sureFail}
          </div>
          <div className="mono" style={{ fontSize: 15, fontWeight: 700, marginTop: 6 }}>
            {Math.round((m.sureFail / n) * 100)} % DES PARTICIPANTS
          </div>
        </div>
        {hasBlind && (
          <span className={`stamp${spotlight ? " stamp-late" : ""}`} style={{ position: "absolute", right: -14, top: 18, background: "#F4F2ED", fontSize: 14, zIndex: 7 }}>
            Angle mort
          </span>
        )}
      </div>
      <div className="q" style={{ borderLeft: 0 }} role="cell">
        <span className="ql">Sûrs et réussis</span>
        <div className="qn">{m.sureOk}</div>
      </div>
      <div className="ax v" role="rowheader">
        Hésitant
      </div>
      <div className="q" style={{ borderTop: 0 }} role="cell">
        <span className="ql">Hésitants et ratés</span>
        <div className="qn">{m.unsureFail}</div>
      </div>
      <div className="q" style={{ borderTop: 0, borderLeft: 0 }} role="cell">
        <span className="ql">Hésitants mais réussis</span>
        <div className="qn">{m.unsureOk}</div>
      </div>
    </div>
  );
}

export function blindSpotSentence(report: ClientReport): string {
  const r = report.results;
  const b = r.blindSpot;
  return r.matrix.sureFail === 0
    ? "Personne ne s'est trompé en étant sûr de soi. Pas d'angle mort sur ce test."
    : `${r.matrix.sureFail} personne${r.matrix.sureFail > 1 ? "s étaient sûres d'elles et se sont trompées" : " était sûre d'elle et s'est trompée"}.${b ? ` ${b.sureFail > 1 ? `${b.sureFail} d'entre elles ont touché` : "Elle a touché"} ${inSentence(b.label)}.` : ""}`;
}

export function BlindSpotSummary({ report }: { report: ClientReport }) {
  const r = report.results;
  const b = r.blindSpot;
  const caught = r.betCaught;
  const risk = caught ? report.test.betRisks[Number(caught.slice(1)) - 1] : null;
  return (
    <div className="stack" style={{ gap: 22 }}>
      <p className="disp" style={{ fontSize: "clamp(20px, 2.2vw, 28px)", lineHeight: 1.2, fontWeight: 700 }}>
        {blindSpotSentence(report)}
      </p>
      <div style={{ borderTop: "1px solid #121212" }}>
        <div className="rw mono">
          <span>TON PARI</span>
          <strong>{b ? (caught ? `${caught} · ${(risk?.label ?? "").toUpperCase()} ✓` : "ZONE NON PARIÉE ✗") : "—"}</strong>
        </div>
        <div className="rw mono">
          <span>PANEL IA</span>
          <strong>{r.panel ? `${r.panel.sureTrapped} / ${r.panel.n} ${b ? (r.panel.sawBlindSpot ? "✓" : "✗") : ""}` : "NON LANCÉ"}</strong>
        </div>
        <div className="rw mono">
          <span>ÉCART PARI / RÉEL</span>
          <strong>{r.gap == null ? "—" : `${signed(r.gap)} PTS`}</strong>
        </div>
      </div>
    </div>
  );
}
