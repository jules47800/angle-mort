"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { usePoll, type TestStatus } from "@/lib/use-poll";
import { startPanelAction } from "../../../actions";

type RunState = NonNullable<TestStatus["panel"]>;

const euros = (n: number) => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 2 });

export function PanelControl({
  testId,
  model,
  hasKey,
  initial,
  estimates,
  personaCount,
}: {
  testId: string;
  model: string;
  hasKey: boolean;
  initial: RunState | null;
  estimates: { total: number; euros: number; seconds: number }[];
  personaCount: number;
}) {
  const [passes, setPasses] = useState(5);
  const [error, setError] = useState<string | null>(null);
  const [launched, setLaunched] = useState(Boolean(initial));
  const [pending, startTransition] = useTransition();
  const status = usePoll<TestStatus>(`/api/tests/${testId}/status`, 1200, launched && initial?.status !== "done");
  const run: RunState | null = status?.panel ?? initial;
  const est = estimates[passes - 1];

  if (run && launched) {
    const finished = run.status !== "running";
    const ok = run.done;
    return (
      <div className="card stack" style={{ padding: 18, gap: 14 }} aria-live="polite">
        <span className="lab">{finished ? (run.status === "error" ? "Panel interrompu" : "Panel terminé") : "Le panel passe ton test…"}</span>
        <div className="mono" style={{ fontSize: 40, fontWeight: 700, lineHeight: 1 }}>
          {ok}
          <span className="muted" style={{ fontWeight: 400 }}>
            /{run.total}
          </span>
        </div>
        <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={run.total} aria-valuenow={ok + run.failed} aria-label="Réponses du panel">
          <div style={{ width: `${((ok + run.failed) / run.total) * 100}%` }} />
        </div>
        <p style={{ fontSize: 14 }}>
          {finished
            ? run.status === "error"
              ? "Aucune réponse n'a pu être obtenue."
              : `${ok} réponses simulées, scellées jusqu'à la révélation.`
            : "Tu ne verras pas leurs clics : ils restent cachés, comme ton pari."}
          {run.failed > 0 && ` ${run.failed} passage${run.failed > 1 ? "s" : ""} en échec.`}
        </p>
        {run.error && (finished || run.failed > 0) && (
          <details className="muted" style={{ fontSize: 12 }}>
            <summary>Détail de l&apos;erreur</summary>
            <span className="mono">{run.error}</span>
          </details>
        )}
        <Link href={`/tests/${testId}/diffusion`} className="btn">
          Suivant : diffusion →
        </Link>
        {!finished && (
          <span className="muted" style={{ fontSize: 13 }}>
            Tu peux déjà ouvrir la séance : le panel finira en coulisse.
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="card stack" style={{ padding: 18, gap: 16 }}>
      <div className="stack">
        <label htmlFor="passages" className="lab">
          Passages par persona
        </label>
        <div className="row" style={{ gap: 8 }}>
          <button className="btn2 icon-btn" aria-label="Un passage de moins" onClick={() => setPasses((p) => Math.max(1, p - 1))}>
            −
          </button>
          <input
            id="passages"
            type="number"
            min={1}
            max={10}
            value={passes}
            onChange={(e) => setPasses(Math.min(10, Math.max(1, Number(e.target.value) || 1)))}
            className="field mono"
            style={{ width: 56, height: 40, textAlign: "center", fontWeight: 700, padding: 0 }}
          />
          <button className="btn2 icon-btn" aria-label="Un passage de plus" onClick={() => setPasses((p) => Math.min(10, p + 1))}>
            +
          </button>
        </div>
        <p className="muted" style={{ fontSize: 13 }}>
          Une IA ne répond pas toujours pareil : plusieurs passages donnent une tendance, pas un coup de chance.
        </p>
      </div>
      <div className="stack">
        <span className="lab">Modèle (OpenRouter)</span>
        <span className="mono" style={{ fontSize: 13 }}>
          {model}
        </span>
        <p className="muted" style={{ fontSize: 13 }}>
          Un seul modèle pour tout le panel : varier les modèles ne simule pas des humains différents (Q-01). Ce sont les personas qui varient.
        </p>
      </div>
      <div className="stack" style={{ borderTop: "1px solid #D9D6CF", paddingTop: 14, gap: 6 }}>
        <span className="lab">Avant de lancer</span>
        <div style={{ fontSize: 14 }}>
          {personaCount} personas × {passes} passage{passes > 1 ? "s" : ""} = <strong className="mono">{est.total} réponses</strong>
        </div>
        <div style={{ fontSize: 14 }}>
          Coût estimé : <strong className="mono">≈ {euros(est.euros)}</strong> · environ {est.seconds < 60 ? `${est.seconds} s` : `${Math.round(est.seconds / 60)} min`}
        </div>
      </div>
      {error && (
        <p role="alert" className="callout" style={{ borderLeftColor: "#B23C00" }}>
          {error}
        </p>
      )}
      <button
        className="btn"
        disabled={pending || !hasKey}
        onClick={() =>
          startTransition(async () => {
            setError(null);
            const res = await startPanelAction(testId, passes);
            if (!res.ok) setError(res.error ?? "Lancement impossible");
            else setLaunched(true);
          })
        }
      >
        {pending ? "Lancement…" : "Lancer le panel"}
      </button>
      {!hasKey && (
        <p className="muted" style={{ fontSize: 13 }}>
          Pas de clé OpenRouter : ajoute <code>OPENROUTER_API_KEY</code> dans <code>web/.env.local</code> et relance le serveur.
        </p>
      )}
      <Link href={`/tests/${testId}/diffusion`} className="muted" style={{ fontSize: 13 }}>
        Passer : tester sans panel IA
      </Link>
    </div>
  );
}
