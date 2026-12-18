"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { DrawableShot } from "@/components/drawable-shot";
import { Lock } from "@/components/icons";
import { ZoneBox } from "@/components/shot";
import type { RiskZone, Test } from "@/lib/types";
import { sealBetAction, skipBetAction } from "../../../actions";

/*
 * Le pari (DEC-02) : un taux de réussite et 1 à 3 zones à risque, chacune avec sa raison.
 * Le pari est scellé avant le panel IA pour éviter l'ancrage (DEC-03).
 */
export function BetEditor({ test }: { test: Test }) {
  // Pas de valeur par défaut : un curseur pré-réglé serait lui-même une ancre.
  const [rate, setRate] = useState<number | null>(null);
  const [risks, setRisks] = useState<RiskZone[]>([]);
  const [drawing, setDrawing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const incomplete = risks.some((r) => !r.label.trim() || !r.reason.trim());
  const update = (i: number, patch: Partial<RiskZone>) => setRisks((all) => all.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  return (
    <main className="page split">
      <section className="main" aria-label="Maquette avec tes zones à risque">
        <div className="card graph stage">
          <DrawableShot
            image={test.image!}
            imageW={test.imageW!}
            imageH={test.imageH!}
            format={test.format}
            width={test.format === "mobile" ? 320 : "100%"}
            drawing={drawing}
            snapRects={test.pageElements}
            label="Maquette : dessine une zone où tu crains des erreurs"
            onDraw={(r, name) => {
              setRisks((all) => [...all, { x: r.x, y: r.y, w: r.w, h: r.h, label: name ? `« ${name.slice(0, 50)} »` : "", reason: "" }].slice(0, 3));
              setDrawing(false);
              setConfirming(false);
            }}
          >
            {test.correctZones.map((z, i) => (
              <ZoneBox key={`c${i}`} rect={z} kind="correct-faint" />
            ))}
            {risks.map((r, i) => (
              <ZoneBox key={`r${i}`} rect={r} kind="risk" tag={`R${i + 1}`} />
            ))}
          </DrawableShot>
        </div>
        <p className="muted" style={{ fontSize: 13 }}>
          Hachures : tes zones à risque. Pointillés fins : la bonne réponse, rappelée en discret.
        </p>
      </section>

      <section className="side" aria-label="Ton pari" style={{ gap: 24 }}>
        <div className="stack">
          <span className="lab">Étape 2 · Ton pari, facultatif</span>
          <h1 className="h1">Avant de voir qui que ce soit cliquer, parie.</h1>
          <p className="muted">
            Ton pari sera comparé au panel IA et aux vrais participants, et il nourrit ta « lucidité ». Tu peux aussi continuer sans parier : l&apos;angle mort se
            mesure quand même.
          </p>
        </div>

        <div className="stack" style={{ gap: 10 }}>
          <label htmlFor="taux" className="lab">
            {test.prototypeId ? "Combien iront au bout du parcours ?" : "Combien vont réussir du premier coup ?"}
          </label>
          <div className="row" style={{ gap: 14, flexWrap: "nowrap" }}>
            <input
              id="taux"
              type="range"
              min={0}
              max={100}
              value={rate ?? 50}
              className={rate == null ? "bet unset" : "bet"}
              onChange={(e) => setRate(Number(e.target.value))}
              onPointerDown={(e) => rate == null && setRate(Number(e.currentTarget.value))}
              style={{ flex: 1, ["--v" as string]: `${rate ?? 0}%` }}
            />
            <div className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
              <input
                type="number"
                aria-label="Taux de réussite parié, en pour cent"
                min={0}
                max={100}
                placeholder="—"
                value={rate ?? ""}
                onChange={(e) => setRate(e.target.value === "" ? null : Math.min(100, Math.max(0, Number(e.target.value) || 0)))}
                className="field mono"
                style={{ width: 76, textAlign: "right", fontSize: 18, fontWeight: 700 }}
              />
              <span className="mono" style={{ fontWeight: 700 }}>
                %
              </span>
            </div>
          </div>
        </div>

        <div className="stack" style={{ gap: 10 }}>
          <span className="lab">Où crains-tu des erreurs ? · {risks.length} / 3</span>
          {risks.map((r, i) => (
            <div key={i} className="card stack" style={{ padding: 14 }}>
              <div className="row" style={{ gap: 8, flexWrap: "nowrap" }}>
                <span className="chip ink">R{i + 1}</span>
                <label className="sr-only" htmlFor={`rl${i}`}>
                  Nom de la zone R{i + 1}
                </label>
                <input id={`rl${i}`} className="field" placeholder="Ex. : le prix « 19 € »" maxLength={60} value={r.label} onChange={(e) => update(i, { label: e.target.value })} style={{ padding: "8px 10px", fontWeight: 600 }} />
                <button className="btn2 sm" aria-label={`Retirer la zone R${i + 1}`} onClick={() => setRisks((all) => all.filter((_, j) => j !== i))}>
                  ✕
                </button>
              </div>
              <label htmlFor={`rr${i}`} className="muted" style={{ fontSize: 12 }}>
                Pourquoi ?
              </label>
              <input id={`rr${i}`} className="field" placeholder="Ex. : les gens vont croire que c'est le total." maxLength={140} value={r.reason} onChange={(e) => update(i, { reason: e.target.value })} />
            </div>
          ))}
          {risks.length < 3 && (
            <button className={`btn2 sm ${drawing ? "" : "dash thin"}`} style={{ alignSelf: "flex-start" }} aria-pressed={drawing} onClick={() => setDrawing((d) => !d)}>
              {drawing ? "Dessine la zone sur la maquette…" : `+ Ajouter une zone (${3 - risks.length} restante${3 - risks.length > 1 ? "s" : ""})`}
            </button>
          )}
          {risks.length === 0 && (
            <p className="muted" style={{ fontSize: 13 }}>
              Facultatif, mais c&apos;est là que tu apprends le plus : nommer ses doutes oblige à expliciter son modèle mental.
            </p>
          )}
        </div>

        <div className="card stack" style={{ padding: 18, gap: 12, borderWidth: 2 }}>
          <div className="row" style={{ gap: 10 }}>
            <Lock size={14} />
            <strong className="disp" style={{ fontSize: 18 }}>
              Sceller ton pari
            </strong>
          </div>
          <p style={{ fontSize: 14 }}>
            Une fois scellé, pas de retour, et tu ne verras le panel IA qu&apos;à la révélation. Un pari ne compte que si on ne peut plus tricher.
          </p>
          {error && (
            <p role="alert" className="callout" style={{ borderLeftColor: "#B23C00" }}>
              {error}
            </p>
          )}
          {!confirming ? (
            <div className="row">
              <Link href={`/tests/${test.id}/mission`} className="btn2">
                ← Retour
              </Link>
              <button className="btn" disabled={incomplete || rate == null} onClick={() => setConfirming(true)}>
                Sceller mon pari
              </button>
              {!test.sealedAt && (
                <button
                  className="btn2"
                  disabled={pending}
                  onClick={() =>
                    startTransition(async () => {
                      const res = await skipBetAction(test.id);
                      if (res && !res.ok) setError(res.error ?? "Impossible de continuer");
                    })
                  }
                >
                  Continuer sans parier
                </button>
              )}
            </div>
          ) : (
            <div className="stack" role="group" aria-label="Confirmation">
              <p style={{ fontSize: 14, fontWeight: 600 }}>
                {rate} % de réussite{risks.length ? `, ${risks.length} zone${risks.length > 1 ? "s" : ""} à risque` : ", aucune zone à risque"}. On scelle ?
              </p>
              <div className="row">
                <button className="btn2" onClick={() => setConfirming(false)}>
                  Pas encore
                </button>
                <button
                  className="btn"
                  autoFocus
                  disabled={pending}
                  onClick={() =>
                    startTransition(async () => {
                      const res = await sealBetAction(test.id, { rate: rate ?? 0, risks });
                      if (res && !res.ok) setError(res.error ?? "Impossible de sceller");
                    })
                  }
                >
                  {pending ? "Scellage…" : "Oui, je scelle"}
                </button>
              </div>
            </div>
          )}
          {(incomplete || rate == null) && (
            <p className="muted" style={{ fontSize: 13 }}>
              {rate == null ? "Choisis d'abord ton taux de réussite. " : ""}
              {incomplete ? "Donne un nom et une raison à chaque zone à risque." : ""}
            </p>
          )}
        </div>
      </section>
    </main>
  );
}
