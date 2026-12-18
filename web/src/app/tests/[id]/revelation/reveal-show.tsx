"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { BlindSpotSummary, gapSentence, MapView, mapSentence, Matrix, Numbers } from "@/components/reveal-parts";
import { IntervalChart, verdictSentence } from "@/components/compare-view";
import type { ClientReport } from "@/lib/load";

/*
 * Révélation en trois temps, à l'initiative du présentateur (DEC-04), avec la mise en scène
 * de B (DEC-24) : décompte 3-2-1, puis projecteur sur l'angle mort.
 * Clavier : Espace ou → pour avancer, ← pour revenir.
 */


export function RevealShow({ report }: { report: ClientReport }) {
  const [step, setStep] = useState(0);
  const [count, setCount] = useState(3);
  const { results: r, test } = report;
  // Quatrième temps « Avant / après » si une version précédente a été révélée (DEC-60).
  const previous = report.versions.previous;
  const total = previous ? 4 : 3;

  const next = useCallback(() => setStep((s) => Math.min(total, s + 1)), [total]);
  const prev = useCallback(() => setStep((s) => Math.max(1, s - 1)), []);

  // Décompte : 3, 2, 1, puis les chiffres.
  useEffect(() => {
    if (step !== 0) return;
    const t = setTimeout(() => (count <= 1 ? setStep(1) : setCount((c) => c - 1)), 1000);
    return () => clearTimeout(t);
  }, [step, count]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && ["INPUT", "BUTTON", "A"].includes(e.target.tagName) && e.code === "Space") return;
      if (["Space", "ArrowRight", "PageDown"].includes(e.code)) {
        e.preventDefault();
        if (step === 0) setStep(1);
        else next();
      } else if (["ArrowLeft", "PageUp"].includes(e.code)) {
        e.preventDefault();
        prev();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, prev, step]);

  const head = (label: string) => (
    <div className="screen-head">
      <strong className="disp" style={{ fontSize: 20, fontWeight: 700 }}>
        Angle mort
      </strong>
      <span className="lab" style={{ fontSize: 14 }}>
        {label}
      </span>
    </div>
  );

  if (step === 0)
    return (
      <main className="screen graph" style={{ alignItems: "center", gap: 18 }} aria-live="polite">
        <div style={{ alignSelf: "stretch" }} className="row">
          <strong className="disp" style={{ fontSize: 20, fontWeight: 700 }}>
            Angle mort
          </strong>
          <span className="spacer" />
          <span className="lab" style={{ fontSize: 14 }}>
            Révélation 1 / 3 · les chiffres
          </span>
        </div>
        <div style={{ position: "relative", width: "min(440px, 60vh)", aspectRatio: "1", display: "flex", alignItems: "center", justifyContent: "center", marginTop: 6 }}>
          <svg className="viser" viewBox="0 0 440 440" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} aria-hidden="true">
            <circle cx="220" cy="220" r="170" fill="none" stroke="#121212" strokeWidth="3" />
            <circle cx="220" cy="220" r="200" fill="none" stroke="#121212" strokeWidth="1" strokeDasharray="2 10" />
            <path d="M220 0v70M220 370v70M0 220h70M370 220h70" stroke="#121212" strokeWidth="3" />
          </svg>
          <span key={count} className="mono poser" style={{ fontSize: "min(260px, 34vh)", fontWeight: 700, lineHeight: 1, letterSpacing: "-.06em" }}>
            {count}
          </span>
        </div>
        <p className="disp" style={{ fontSize: 30, fontWeight: 700, textAlign: "center" }}>
          Ton pari, puis le panel IA, puis les humains.
        </p>
        <div className="row" style={{ gap: 10 }} aria-label={`Décompte : ${count}`}>
          {[3, 2, 1].map((n) => (
            <span key={n} className="cd" style={n === count ? { background: "#121212", color: "#F4F2ED" } : undefined}>
              {n}
            </span>
          ))}
        </div>
      </main>
    );

  const nav = (label: string, href?: string) => (
    <div className="row no-print" style={{ gap: 10 }}>
      {step > 1 && (
        <button className="btn2" onClick={prev} aria-label="Étape précédente">
          ←
        </button>
      )}
      {href ? (
        <Link href={href} className="btn lg">
          {label}
        </Link>
      ) : (
        <button className="btn lg" onClick={next}>
          {label}
        </button>
      )}
    </div>
  );

  if (step === 1)
    return (
      <main className="screen">
        {head(`Révélation 1 / ${total} · N = ${r.n}`)}
        <h1 className="disp" style={{ fontSize: "clamp(34px, 4vw, 50px)", lineHeight: 1, fontWeight: 800 }}>
          {report.journey ? "Qui est allé au bout du parcours ?" : "Qui a réussi du premier coup ?"}
        </h1>
        <Numbers report={report} />
        <div className="row" style={{ marginTop: "auto", justifyContent: "space-between", gap: 16 }}>
          {/* Le verdict en dernier : pari, IA, humains, échelle, puis la phrase. */}
          <p className="disp rise" style={{ fontSize: 26, fontWeight: 700, animationDelay: "2.1s" }}>
            {gapSentence(r.gap, r)}
          </p>
          {nav("Suivant : la carte →")}
        </div>
      </main>
    );

  if (step === 2)
    return (
      <main className="screen" style={{ gap: 18 }}>
        {head(`Révélation 2 / ${total} · N = ${r.n}`)}
        <h1 className="disp" style={{ fontSize: "clamp(30px, 3.4vw, 42px)", lineHeight: 1, fontWeight: 800 }}>
          Où les gens ont-ils touché en premier ?
        </h1>
        <MapView
          report={report}
          shotWidth={`min(${test.format === "mobile" ? 260 : 560}px, 42vw, calc((100dvh - 240px) * ${test.imageW! / test.imageH!}))`}
          footer={
            <div className="stack" style={{ gap: 16 }}>
              <p className="disp" style={{ fontSize: 22, fontWeight: 700, lineHeight: 1.2 }}>
                {mapSentence(report)}
              </p>
              <div className="row" style={{ justifyContent: "flex-end" }}>
                {nav("Suivant : l'angle mort →")}
              </div>
            </div>
          }
        />
      </main>
    );

  if (step === 4 && previous) {
    const v = verdictSentence(previous.diff, previous.stats, report.versions.current);
    return (
      <main className="screen" style={{ gap: 24 }}>
        {head(`Révélation 4 / 4 · N = ${r.n}`)}
        <h1 className="disp" style={{ fontSize: "clamp(30px, 3.4vw, 42px)", lineHeight: 1.05, fontWeight: 800 }}>
          Et par rapport à « {previous.test.title} » ?
        </h1>
        <div className="stack rise" style={{ gap: 28, maxWidth: 980 }}>
          <IntervalChart
            rows={[
              { label: previous.test.title, stats: previous.stats, current: false },
              { label: "Cette version", stats: report.versions.current, current: true },
            ]}
          />
        </div>
        <div className="row" style={{ marginTop: "auto", justifyContent: "space-between", gap: 16, alignItems: "flex-end" }}>
          <div className="stack rise" style={{ gap: 8, maxWidth: 760, animationDelay: "0.8s" }}>
            <p className="disp" style={{ fontSize: 28, fontWeight: 800, lineHeight: 1.15 }}>
              {v.title}
            </p>
            <p className="muted" style={{ fontSize: 17 }}>
              {v.detail}
            </p>
          </div>
          {nav("Le rapport complet →", `/tests/${test.id}/rapport?onglet=avant-apres`)}
        </div>
      </main>
    );
  }

  return (
    <main className="screen" style={{ position: "relative", overflow: "hidden", gap: 20 }}>
      {head(`Révélation 3 / ${total} · N = ${r.n}`)}
      <h1 className="disp" style={{ fontSize: "clamp(32px, 3.6vw, 44px)", lineHeight: 1.05, fontWeight: 800 }}>
        Se tromper en étant sûr de soi.
      </h1>
      <div style={{ flex: 1, display: "flex", gap: 48, flexWrap: "wrap", minHeight: 0 }}>
        <Matrix report={report} spotlight />
        <div style={{ flex: "1 1 340px", display: "flex", flexDirection: "column", gap: 22, minWidth: 0 }}>
          <BlindSpotSummary report={report} />
          <div className="row" style={{ marginTop: "auto", justifyContent: "flex-end" }}>
            {previous ? nav("Suivant : avant / après →") : nav("Pourquoi ? Le diagnostic IA →", `/tests/${test.id}/rapport?onglet=diagnostic`)}
          </div>
        </div>
      </div>
    </main>
  );
}
