"use client";

import Link from "next/link";
import { useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { BetShare, LateBet, ShareLink } from "@/components/bet-share";
import { StateChip } from "@/components/chrome";
import { ProtoPlayer, type PlayerScreen } from "@/components/proto-player";
import { graphOf, shortestPath } from "@/lib/prototype";
import type { Format, StudioSourceType, Test, TestState } from "@/lib/types";
import { usePoll } from "@/lib/use-poll";
import { deletePrototypeAction, newTestOnPrototypeAction } from "../../../actions";

export type RunTest = {
  id: string;
  title: string;
  mission: string;
  start: string | null;
  goals: string[];
  notes: Test["aiNotes"];
  state: TestState;
  bet: number | null;
  link: { code: string; url: string } | null;
};

type Proto = {
  id: string;
  title: string;
  format: Format;
  sourceType: StudioSourceType;
  sourceRef: string;
  status: "running" | "done" | "error";
  progress: string;
  error: string | null;
  warnings: string[];
  cost: number;
  html: string;
  screens: PlayerScreen[];
};

const STEPS = ["Lecture de la source", "Choix des écrans et des parcours", "Recréation des écrans", "Rendu des écrans", "Préparation des tests"];
const SOURCE_LABEL: Record<StudioSourceType, string> = { github: "Dépôt GitHub", url: "Page web", code: "Code collé", images: "Captures", files: "Projet local (MCP)" };
const euros = (usd: number) => `${(usd * 0.92).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;

export function StudioRun({ proto, tests, note }: { proto: Proto; tests: RunTest[]; note: string | null }) {
  const router = useRouter();
  const live = usePoll<{ status: Proto["status"]; progress: string; error: string | null }>(`/api/tests/studio/${proto.id}`, 2500, proto.status === "running");
  const status = live?.status ?? proto.status;
  const progress = live?.progress ?? proto.progress;

  // Fin de l'analyse : on recharge la page serveur, qui porte le prototype et les tests.
  useEffect(() => {
    if (proto.status === "running" && live && live.status !== "running") router.refresh();
  }, [live, proto.status, router]);

  const head = (
    <div className="stack" style={{ gap: 6 }}>
      <span className="lab">
        Studio IA · {SOURCE_LABEL[proto.sourceType]} · {proto.format === "mobile" ? "Téléphone" : "Ordinateur"}
      </span>
      <h1 className="h1" style={{ overflowWrap: "anywhere" }}>
        {proto.title}
      </h1>
      <span className="muted mono" style={{ fontSize: 12, overflowWrap: "anywhere" }}>
        {proto.sourceRef}
      </span>
    </div>
  );

  if (status === "running") {
    const index = Math.max(0, STEPS.findIndex((s) => progress.startsWith(s)));
    return (
      <main className="page" style={{ display: "flex", flexDirection: "column", gap: 28, maxWidth: 820 }}>
        {head}
        <ol className="stack" style={{ gap: 14, listStyle: "none", padding: 0, margin: 0 }} aria-label="Étapes de l'analyse">
          {STEPS.map((s, i) => (
            <li key={s} className="row" style={{ gap: 12, flexWrap: "nowrap", alignItems: "center" }} aria-current={i === index ? "step" : undefined}>
              <span className={`num${i === index ? " on" : ""}`} aria-hidden="true" style={{ flex: "none" }}>
                {i < index ? "✓" : i + 1}
              </span>
              <span style={{ fontSize: 17, fontWeight: i === index ? 700 : 500, color: i > index ? "#8A867E" : undefined }}>
                {i === index ? progress : s}
                {i === index && <span className="sr-only"> (en cours)</span>}
              </span>
              {i === index && <span className="dot live-dot" aria-hidden="true" />}
            </li>
          ))}
        </ol>
        <p role="status" aria-live="polite" className="muted" style={{ fontSize: 14 }}>
          {progress}. Tu peux quitter cette page : l&apos;analyse continue, et elle t&apos;attend dans le studio.
        </p>
      </main>
    );
  }

  if (status === "error")
    return (
      <main className="page" style={{ display: "flex", flexDirection: "column", gap: 20, maxWidth: 820 }}>
        {head}
        <p role="alert" className="callout" style={{ borderLeftColor: "#B23C00" }}>
          <strong>L&apos;analyse a échoué.</strong> {live?.error ?? proto.error}
        </p>
        <div className="row">
          <Link className="btn" href="/tests/studio">
            Relancer depuis le studio
          </Link>
          <form action={deletePrototypeAction.bind(null, proto.id)}>
            <button className="btn2">Supprimer cette analyse</button>
          </form>
        </div>
      </main>
    );

  return <Result proto={proto} tests={tests} note={note} head={head} />;
}

function Result({ proto, tests, note, head }: { proto: Proto; tests: RunTest[]; note: string | null; head: React.ReactNode }) {
  const graph = useMemo(() => graphOf(proto.html), [proto.html]);
  const names = new Map(proto.screens.map((s) => [s.id, s.name]));
  const imagined = proto.screens.filter((s) => s.origin === "imagine").length;
  const drafts = tests.filter((t) => t.state === "brouillon").length;
  return (
    <main className="page" style={{ display: "flex", flexDirection: "column", gap: 28 }}>
      <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-end", gap: 16 }}>
        {head}
        <span className="mono muted" style={{ fontSize: 12 }}>
          {proto.screens.length} écran{proto.screens.length > 1 ? "s" : ""}
          {imagined ? ` dont ${imagined} imaginé${imagined > 1 ? "s" : ""}` : ""} · {tests.length} test{tests.length > 1 ? "s" : ""} · {euros(proto.cost)} de crédits IA
        </span>
      </div>
      {note && (
        <p className="callout" role="status">
          {note}
        </p>
      )}
      {proto.warnings.length > 0 && (
        <div className="callout" role="note">
          <strong>À vérifier</strong>
          <ul style={{ margin: "6px 0 0", paddingLeft: 18, display: "flex", flexDirection: "column", gap: 4 }}>
            {proto.warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      <div style={{ display: "flex", gap: 32, flexWrap: "wrap", alignItems: "flex-start" }}>
        <section aria-label="Prototype recréé" style={{ flex: proto.format === "mobile" ? "0 1 420px" : "1 1 560px", minWidth: 0 }} className="stack">
          <ProtoPlayer html={proto.html} format={proto.format} screens={proto.screens} />
        </section>

        {/* Sur téléphone, les tests (parier, partager) passent avant l'aperçu, qui fait 700 px de haut. */}
        <section aria-labelledby="tests-title" className="stack studio-tests" style={{ flex: "1 1 420px", minWidth: 0, gap: 16 }}>
          <div className="stack" style={{ gap: 4 }}>
            <h2 id="tests-title" className="disp" style={{ fontSize: 24, fontWeight: 800 }}>
              {tests.length} test{tests.length > 1 ? "s" : ""} prêt{tests.length > 1 ? "s" : ""}
            </h2>
            <p className="muted" style={{ fontSize: 14 }}>
              {drafts
                ? "Mission, départ, arrivée et rappel sont pré-remplis. Relis si tu veux, puis crée le lien."
                : "Les liens sont prêts : copie-les et envoie-les. Les réponses restent cachées jusqu'à la révélation."}
            </p>
          </div>
          {tests.map((t, i) => {
            const path = t.start ? shortestPath(graph, t.start, t.goals) : null;
            return (
              <article key={t.id} className="card stack" style={{ padding: 18, gap: 12 }} aria-labelledby={`t-${t.id}`}>
                <div className="row" style={{ justifyContent: "space-between", gap: 8, alignItems: "baseline" }}>
                  <h3 id={`t-${t.id}`} className="disp" style={{ fontSize: 19, fontWeight: 700 }}>
                    <span className="mono muted" style={{ fontSize: 13, marginRight: 8 }}>
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    {t.title}
                  </h3>
                  <StateChip state={t.state} />
                </div>
                <p style={{ fontSize: 16, fontWeight: 600 }}>« {t.mission} »</p>
                <p className="mono" style={{ fontSize: 12 }}>
                  {path
                    ? `${path.map((s) => names.get(s) ?? s).join(" → ")} · ${path.length - 1} clic${path.length > 2 ? "s" : ""} au plus court`
                    : `${names.get(t.start ?? "") ?? "?"} → ${t.goals.map((g) => names.get(g) ?? g).join(" ou ") || "?"} · aucun chemin pour l'instant`}
                </p>
                {t.notes && (
                  <p className="muted" style={{ fontSize: 13 }}>
                    <strong style={{ color: "#121212" }}>Risque repéré par l&apos;IA :</strong> {t.notes.risque}
                  </p>
                )}
                {t.state === "brouillon" ? (
                  <>
                    <BetShare testId={t.id} blocked={path ? null : "Aucun chemin ne mène à l'arrivée : ouvre l'éditeur pour relier un élément."} />
                    <Link href={`/tests/${t.id}/mission`} style={{ fontSize: 13, fontWeight: 600, alignSelf: "flex-start" }}>
                      Modifier la mission ou le parcours
                    </Link>
                  </>
                ) : t.link ? (
                  <>
                    <ShareLink testId={t.id} code={t.link.code} url={t.link.url} />
                    {t.bet != null ? <span className="mono" style={{ fontSize: 13 }}>Ton pari : {t.bet} % iront au bout</span> : <LateBet testId={t.id} />}
                  </>
                ) : (
                  <div className="row" style={{ gap: 12, fontSize: 14 }}>
                    {t.bet != null && <span className="mono">Ton pari : {t.bet} %</span>}
                    <Link href={t.state === "revele" ? `/tests/${t.id}/rapport` : `/tests/${t.id}/diffusion`} style={{ fontWeight: 600 }}>
                      {t.state === "revele" ? "Voir le rapport →" : "Diffuser ou révéler →"}
                    </Link>
                  </div>
                )}
              </article>
            );
          })}
          <div className="row" style={{ gap: 12 }}>
            <form action={newTestOnPrototypeAction.bind(null, proto.id)}>
              <button className="btn2 sm">+ Écrire un autre test sur ce prototype</button>
            </form>
            <form action={deletePrototypeAction.bind(null, proto.id)}>
              <button className="btn2 sm thin" style={{ borderColor: "transparent", textDecoration: "underline" }}>
                Supprimer cette analyse
              </button>
            </form>
          </div>
        </section>
      </div>
    </main>
  );
}
