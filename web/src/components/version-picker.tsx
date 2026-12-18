"use client";

import { useState, useTransition } from "react";
import { setPreviousVersionAction } from "@/app/actions";

export type VersionOption = { id: string; title: string; revealed: boolean };

/**
 * « Version précédente » (DEC-54) : relier une v2 à sa v1 pour obtenir l'onglet Avant / après.
 * Un menu natif plutôt qu'un composant maison : clavier, lecteur d'écran et mobile marchent d'office.
 * L'enregistrement est immédiat, avec un message d'état annoncé (WCAG 4.1.3).
 */
export function VersionPicker({ testId, value, options, help }: { testId: string; value: string | null; options: VersionOption[]; help?: string }) {
  const [current, setCurrent] = useState(value ?? "");
  const [status, setStatus] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const id = `prev-${testId}`;
  return (
    <div className="stack" style={{ gap: 6 }}>
      <label className="lab" htmlFor={id}>
        Version précédente
      </label>
      <select
        id={id}
        className="field"
        value={current}
        disabled={pending}
        aria-describedby={`${id}-help`}
        onChange={(e) => {
          const next = e.target.value;
          const before = current;
          setCurrent(next);
          start(async () => {
            const res = await setPreviousVersionAction(testId, next || null);
            if (res.ok) setStatus(next ? "Lien enregistré." : "Lien retiré.");
            else {
              setCurrent(before);
              setStatus(res.error ?? "Enregistrement impossible.");
            }
          });
        }}
      >
        <option value="">Aucune : c&apos;est une première version</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.title}
            {o.revealed ? "" : " (pas encore révélé)"}
          </option>
        ))}
      </select>
      <span id={`${id}-help`} className="muted" style={{ fontSize: 13 }}>
        {help ?? "Relie ce test à la version qu'il corrige : une fois les deux révélés, le rapport dira si la nouvelle fait vraiment mieux."}
      </span>
      <span role="status" aria-live="polite" className="muted" style={{ fontSize: 13, minHeight: 18 }}>
        {status}
      </span>
    </div>
  );
}
