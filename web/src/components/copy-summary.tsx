"use client";

import { useState } from "react";
import { blindSpotSentence } from "@/components/reveal-parts";
import { verdictSentence } from "@/components/compare-view";
import type { ClientReport } from "@/lib/load";
import { signed } from "@/lib/results";
import { wilsonPct } from "@/lib/stats";

/** Résumé en texte brut, prêt à coller dans Slack, Teams ou un mail (DEC-59). Chiffres, marge, angle mort, piste. */
export function summaryText(report: ClientReport): string {
  const r = report.results;
  const ci = wilsonPct(r.success, r.n);
  const lines = [
    `Angle mort · « ${report.test.title} »${report.test.demo ? " (données fictives)" : ""}`,
    `Mission : ${report.test.mission}`,
    `Réussite : ${r.rate} % (${r.success} sur ${r.n}, marge ${ci.low} à ${ci.high} %)` +
      (r.bet != null && r.gap != null ? ` · pari ${r.bet} % (${signed(r.gap)} pts)` : "") +
      (r.panel ? ` · panel IA ${r.panel.rate} %` : ""),
    `Angle mort : ${blindSpotSentence(report)}`,
  ];
  const prev = report.versions.previous;
  if (prev) lines.push(`Avant / après : ${verdictSentence(prev.diff, prev.stats, report.versions.current).title}`);
  const top = report.diagnostic?.hypotheses?.find((h) => h.feedback !== "pas_convaincu");
  if (top) lines.push(`Piste : ${top.correctif}`);
  return lines.join("\n");
}

export function CopySummary({ report }: { report: ClientReport }) {
  const [status, setStatus] = useState("");
  return (
    <>
      <button
        className="btn2 sm"
        style={{ alignSelf: "center" }}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(summaryText(report));
            setStatus("Résumé copié");
          } catch {
            setStatus("Copie refusée par le navigateur");
          }
          setTimeout(() => setStatus(""), 2500);
        }}
      >
        {status || "Copier le résumé"}
      </button>
      <span className="sr-only" role="status" aria-live="polite">
        {status}
      </span>
    </>
  );
}
