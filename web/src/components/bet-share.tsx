"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { sealAndShareAction } from "@/app/actions";

/*
 * Parier et partager, en un geste (DEC-61). Tout le reste a été pré-rempli par l'IA ; le pari, non :
 * c'est la seule donnée qui doit venir du designer, puisque c'est elle qu'on mesure.
 * Le curseur n'a pas de valeur de départ (un curseur pré-réglé serait une ancre, DEC-57).
 */
export function BetShare({ testId, blocked }: { testId: string; blocked?: string | null }) {
  const [rate, setRate] = useState<number | null>(null);
  const [panel, setPanel] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [link, setLink] = useState<{ code: string; url: string } | null>(null);
  const [pending, start] = useTransition();
  const id = `bet-${testId}`;

  if (link) return <ShareLink testId={testId} code={link.code} url={link.url} />;

  return (
    <div className="stack" style={{ gap: 10 }}>
      <label htmlFor={id} className="lab">
        Ton pari : combien iront au bout ?
      </label>
      <div className="row" style={{ gap: 14, flexWrap: "nowrap" }}>
        <input
          id={id}
          type="range"
          min={0}
          max={100}
          value={rate ?? 50}
          className={rate == null ? "bet unset" : "bet"}
          disabled={Boolean(blocked) || pending}
          onChange={(e) => setRate(Number(e.target.value))}
          onPointerDown={(e) => rate == null && setRate(Number(e.currentTarget.value))}
          style={{ flex: 1, ["--v" as string]: `${rate ?? 0}%` }}
          aria-valuetext={rate == null ? "Pas encore parié" : `${rate} %`}
        />
        <span className="mono" style={{ fontSize: 22, fontWeight: 700, minWidth: 64, textAlign: "right" }} aria-hidden="true">
          {rate == null ? "— %" : `${rate} %`}
        </span>
      </div>
      <label className="row" style={{ gap: 8, flexWrap: "nowrap", fontSize: 14 }}>
        <input type="checkbox" checked={panel} onChange={(e) => setPanel(e.target.checked)} style={{ width: 18, height: 18, accentColor: "#121212" }} />
        Lancer aussi le panel IA (personas qui font le parcours avant les humains)
      </label>
      {blocked ? (
        <p className="note" style={{ fontSize: 13 }}>
          {blocked}
        </p>
      ) : (
        error && (
          <p role="alert" className="muted" style={{ fontSize: 13 }}>
            {error}
          </p>
        )
      )}
      <button
        type="button"
        className="btn"
        style={{ alignSelf: "flex-start" }}
        disabled={rate == null || Boolean(blocked) || pending}
        onClick={() =>
          start(async () => {
            setError(null);
            const res = await sealAndShareAction(testId, rate!, panel);
            if (res.ok) setLink({ code: res.code, url: res.url });
            else setError(res.error);
          })
        }
      >
        {pending ? "Scellé…" : "Sceller le pari et créer le lien"}
      </button>
      {rate == null && !blocked && (
        <span className="muted" style={{ fontSize: 12 }}>
          Déplace le curseur : sans pari, pas de lien. C&apos;est l&apos;écart entre ton pari et le réel qu&apos;Angle mort mesure.
        </span>
      )}
    </div>
  );
}

/** Le lien d'un test scellé, prêt à copier. Affiché tant que la séance est ouverte (DEC-61). */
export function ShareLink({ testId, code, url }: { testId: string; code: string; url: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="stack" style={{ gap: 8 }} role="status">
      <span className="lab">Lien à partager · pari scellé</span>
      <div className="row" style={{ gap: 8, flexWrap: "nowrap" }}>
        <input className="field mono" readOnly value={url} aria-label="Lien à partager" style={{ fontSize: 13, minWidth: 0 }} onFocus={(e) => e.currentTarget.select()} />
        <button
          type="button"
          className="btn sm"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(url);
              setCopied(true);
            } catch {
              setCopied(false);
            }
          }}
        >
          {copied ? "Copié" : "Copier"}
        </button>
      </div>
      <span className="muted" style={{ fontSize: 13 }}>
        Code {code}. Envoie-le tel quel : les participants n&apos;ont rien à installer.{" "}
        <Link href={`/tests/${testId}/diffusion?lien=${code}`} style={{ fontWeight: 600 }}>
          Suivre les réponses →
        </Link>
      </span>
    </div>
  );
}
