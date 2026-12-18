"use client";

import { useState, useTransition } from "react";
import { describePersona, initialsOf } from "@/lib/persona-text";
import { createPersonaAction } from "../actions";

/*
 * Création d'un persona (DEC-47) : des curseurs de comportement, une description pour le modèle
 * rédigée à partir d'eux (retouchable), et un aperçu avant d'enregistrer.
 */

const SLIDERS = [
  { key: "aisance", label: "Aisance numérique", low: "peu à l'aise", high: "très à l'aise" },
  { key: "rythme", label: "Rythme", low: "attentif", high: "pressé" },
  { key: "vue", label: "Vue", low: "basse vision", high: "bonne vue" },
] as const;

export function PersonaForm() {
  const [name, setName] = useState("");
  const [traits, setTraits] = useState({ aisance: 50, rythme: 50, vue: 85 });
  const [tags, setTags] = useState("");
  const [behavior, setBehavior] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const tagList = tags
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 4);
  // Tant que le designer n'a pas retouché le texte, il suit les curseurs.
  const text = behavior ?? describePersona(traits, tagList);

  return (
    <form
      className="card stack"
      style={{ padding: 22, gap: 18, maxWidth: 760 }}
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          setError(null);
          const res = await createPersonaAction({ name, ...traits, tags: tagList, behavior: text });
          if (!res.ok) setError(res.error ?? "Création impossible");
          else {
            setDone(name);
            setName("");
            setTags("");
            setBehavior(null);
          }
        });
      }}
    >
      <h2 className="disp" style={{ fontSize: 22, fontWeight: 800 }}>
        Créer un persona
      </h2>
      <div className="stack">
        <label htmlFor="p-name" className="lab">
          Nom (une façon de faire)
        </label>
        <input id="p-name" className="field" placeholder="Ex. : Comparateur de prix" maxLength={30} value={name} onChange={(e) => setName(e.target.value)} required />
      </div>
      {SLIDERS.map((s) => (
        <div key={s.key} className="stack" style={{ gap: 6 }}>
          <label htmlFor={`p-${s.key}`} className="lab">
            {s.label} · {traits[s.key]}
          </label>
          <input
            id={`p-${s.key}`}
            type="range"
            min={0}
            max={100}
            step={5}
            value={traits[s.key]}
            onChange={(e) => setTraits((t) => ({ ...t, [s.key]: Number(e.target.value) }))}
            style={{ accentColor: "#121212" }}
            aria-valuetext={`${traits[s.key]} sur 100, de ${s.low} à ${s.high}`}
          />
          <div className="mono muted" style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
            <span>{s.low.toUpperCase()}</span>
            <span>{s.high.toUpperCase()}</span>
          </div>
        </div>
      ))}
      <div className="stack">
        <label htmlFor="p-tags" className="lab">
          Habitudes (séparées par des virgules)
        </label>
        <input id="p-tags" className="field" placeholder="Ex. : compare toujours trois offres, Android" value={tags} onChange={(e) => setTags(e.target.value)} />
      </div>
      <div className="stack">
        <label htmlFor="p-behavior" className="lab">
          Ce que le modèle reçoit
        </label>
        <textarea id="p-behavior" className="field" rows={4} maxLength={600} value={text} onChange={(e) => setBehavior(e.target.value)} />
        <span className="muted" style={{ fontSize: 13 }}>
          Rédigé à partir des curseurs. Retouche-le si tu veux, mais garde des comportements, pas des clichés d&apos;âge ou de genre (DEC-07).
          {behavior != null && (
            <>
              {" "}
              <button type="button" className="linkish" onClick={() => setBehavior(null)}>
                Revenir au texte des curseurs
              </button>
            </>
          )}
        </span>
      </div>
      <div className="row" style={{ gap: 12 }}>
        <div className="av" aria-hidden="true">
          {initialsOf(name || "??")}
        </div>
        <span className="muted" style={{ fontSize: 14 }}>
          Il passera tous tes prochains tests, avec les six personas de base.
        </span>
      </div>
      {error && (
        <p role="alert" className="callout">
          {error}
        </p>
      )}
      {done && (
        <p role="status" className="muted">
          « {done} » rejoint ton panel.
        </p>
      )}
      <button className="btn" style={{ alignSelf: "flex-start" }} disabled={pending || !name.trim()}>
        {pending ? "Création…" : "Créer ce persona"}
      </button>
    </form>
  );
}
