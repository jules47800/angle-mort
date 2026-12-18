"use client";

import Link from "next/link";
import { Heatmap } from "@/components/heatmap";
import { Shot, ZoneBox } from "@/components/shot";
import type { ClientReport } from "@/lib/load";
import type { VersionStats } from "@/lib/load";
import { signed } from "@/lib/results";
import { seconds, type RateDiff } from "@/lib/stats";

/*
 * Avant / après (DEC-54). Une seule question : la nouvelle version fait-elle mieux ?
 * - La phrase de tête répond, et ne déclare un gagnant que si l'écart dépasse le bruit (DEC-55).
 * - Le graphique montre chaque taux AVEC sa marge : deux marges qui se chevauchent beaucoup = pas de gagnant.
 * - Encre seule (l'orange reste réservé à l'angle mort, DEC-25) : v1 = point creux, cette version = point plein.
 */

type Previous = NonNullable<ClientReport["versions"]["previous"]>;

export function verdictSentence(diff: RateDiff, before: VersionStats, after: VersionStats): { title: string; detail: string } {
  const move = `${before.rate} % → ${after.rate} %`;
  if (diff.verdict === "mieux")
    return {
      title: `Cette version fait mieux : ${move} (${signed(diff.diff)} points).`,
      detail: `Même au plus bas de la marge, le gain est d'au moins ${diff.low} point${diff.low > 1 ? "s" : ""}. L'écart dépasse le hasard.`,
    };
  if (diff.verdict === "moins-bien")
    return {
      title: `Cette version fait moins bien : ${move} (${signed(diff.diff)} points).`,
      detail: "L'écart dépasse le hasard : quelque chose a cassé. Compare les deux cartes ci-dessous avant de corriger.",
    };
  return {
    title: diff.needed == null ? `Jeu égal : ${move}.` : `Pas encore de gagnant : ${move} (${signed(diff.diff)} points).`,
    detail:
      `Avec ${before.n} et ${after.n} réponses, l'écart réel peut aller de ${signed(diff.low)} à ${signed(diff.high)} points. ` +
      (diff.needed == null
        ? "Les deux versions se valent sur ce critère ; regarde plutôt les « sûrs mais ratés »."
        : `Pour trancher un écart de cette taille, vise environ ${diff.needed} réponses par version.`),
  };
}

function IntervalChart({ rows }: { rows: { label: string; stats: VersionStats; current: boolean }[] }) {
  const ticks = [0, 25, 50, 75, 100];
  const describe = (r: (typeof rows)[number]) => `${r.label} : ${r.stats.rate} %, marge ${r.stats.ci.low} à ${r.stats.ci.high} %, ${r.stats.n} participants`;
  return (
    <figure className="stack" style={{ margin: 0, gap: 10 }}>
      <figcaption className="lab">Taux de réussite et sa marge à 95 %</figcaption>
      <div role="img" aria-label={rows.map(describe).join(" ; ")} className="stack" style={{ gap: 14 }}>
        {rows.map((r) => (
          <div key={r.label} title={describe(r)} style={{ display: "grid", gridTemplateColumns: "minmax(90px, 140px) 1fr 104px", alignItems: "center", gap: 12 }}>
            <span style={{ fontSize: 14, fontWeight: r.current ? 700 : 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.label}</span>
            <div style={{ position: "relative", height: 24 }}>
              {ticks.map((t) => (
                <div key={t} aria-hidden="true" style={{ position: "absolute", left: `${t}%`, top: 0, bottom: 0, borderLeft: "1px solid #E4E1DA" }} />
              ))}
              <div
                aria-hidden="true"
                style={{
                  position: "absolute",
                  left: `${r.stats.ci.low}%`,
                  width: `${Math.max(1, r.stats.ci.high - r.stats.ci.low)}%`,
                  top: 9,
                  height: 6,
                  borderRadius: 4,
                  background: r.current ? "#121212" : "#8A867E",
                }}
              />
              <div
                aria-hidden="true"
                style={{
                  position: "absolute",
                  left: `${r.stats.rate}%`,
                  top: 5,
                  width: 14,
                  height: 14,
                  transform: "translateX(-50%)",
                  borderRadius: "50%",
                  background: r.current ? "#121212" : "#F4F2ED",
                  border: r.current ? "2px solid #F4F2ED" : "2px solid #4A4844",
                  boxShadow: r.current ? "0 0 0 1px #121212" : "none",
                }}
              />
            </div>
            <span className="mono" style={{ fontSize: 13, textAlign: "right" }}>
              <strong>{r.stats.rate} %</strong> <span className="muted">{`${r.stats.ci.low}–${r.stats.ci.high}`}</span>
            </span>
          </div>
        ))}
        <div aria-hidden="true" style={{ display: "grid", gridTemplateColumns: "minmax(90px, 140px) 1fr 104px", gap: 12 }}>
          <span />
          <div style={{ position: "relative", height: 16 }}>
            {ticks.map((t) => (
              <span key={t} className="mono muted" style={{ position: "absolute", left: `${t}%`, transform: "translateX(-50%)", fontSize: 11 }}>
                {t}
              </span>
            ))}
          </div>
          <span />
        </div>
      </div>
    </figure>
  );
}

/** Évolution descriptive. Le temps n'a pas de « bon sens » : une erreur est souvent rapide, une hésitation lente. */
function change(before: number, after: number, unit: "pts" | "s"): string {
  const d = after - before;
  if (Math.abs(d) < (unit === "pts" ? 3 : 1000)) return "stable";
  if (unit === "s") return `${signed(Math.round(d / 100) / 10).replace(".", ",")} s · ${d < 0 ? "plus rapide" : "plus lent"}`;
  return `${signed(d)} pts · ${d < 0 ? "moins de pièges" : "plus de pièges"}`;
}

function VersionMap({ title, image, imageW, imageH, format, zones, points, n }: { title: string; image: string; imageW: number; imageH: number; format: "mobile" | "desktop"; zones: { x: number; y: number; w: number; h: number }[]; points: { x: number; y: number }[]; n: number }) {
  return (
    <figure className="stack" style={{ margin: 0, gap: 8, flex: "1 1 240px", minWidth: 0, alignItems: "center" }}>
      <Shot image={image} imageW={imageW} imageH={imageH} format={format} width={format === "mobile" ? 260 : "100%"} alt={`Carte des premiers clics : ${title}`}>
        <Heatmap points={points} />
        {zones.map((z, i) => (
          <ZoneBox key={i} rect={z} kind="correct" />
        ))}
      </Shot>
      <figcaption className="mono" style={{ fontSize: 12, textAlign: "center" }}>
        {title} · N = {n}
      </figcaption>
    </figure>
  );
}

export function CompareView({ report, previous }: { report: ClientReport; previous: Previous }) {
  const after = report.versions.current;
  const before = previous.stats;
  const { title, detail } = verdictSentence(previous.diff, before, after);
  const p = previous.test;
  return (
    <>
      <div className="stack" style={{ gap: 8 }}>
        <span className="lab">Avant / après · comparée à « {p.title} »</span>
        <h1 className="h1">{title}</h1>
        <p className="muted" style={{ fontSize: 16, maxWidth: 720 }}>
          {detail}
        </p>
      </div>

      <IntervalChart
        rows={[
          { label: p.title, stats: before, current: false },
          { label: "Cette version", stats: after, current: true },
        ]}
      />

      <div style={{ overflowX: "auto" }}>
        <table className="t" style={{ minWidth: 560 }}>
          <thead>
            <tr>
              <th scope="col">Indicateur</th>
              <th scope="col">{p.title}</th>
              <th scope="col">Cette version</th>
              <th scope="col">Évolution</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Réussite</th>
              <td className="num-cell">{before.rate} %</td>
              <td className="num-cell">{after.rate} %</td>
              <td className="num-cell" style={{ fontWeight: 700 }}>
                {signed(previous.diff.diff)} pts · {previous.diff.verdict === "incertain" ? "pas tranché" : previous.diff.verdict === "mieux" ? "mieux" : "moins bien"}
              </td>
            </tr>
            <tr>
              <th scope="row">Sûrs mais ratés</th>
              <td className="num-cell">{before.sureFailRate} %</td>
              <td className="num-cell">{after.sureFailRate} %</td>
              <td className="num-cell">{change(before.sureFailRate, after.sureFailRate, "pts")}</td>
            </tr>
            <tr>
              <th scope="row">Temps médian</th>
              <td className="num-cell">{seconds(before.medianMs)}</td>
              <td className="num-cell">{seconds(after.medianMs)}</td>
              <td className="num-cell">{before.medianMs != null && after.medianMs != null ? change(before.medianMs, after.medianMs, "s") : "—"}</td>
            </tr>
            <tr>
              <th scope="row">Participants</th>
              <td className="num-cell">{before.n}</td>
              <td className="num-cell">{after.n}</td>
              <td className="num-cell muted">—</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="muted" style={{ fontSize: 13, maxWidth: 720 }}>
        Seule la réussite est testée contre le hasard (marge à 95 %, méthode de Newcombe). Les autres lignes décrivent les deux échantillons, sans verdict
        statistique.
      </p>

      <div className="stack" style={{ gap: 10 }}>
        <span className="lab">Où les gens ont touché en premier</span>
        <div style={{ display: "flex", gap: 24, flexWrap: "wrap", alignItems: "flex-start" }}>
          {p.image && p.imageW && p.imageH && (
            <VersionMap title={p.title} image={p.image} imageW={p.imageW} imageH={p.imageH} format={p.format} zones={p.correctZones} points={previous.points} n={before.n} />
          )}
          {report.test.image && report.test.imageW && report.test.imageH && (
            <VersionMap
              title="Cette version"
              image={report.test.image}
              imageW={report.test.imageW}
              imageH={report.test.imageH}
              format={report.test.format}
              zones={report.test.correctZones}
              points={report.humans.map((h) => ({ x: h.x, y: h.y }))}
              n={after.n}
            />
          )}
        </div>
        <span className="muted" style={{ fontSize: 13 }}>Le cadre en pointillés marque la bonne réponse de chaque version.</span>
      </div>

      <Link href={`/tests/${p.id}/rapport`} className="btn2 sm no-print" style={{ alignSelf: "flex-start" }}>
        Ouvrir le rapport de « {p.title} »
      </Link>
    </>
  );
}

/** Rappel dans le résumé : une comparaison existe (vers la version précédente ou suivante). */
export function VersionsNote({ report, onCompare }: { report: ClientReport; onCompare: () => void }) {
  const { previous, later } = report.versions;
  if (!previous && !later.length) return null;
  return (
    <div className="callout no-print" role="note" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      {previous && (
        <span>
          Comparée à « {previous.test.title} » : <strong>{signed(previous.diff.diff)} points</strong>
          {previous.diff.verdict === "incertain" ? ", pas encore tranché" : previous.diff.verdict === "mieux" ? ", au-delà du hasard" : ", en recul net"}.{" "}
          <button className="linklike" onClick={onCompare}>
            Voir Avant / après
          </button>
        </span>
      )}
      {later.map((l) => (
        <span key={l.id}>
          Une version suivante a été testée : « {l.title} » fait <strong>{signed(l.diff.diff)} points</strong>.{" "}
          <Link href={`/tests/${l.id}/rapport?onglet=avant-apres`}>Voir la comparaison</Link>
        </span>
      ))}
    </div>
  );
}
