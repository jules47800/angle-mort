"use client";

import Link from "next/link";
import { useState } from "react";
import { euros, PLANS, quote, type PlanId } from "@/lib/pricing";

/*
 * Calculateur du coût total (Baymard B6 : 67 % des sites ne l'affichent pas). Affiché par défaut,
 * crédits IA compris ; forfaits et participants en boutons visibles, pas en liste déroulante (B1).
 */

const PARTICIPANTS = [50, 200, 1000];

export function Calculator() {
  const [plan, setPlan] = useState<PlanId>("pro");
  const [participants, setParticipants] = useState(50);
  const [tests, setTests] = useState(1);
  const [panel, setPanel] = useState(true);
  const [diagnostic, setDiagnostic] = useState(true);
  const q = quote({ plan, participants, tests, panel, diagnostic });

  return (
    <div className="split" style={{ gap: 48 }}>
      <div className="stack" style={{ flex: "1 1 480px", gap: 28 }}>
        <div className="stack" style={{ gap: 10 }}>
          <span className="lab" id="lab-forfait">
            Ton forfait
          </span>
          <div role="group" aria-labelledby="lab-forfait" className="choice-row">
            {(Object.keys(PLANS) as PlanId[]).map((id) => (
              <button key={id} className="choice" aria-pressed={plan === id} onClick={() => setPlan(id)}>
                {PLANS[id].name}
                <span className="mono" style={{ fontSize: 13, fontWeight: 500 }}>
                  {euros(PLANS[id].monthly)} / mois
                </span>
              </button>
            ))}
          </div>
          <span className="muted" style={{ fontSize: 14 }}>
            {PLANS[plan].pitch}
          </span>
        </div>
        <div className="stack" style={{ gap: 10 }}>
          <span className="lab" id="lab-participants">
            Participants par test
          </span>
          <div role="group" aria-labelledby="lab-participants" className="choice-row">
            {PARTICIPANTS.map((n) => (
              <button key={n} className="choice" aria-pressed={participants === n} onClick={() => setParticipants(n)}>
                {n.toLocaleString("fr-FR")}
              </button>
            ))}
          </div>
        </div>
        <div className="stack" style={{ gap: 10 }}>
          <label htmlFor="calc-tests" className="lab">
            Tests ce mois-ci
          </label>
          <div className="row" style={{ gap: 8 }}>
            <button className="btn2 icon-btn" aria-label="Un test de moins" onClick={() => setTests((t) => Math.max(1, t - 1))}>
              −
            </button>
            <input
              id="calc-tests"
              type="number"
              min={1}
              max={20}
              value={tests}
              onChange={(e) => setTests(Math.min(20, Math.max(1, Number(e.target.value) || 1)))}
              className="field mono"
              style={{ width: 64, height: 40, textAlign: "center", fontWeight: 700, padding: 0 }}
            />
            <button className="btn2 icon-btn" aria-label="Un test de plus" onClick={() => setTests((t) => Math.min(20, t + 1))}>
              +
            </button>
          </div>
        </div>
        <fieldset className="stack" style={{ gap: 10, border: 0, padding: 0, margin: 0 }}>
          <legend className="lab" style={{ marginBottom: 10 }}>
            Options IA
          </legend>
          <label className="row" style={{ gap: 10, flexWrap: "nowrap" }}>
            <input type="checkbox" checked={panel} onChange={(e) => setPanel(e.target.checked)} style={{ width: 20, height: 20, accentColor: "#121212" }} />
            Panel IA (6 personas × 5 passages) · {euros(2)} par test
          </label>
          <label className="row" style={{ gap: 10, flexWrap: "nowrap" }}>
            <input type="checkbox" checked={diagnostic} onChange={(e) => setDiagnostic(e.target.checked)} style={{ width: 20, height: 20, accentColor: "#121212" }} />
            Diagnostic IA après la révélation · {euros(1)} par test
          </label>
        </fieldset>
      </div>

      <aside aria-label="Coût total" style={{ flex: "1 1 420px" }}>
        <div className="card graph stack" style={{ padding: 26, borderWidth: 2, gap: 6, backgroundColor: "#F4F2ED" }} aria-live="polite">
          <span className="lab">Ton coût total, tout compris</span>
          {q.lines.map((l) => (
            <div key={l.label} className="calc-line mono">
              <span>{l.label.toUpperCase()}</span>
              <strong>{typeof l.amount === "number" ? euros(l.amount) : l.amount}</strong>
            </div>
          ))}
          <div className="stack" style={{ paddingTop: 14, gap: 4 }}>
            <span style={{ fontSize: 15 }}>
              {tests} test{tests > 1 ? "s" : ""} avec {participants.toLocaleString("fr-FR")} participants, ce mois-ci :
            </span>
            <span className="mono" style={{ fontSize: "clamp(52px, 7vw, 72px)", fontWeight: 700, lineHeight: 1, letterSpacing: "-.05em" }}>
              {euros(q.total)}
            </span>
            <span className="mono muted" style={{ fontSize: 14 }}>
              TTC · SOIT {euros(q.perParticipant).toUpperCase()} PAR PARTICIPANT
            </span>
          </div>
          {q.warning && (
            <p className="note" role="status" style={{ marginTop: 10 }}>
              {q.warning}{" "}
              <button className="linkish" onClick={() => setPlan("pro")}>
                Passer à Pro
              </button>
            </p>
          )}
          <Link className="btn" href="/tests" style={{ marginTop: 14, padding: "16px 22px" }}>
            Commencer avec {PLANS[plan].name}
          </Link>
          {/* Baymard B7 : conditions de résiliation à côté du bouton, pas cachées. */}
          <p style={{ marginTop: 8, fontSize: 14 }}>
            Sans engagement · résiliable en 2 clics · données supprimées sous 30 jours · <a href="#resiliation">Résiliation et remboursement</a>
          </p>
        </div>
      </aside>
    </div>
  );
}
