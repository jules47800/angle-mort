"use client";

import { Heatmap } from "@/components/heatmap";
import { Shot } from "@/components/shot";
import type { ClientReport } from "@/lib/load";
import { pct } from "@/lib/results";

/*
 * Onglet « Parcours » du rapport (DEC-61). Quatre questions, dans l'ordre où un designer se les pose :
 * 1. Combien sont allés au bout, et par le chemin prévu ? (barre empilée : direct, détour, échec)
 * 2. Où le chemin prévu perd-il du monde ? (entonnoir, étape par étape)
 * 3. Où s'arrêtent ceux qui échouent, et qui croyait avoir réussi ? (l'angle mort, seul usage de l'orange)
 * 4. Qu'ont-ils touché sur chaque écran ? (cartes de chaleur en petits multiples, mêmes couleurs que la carte du premier clic)
 * Encre et gris seulement ; chaque valeur est écrite à côté de sa barre, et un tableau reprend les chemins.
 */

type Journey = NonNullable<ClientReport["journey"]>;

export function journeySentence(j: Journey): string {
  const h = j.humans;
  const ok = h.direct + h.indirect;
  if (!h.n) return "Personne n'a encore fait le parcours.";
  if (!ok) return `Aucun des ${h.n} participants n'est allé au bout.`;
  return `${ok} sur ${h.n} sont allés au bout${h.expected ? `, dont ${h.direct} par le chemin le plus court` : ""}.`;
}

function OutcomeBar({ j }: { j: Journey }) {
  const h = j.humans;
  const parts = [
    { key: "direct", label: "Au bout, chemin le plus court", n: h.direct, style: { background: "#121212" } },
    { key: "detour", label: "Au bout, avec des détours", n: h.indirect, style: { background: "#8A867E" } },
    { key: "echec", label: "Pas au bout", n: h.failed, style: { background: "#FFFFFF", boxShadow: "inset 0 0 0 1px #121212" } },
  ];
  return (
    <figure className="stack" style={{ margin: 0, gap: 10 }}>
      <figcaption className="lab">Issue des {h.n} parcours</figcaption>
      <div
        role="img"
        aria-label={parts.map((p) => `${p.label} : ${p.n} (${pct(p.n, h.n)} %)`).join(" ; ")}
        style={{ display: "flex", gap: 2, height: 28, borderRadius: 4, overflow: "hidden", background: "#F4F2ED" }}
      >
        {parts
          .filter((p) => p.n > 0)
          .map((p) => (
            <div key={p.key} title={`${p.label} : ${p.n}`} style={{ flex: p.n, borderRadius: 4, ...p.style }} />
          ))}
      </div>
      <div className="row" style={{ gap: 20, fontSize: 14 }} aria-hidden="true">
        {parts.map((p) => (
          <span key={p.key} className="row" style={{ gap: 8, flexWrap: "nowrap" }}>
            <span style={{ width: 14, height: 14, borderRadius: 3, flex: "none", ...p.style }} />
            {p.label} · <strong className="mono">{pct(p.n, h.n)} %</strong> <span className="muted mono">({p.n})</span>
          </span>
        ))}
      </div>
    </figure>
  );
}

function Funnel({ j, names }: { j: Journey; names: Map<string, string> }) {
  const h = j.humans;
  if (!h.expected) return <p className="note">Aucun chemin ne mène du départ à l&apos;arrivée dans ce prototype : l&apos;entonnoir ne peut pas être tracé.</p>;
  return (
    <figure className="stack" style={{ margin: 0, gap: 10 }}>
      <figcaption className="lab">Le chemin prévu, étape par étape</figcaption>
      <div className="stack" style={{ gap: 10 }}>
        {h.funnel.map((f, i) => {
          const prev = i ? h.funnel[i - 1].reached : null;
          return (
            <div key={f.id} className="chart-row" title={`${names.get(f.id)} : ${f.reached} sur ${h.n}`}>
              <span style={{ fontSize: 14, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {i + 1}. {names.get(f.id) ?? f.id}
              </span>
              <div className="chart-track" style={{ position: "relative", height: 22, background: "#F4F2ED", borderRadius: 4 }}>
                <div style={{ position: "absolute", inset: 0, width: `${pct(f.reached, h.n)}%`, background: "#121212", borderRadius: 4 }} />
              </div>
              <span className="mono" style={{ fontSize: 13, textAlign: "right" }}>
                <strong>{pct(f.reached, h.n)} %</strong>
                {prev != null && prev > f.reached ? <span className="muted"> −{prev - f.reached}</span> : null}
              </span>
            </div>
          );
        })}
      </div>
      <span className="muted" style={{ fontSize: 13 }}>
        Part des participants qui ont vu chaque écran du chemin le plus court, dans n&apos;importe quel ordre. En gris : combien l&apos;étape a perdu.
      </span>
    </figure>
  );
}

function Stops({ j, names }: { j: Journey; names: Map<string, string> }) {
  const h = j.humans;
  if (!h.failed) return <p className="muted">Tout le monde est allé au bout : aucun arrêt à expliquer.</p>;
  const blind = h.stops.filter((s) => s.sure > 0).sort((a, b) => b.sure - a.sure)[0]?.id ?? null;
  return (
    <div className="stack" style={{ gap: 10 }}>
      <span className="lab">Où s&apos;arrêtent ceux qui n&apos;arrivent pas</span>
      <ul className="stack" style={{ gap: 8, margin: 0, padding: 0, listStyle: "none" }}>
        {h.stops.map((s) => (
          <li key={s.id} className="row" style={{ gap: 10, flexWrap: "nowrap", fontSize: 15 }}>
            <span
              aria-hidden="true"
              className={s.id === blind ? "blind" : undefined}
              style={{ width: 14, height: 14, borderRadius: "50%", flex: "none", ...(s.id === blind ? {} : { border: "2px solid #121212" }) }}
            />
            <span>
              <strong>« {names.get(s.id) ?? s.id} »</strong> : {s.count} personne{s.count > 1 ? "s" : ""}
              {s.sure > 0 && (
                <>
                  , dont <strong style={{ color: s.id === blind ? "var(--signal-texte)" : undefined }}>{s.sure} sûre{s.sure > 1 ? "s" : ""} d&apos;avoir réussi</strong>
                </>
              )}
              {s.id === blind && <span className="sr-only"> (angle mort)</span>}
            </span>
          </li>
        ))}
      </ul>
      {blind && (
        <p style={{ fontSize: 15 }}>
          L&apos;angle mort du parcours : <strong>« {names.get(blind) ?? blind} »</strong>. Des gens s&apos;y arrêtent en croyant avoir fini.
        </p>
      )}
    </div>
  );
}

function Paths({ j, names }: { j: Journey; names: Map<string, string> }) {
  const h = j.humans;
  return (
    <div className="stack" style={{ gap: 10 }}>
      <span className="lab">Chemins les plus fréquents</span>
      <div style={{ overflowX: "auto" }}>
        <table className="t" style={{ minWidth: 520 }}>
          <thead>
            <tr>
              <th scope="col">Chemin</th>
              <th scope="col">Personnes</th>
              <th scope="col">Issue</th>
            </tr>
          </thead>
          <tbody>
            {h.paths.map((p) => (
              <tr key={p.screens.join(">")}>
                <th scope="row" style={{ fontWeight: 500, fontSize: 14 }}>
                  {p.screens.map((s) => names.get(s) ?? s).join(" → ")}
                </th>
                <td className="num-cell">{p.count}</td>
                <td style={{ fontSize: 14 }}>{p.success ? "✓ au bout" : "✗ arrêté"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function DeadClicks({ j, names }: { j: Journey; names: Map<string, string> }) {
  const dead = j.humans.deadClicks.filter((d) => d.label !== "zone sans élément" || d.count > 1);
  if (!dead.length) return null;
  return (
    <div className="stack" style={{ gap: 8 }}>
      <span className="lab">Gestes sans effet</span>
      <p className="muted" style={{ fontSize: 13 }}>
        Ce qu&apos;on a touché en croyant que ça menait quelque part : un signal de fausse promesse (Norman, les signifiants trompeurs).
      </p>
      <ul style={{ margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 4, fontSize: 14 }}>
        {dead.map((d) => (
          <li key={`${d.screen}|${d.label}`}>
            « {d.label} » sur {names.get(d.screen) ?? d.screen} · <span className="mono">{d.count}</span> geste{d.count > 1 ? "s" : ""}
          </li>
        ))}
      </ul>
    </div>
  );
}

function ScreenMaps({ report, j }: { report: ClientReport; j: Journey }) {
  const byScreen = new Map<string, { x: number; y: number }[]>();
  for (const h of report.humans) for (const s of h.path ?? []) if (s.x > 0 || s.y > 0) byScreen.set(s.s, [...(byScreen.get(s.s) ?? []), { x: s.x, y: s.y }]);
  const screens = j.screens.filter((s) => s.image && s.imageW && s.imageH && byScreen.has(s.id));
  if (!screens.length) return null;
  const mobile = report.test.format === "mobile";
  return (
    <div className="stack" style={{ gap: 10 }}>
      <span className="lab">Ce qu&apos;on a touché, écran par écran</span>
      <div style={{ display: "grid", gridTemplateColumns: `repeat(auto-fill, minmax(${mobile ? 200 : 320}px, 1fr))`, gap: 20, alignItems: "start" }}>
        {screens.map((s) => (
          <figure key={s.id} className="stack" style={{ margin: 0, gap: 6, minWidth: 0 }}>
            <Shot image={s.image!} imageW={s.imageW!} imageH={s.imageH!} format={report.test.format} width="100%" alt={`Gestes sur l'écran ${s.name}`}>
              <Heatmap points={byScreen.get(s.id)!} />
            </Shot>
            <figcaption className="mono" style={{ fontSize: 12 }}>
              {s.name} · {byScreen.get(s.id)!.length} geste{byScreen.get(s.id)!.length > 1 ? "s" : ""}
              {j.goals.includes(s.id) ? " · arrivée" : s.id === j.start ? " · départ" : ""}
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}

function PanelCompare({ j, names }: { j: Journey; names: Map<string, string> }) {
  if (!j.panel || !j.panel.n) return null;
  const p = j.panel;
  const h = j.humans;
  const ok = (x: typeof p) => pct(x.direct + x.indirect, x.n);
  const stop = p.stops[0];
  return (
    <div className="card stack" style={{ padding: 16, gap: 6 }}>
      <span className="lab">Panel IA · {p.n} parcours simulés</span>
      <p style={{ fontSize: 15 }}>
        <strong className="mono">{ok(p)} %</strong> des personas sont allés au bout, contre <strong className="mono">{ok(h)} %</strong> des humains.
        {stop ? ` Les personas qui échouent s'arrêtent surtout sur « ${names.get(stop.id) ?? stop.id} ».` : ""}
      </p>
      <span className="muted" style={{ fontSize: 13 }}>Une distribution simulée, pas une mesure : elle sert à confronter ton pari avant le vrai test.</span>
    </div>
  );
}

export function JourneyView({ report }: { report: ClientReport }) {
  const j = report.journey;
  if (!j) return null;
  const names = new Map(j.screens.map((s) => [s.id, s.name]));
  return (
    <>
      <div className="stack" style={{ gap: 6 }}>
        <span className="lab">Parcours · N = {j.humans.n}</span>
        <h1 className="h1">{journeySentence(j)}</h1>
        {j.humans.expected && (
          <p className="mono muted" style={{ fontSize: 13 }}>
            Chemin le plus court : {j.humans.expected.map((s) => names.get(s) ?? s).join(" → ")}
            {j.humans.medianSteps != null ? ` · ${j.humans.medianSteps} gestes en médiane` : ""}
          </p>
        )}
      </div>
      <OutcomeBar j={j} />
      <div style={{ display: "flex", gap: 40, flexWrap: "wrap" }}>
        <div style={{ flex: "1 1 380px", minWidth: 0 }}>
          <Funnel j={j} names={names} />
        </div>
        <div style={{ flex: "1 1 320px", minWidth: 0 }}>
          <Stops j={j} names={names} />
        </div>
      </div>
      <PanelCompare j={j} names={names} />
      <Paths j={j} names={names} />
      <DeadClicks j={j} names={names} />
      <ScreenMaps report={report} j={j} />
    </>
  );
}
