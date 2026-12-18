"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { placeBetAction, shareAction } from "@/app/actions";

/*
 * Partager en un geste (DEC-61, DEC-64). Tout est pré-rempli par l'IA ; le lien se crée d'un clic.
 * Le pari devient facultatif : replié par défaut (divulgation progressive), il reste possible jusqu'à
 * la révélation, puisque rien n'est visible avant. Le curseur n'a pas de valeur de départ (pas d'ancre, DEC-57).
 */

function BetSlider({ id, rate, setRate, disabled }: { id: string; rate: number | null; setRate: (n: number) => void; disabled?: boolean }) {
  return (
    <div className="row" style={{ gap: 14, flexWrap: "nowrap" }}>
      <input
        id={id}
        type="range"
        min={0}
        max={100}
        value={rate ?? 50}
        className={rate == null ? "bet unset" : "bet"}
        disabled={disabled}
        onChange={(e) => setRate(Number(e.target.value))}
        onPointerDown={(e) => rate == null && setRate(Number(e.currentTarget.value))}
        style={{ flex: 1, ["--v" as string]: `${rate ?? 0}%` }}
        aria-valuetext={rate == null ? "Pas de pari" : `${rate} %`}
      />
      <span className="mono" style={{ fontSize: 20, fontWeight: 700, minWidth: 64, textAlign: "right" }} aria-hidden="true">
        {rate == null ? "— %" : `${rate} %`}
      </span>
    </div>
  );
}

/** Brouillon : créer le lien de partage, avec un pari facultatif. */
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
      <label className="row" style={{ gap: 8, flexWrap: "nowrap", fontSize: 14 }}>
        <input type="checkbox" checked={panel} onChange={(e) => setPanel(e.target.checked)} style={{ width: 18, height: 18, accentColor: "#121212" }} />
        Lancer aussi le panel IA (personas qui font le parcours avant les humains)
      </label>
      <details className="privacy">
        <summary>Ajouter ton pari (facultatif)</summary>
        <div className="stack" style={{ gap: 6, marginTop: 8 }}>
          <label htmlFor={id} className="muted" style={{ fontSize: 13 }}>
            Combien iront au bout ? Ton pari sera comparé au réel à la révélation (ta « lucidité »).
          </label>
          <BetSlider id={id} rate={rate} setRate={setRate} disabled={Boolean(blocked) || pending} />
        </div>
      </details>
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
        disabled={Boolean(blocked) || pending}
        onClick={() =>
          start(async () => {
            setError(null);
            const res = await shareAction(testId, rate, panel);
            if (res.ok) setLink({ code: res.code, url: res.url });
            else setError(res.error);
          })
        }
      >
        {pending ? "Création…" : rate == null ? "Créer le lien de partage" : "Sceller le pari et créer le lien"}
      </button>
    </div>
  );
}

/** Test partagé sans pari : on peut encore parier jusqu'à la révélation (DEC-64). */
export function LateBet({ testId }: { testId: string }) {
  const [rate, setRate] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  const id = `late-${testId}`;
  if (done)
    return (
      <p className="mono" role="status" style={{ fontSize: 13 }}>
        Pari scellé : {rate} %
      </p>
    );
  return (
    <details className="privacy">
      <summary>Ajouter ton pari (facultatif, jusqu&apos;à la révélation)</summary>
      <div className="stack" style={{ gap: 8, marginTop: 8 }}>
        <label htmlFor={id} className="muted" style={{ fontSize: 13 }}>
          Les réponses restent cachées jusqu&apos;à la révélation : tu paries sans rien voir.
        </label>
        <BetSlider id={id} rate={rate} setRate={setRate} disabled={pending} />
        {error && (
          <p role="alert" className="muted" style={{ fontSize: 13 }}>
            {error}
          </p>
        )}
        <button
          type="button"
          className="btn2 sm"
          style={{ alignSelf: "flex-start" }}
          disabled={rate == null || pending}
          onClick={() =>
            start(async () => {
              const res = await placeBetAction(testId, rate!);
              if (res.ok) setDone(true);
              else setError(res.error ?? "Pari non enregistré");
            })
          }
        >
          {pending ? "Scellé…" : "Sceller mon pari"}
        </button>
      </div>
    </details>
  );
}

/** Le lien d'un test partagé, prêt à copier. Affiché tant que la séance est ouverte (DEC-61). */
export function ShareLink({ testId, code, url }: { testId: string; code: string; url: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="stack" style={{ gap: 8 }} role="status">
      <span className="lab">Lien à partager</span>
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
