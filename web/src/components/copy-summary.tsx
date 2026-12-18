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
    `${report.journey ? "Au bout du parcours" : "Réussite"} : ${r.rate} % (${r.success} sur ${r.n}, marge ${ci.low} à ${ci.high} %)` +
      (r.bet != null && r.gap != null ? ` · pari ${r.bet} % (${signed(r.gap)} pts)` : "") +
      (r.panel ? ` · panel IA ${r.panel.rate} %` : ""),
    `Angle mort : ${blindSpotSentence(report)}`,
  ];
  // Parcours (DEC-61) : le chemin prévu et l'endroit où l'on décroche, en une ligne.
  const j = report.journey;
  if (j?.humans.expected) {
    const name = (id: string) => j.screens.find((x) => x.id === id)?.name ?? id;
    const stop = j.humans.stops[0];
    lines.push(`Parcours : ${j.humans.direct} par le chemin le plus court (${j.humans.expected.map(name).join(" → ")})${stop ? ` · arrêt le plus fréquent : ${name(stop.id)}` : ""}`);
  }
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
