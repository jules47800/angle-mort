"use client";

import { useState, useTransition } from "react";
import { usePoll, type TestStatus } from "@/lib/use-poll";
import { startAgentsAction } from "../../../actions";

/*
 * Compatibilité agents (DEC-37) : de vrais agents IA tentent la mission. Leurs résultats restent
 * cachés jusqu'à la révélation, comme le panel : le designer ne doit pas ajuster sa séance dessus.
 */
export function AgentControl({ testId, models, hasKey, initial }: { testId: string; models: string[]; hasKey: boolean; initial: { total: number; done: number } | null }) {
  const [launched, setLaunched] = useState(Boolean(initial));
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const status = usePoll<TestStatus>(`/api/tests/${testId}/status`, 1500, launched && (!initial || initial.done < initial.total));
  const progress = status?.agents ?? initial;

  return (
    <div className="card stack" style={{ padding: 18, gap: 14 }}>
      <span className="lab">Compatibilité agents</span>
      <p style={{ fontSize: 14 }}>
        De plus en plus de pages sont parcourues par des agents IA pour le compte d&apos;un humain. Est-ce qu&apos;ils accomplissent ta mission, ou est-ce qu&apos;ils
        tombent dans le même piège ?
      </p>
      <div className="row" style={{ gap: 6 }}>
        {models.map((m) => (
          <span key={m} className="chip">
            {m.split("/").pop()}
          </span>
        ))}
      </div>
      <p className="muted" style={{ fontSize: 13 }}>
        Ici, varier les modèles a du sens : chaque agent est un vrai type d&apos;utilisateur (Q-01). Un passage par modèle, quelques centimes.
      </p>
      {error && (
        <p role="alert" className="callout">
          {error}
        </p>
      )}
      {launched && progress ? (
        <div className="stack" style={{ gap: 6 }} aria-live="polite">
          <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={progress.total} aria-valuenow={progress.done} aria-label="Agents ayant répondu">
            <div style={{ width: `${(progress.done / progress.total) * 100}%` }} />
          </div>
          <span style={{ fontSize: 14 }}>
            {progress.done < progress.total
              ? `${progress.done} agent${progress.done > 1 ? "s" : ""} sur ${progress.total} ont répondu…`
              : "Les agents ont répondu. Leurs gestes restent scellés jusqu'à la révélation."}
          </span>
        </div>
      ) : (
        <button
          className="btn2"
          disabled={!hasKey || pending}
          onClick={() =>
            startTransition(async () => {
              setError(null);
              const res = await startAgentsAction(testId);
              if (res.ok) setLaunched(true);
              else setError(res.error ?? "Lancement impossible");
            })
          }
        >
          {pending ? "Lancement…" : "Lancer les agents"}
        </button>
      )}
    </div>
  );
}
