import Link from "next/link";
import { Suspense } from "react";
import { io } from "next/cache";
import { BrandHeader, MainNav, PageFallback, reachedStep, StateChip } from "@/components/chrome";
import { latestRun, listAnswers, listSessions, listTests, testCounts, testState } from "@/lib/repo";
import { pct, signed } from "@/lib/results";
import { demoMissing } from "@/lib/demo";
import type { Test, TestState } from "@/lib/types";
import { newTestAction, seedDemoAction } from "../actions";
import { TestMenu } from "./test-menu";

export const metadata = { title: "Tes tests" };

export default function Page() {
  return (
    <>
      <BrandHeader>
        <MainNav current="/tests" />
      </BrandHeader>
      <Suspense fallback={<PageFallback />}>
        <Dashboard />
      </Suspense>
    </>
  );
}

type Row = { test: Test; state: TestState; answered: number; joined: number; rate: number | null; href: string; sub: string; next: string | null };

/** Prochaine étape, en clair (DEC-56) : on reconnaît quoi faire au lieu de s'en souvenir (Nielsen, heuristique 6). */
function nextStep(t: Test, state: TestState, hasRun: boolean): string | null {
  if (state === "revele") return null;
  if (state === "direct") return "Réponses en cours";
  if (state === "attente") return "Prochaine étape : révéler";
  if (state === "scelle") return hasRun ? "Prochaine étape : diffuser" : "Prochaine étape : panel IA ou diffusion";
  // Test de parcours préparé par le studio (DEC-61) : il ne manque en général que le pari.
  if (t.prototypeId) return !t.goalScreens.length ? "Prochaine étape : choisir l'écran d'arrivée" : !t.mission ? "Prochaine étape : écrire la mission" : "Prochaine étape : créer le lien";
  if (!t.image) return "Prochaine étape : importer la maquette";
  if (!t.correctZones.length) return "Prochaine étape : dessiner la bonne réponse";
  return "Prochaine étape : parier";
}

function hrefFor(t: Test, state: TestState, hasRun: boolean, hasLive: boolean): string {
  const base = `/tests/${t.id}`;
  if (state === "revele") return `${base}/rapport`;
  if (state === "direct") return hasLive ? `${base}/salle` : `${base}/diffusion`;
  if (state === "attente") return `${base}/diffusion`;
  if (state === "scelle") return hasRun ? `${base}/diffusion` : `${base}/panel`;
  // Le lien se crée en un geste depuis le studio (DEC-64).
  if (t.prototypeId) return t.goalScreens.length && t.mission ? `/tests/studio/${t.prototypeId}` : `${base}/mission`;
  return reachedStep(t, false, false) >= 1 ? `${base}/pari` : `${base}/mission`;
}

const date = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });

function lucidityText(mean: number | null): string {
  if (mean == null) return "Ton premier test révélé affichera ici l'écart entre ce que tu crois et ce que les gens font.";
  const m = Math.abs(mean);
  if (m <= 5) return `Ton intuition tombe juste, à ${m} point${m > 1 ? "s" : ""} près en moyenne. Continue de la vérifier.`;
  if (mean < 0) return `Tu surestimes tes interfaces de ${m} points en moyenne. Comme presque tout le monde : c'est pour ça qu'on teste.`;
  return `Tu sous-estimes tes interfaces de ${m} points en moyenne. Tes utilisateurs s'en sortent mieux que tu ne le crois.`;
}

async function Dashboard() {
  await io();
  const rows: Row[] = listTests().map((test) => {
    const sessions = listSessions(test.id);
    const state = testState(test, sessions);
    const { joined, answered } = testCounts(test.id);
    const answers = state === "revele" ? listAnswers(test.id) : [];
    const rate = state === "revele" && answers.length ? pct(answers.filter((a) => a.success).length, answers.length) : null;
    const hasLive = sessions.some((s) => s.status === "open" && s.mode === "live");
    const hasRun = Boolean(latestRun(test.id));
    const format = `${test.format === "mobile" ? "Mobile" : "Ordinateur"}${test.prototypeId ? " · parcours" : ""}${test.sealedAt && test.betRate == null ? " · sans pari" : ""}`;
    const sub =
      state === "revele"
        ? `${format} · révélé le ${date(test.revealedAt!)}`
        : state === "direct"
          ? `${format} · ${hasLive ? "séance en direct" : "lien partagé"}`
          : state === "scelle"
            ? `${format} · ${hasRun ? "panel IA lancé" : "pari scellé"}`
            : `${format} · modifié le ${date(test.updatedAt)}`;
    return { test, state, answered, joined, rate, sub, href: hrefFor(test, state, hasRun, hasLive), next: nextStep(test, state, hasRun) };
  });
  const titles = new Map(rows.map((r) => [r.test.id, r.test.title]));

  const revealed = rows
    .filter((r) => r.rate != null && r.test.betRate != null)
    .sort((a, b) => a.test.revealedAt!.localeCompare(b.test.revealedAt!));
  // Les exemples fictifs ne comptent pas dans ta lucidité, sauf s'il n'y a rien d'autre à montrer (DEC-56).
  const real = revealed.filter((r) => !r.test.demo);
  const pool = real.length ? real : revealed;
  const onlyExample = !real.length && revealed.length > 0;
  const last = pool.slice(-5);
  const gaps = pool.map((r) => r.rate! - r.test.betRate!);
  const mean = gaps.length ? Math.round(gaps.reduce((s, g) => s + g, 0) / gaps.length) : null;
  const live = rows.filter((r) => r.state === "direct").length;

  return (
    <main style={{ maxWidth: 1180, margin: "0 auto", padding: "36px 32px", display: "flex", flexDirection: "column", gap: 28 }}>
      <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-end", gap: 16 }}>
        <div className="stack" style={{ gap: 6 }}>
          <span className="lab">Tableau de bord</span>
          <h1 className="disp" style={{ fontSize: 44, lineHeight: 1, fontWeight: 800 }}>
            Tes tests
          </h1>
          <span className="muted">
            {rows.length} test{rows.length > 1 ? "s" : ""}
            {live ? ` · ${live} en direct` : ""}
          </span>
        </div>
        {/* Le studio est la porte d'entrée (DEC-61) ; la capture seule reste possible, en second. */}
        <div className="row" style={{ gap: 10 }}>
          <form action={newTestAction}>
            <button className="btn2">Test sur une capture</button>
          </form>
          <Link className="btn" href="/tests/studio">
            + Recréer avec l&apos;IA
          </Link>
        </div>
      </div>

      {/* Score de lucidité (DEC-17) : apprendre par la calibration, sans culpabiliser (Q-05). */}
      <section className="card graph" aria-label="Ta lucidité" style={{ padding: "24px 28px", display: "flex", gap: 40, alignItems: "center", flexWrap: "wrap" }}>
        <div style={{ flex: "1 1 320px" }} className="stack">
          <span className="lab">Ta lucidité</span>
          <div className="mono" style={{ fontSize: 56, fontWeight: 700, lineHeight: 1, letterSpacing: "-.04em" }}>
            {mean == null ? "—" : `${signed(mean)} pts`}
          </div>
          <p className="muted" style={{ fontSize: 15, maxWidth: 380 }}>
            {onlyExample && mean != null
              ? `Exemple fictif : ce designer se trompait de ${Math.abs(mean)} points en moyenne. Ton premier test révélé prendra sa place.`
              : lucidityText(mean)}
          </p>
        </div>
        {last.length > 0 && <BetVsReal rows={last} example={onlyExample} />}
      </section>

      <section className="stack" style={{ gap: 12 }}>
        <h2 className="disp" style={{ fontSize: 20, fontWeight: 700 }}>
          Récents
        </h2>
        {rows.length === 0 ? (
          <div className="card" style={{ padding: 28, display: "flex", flexDirection: "column", gap: 14, alignItems: "flex-start" }}>
            <p style={{ fontSize: 17, fontWeight: 600 }}>Aucun test pour l&apos;instant.</p>
            <p className="muted" style={{ maxWidth: 560 }}>
              Donne ton code, ta page ou tes captures au studio : l&apos;IA recrée l&apos;interface et prépare les tests. Ou prépare la démo de soutenance : nos
              propres tarifs, piégés exprès.
            </p>
            <div className="row">
              <Link className="btn" href="/tests/studio">
                + Recréer avec l&apos;IA
              </Link>
              <form action={seedDemoAction}>
                <button className="btn2">Préparer la démo</button>
              </form>
            </div>
          </div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table className="t" style={{ minWidth: 760 }}>
              <thead>
                <tr>
                  <th scope="col" style={{ width: "38%" }}>Test</th>
                  <th scope="col" style={{ width: "16%" }}>État</th>
                  <th scope="col" style={{ width: "14%" }}>Participants</th>
                  <th scope="col" style={{ width: "10%" }}>Pari</th>
                  <th scope="col" style={{ width: "10%" }}>Réel</th>
                  <th scope="col" style={{ width: "12%" }}>Écart</th>
                  <th scope="col" style={{ width: 56 }}>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.test.id}>
                    <th scope="row" style={{ fontWeight: 500 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                        <div className="soft" aria-hidden="true" style={{ width: 40, height: 40, flex: "none", display: "flex", flexDirection: "column", gap: 4, padding: 7 }}>
                          <div style={{ height: 4, background: "#121212", width: "60%" }} />
                          <div style={{ height: 4, background: "#D9D6CF" }} />
                          <div style={{ height: 4, background: "#D9D6CF", width: "70%" }} />
                        </div>
                        <div>
                          <Link className="rowlink" href={r.href}>
                            {r.test.title}
                          </Link>
                          <div className="muted" style={{ fontSize: 13 }}>
                            {r.sub}
                            {r.test.demo ? " · données fictives" : ""}
                            {r.test.parentId && titles.has(r.test.parentId) ? ` · suite de « ${titles.get(r.test.parentId)} »` : ""}
                          </div>
                          {r.next && (
                            <div style={{ fontSize: 13, fontWeight: 600, marginTop: 2 }}>
                              {r.next}
                              <span aria-hidden="true"> →</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </th>
                    <td>
                      <StateChip state={r.state} />
                    </td>
                    <td className="num-cell">
                      {r.state === "direct" ? `${r.answered} / ${r.joined}` : r.answered ? r.answered : <span className="muted">—</span>}
                    </td>
                    <td className="num-cell">{r.test.betRate != null ? `${r.test.betRate} %` : <span className="muted">—</span>}</td>
                    <td className="num-cell">{r.rate != null ? `${r.rate} %` : <span className="muted">—</span>}</td>
                    <td className="num-cell" style={{ fontWeight: 700 }}>
                      {r.rate != null && r.test.betRate != null ? (
                        `${signed(r.rate - r.test.betRate)} pts`
                      ) : (
                        <span className="muted" style={{ fontWeight: 400 }}>
                          —
                        </span>
                      )}
                    </td>
                    <td style={{ textAlign: "right", paddingRight: 10 }}>
                      <TestMenu id={r.test.id} title={r.test.title} answered={r.answered} sealed={Boolean(r.test.sealedAt)} revealed={r.state === "revele"} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {rows.length > 0 && !rows.some((r) => r.test.title === "Tarifs v1 — page produit" && !r.test.sealedAt) && (
          <form action={seedDemoAction}>
            <button className="btn2 sm thin dash">Préparer la démo de soutenance</button>
          </form>
        )}
        {rows.length > 0 && demoMissing(rows.map((r) => r.test)) && (
          <form action={seedDemoAction} className="row muted" style={{ gap: 6, fontSize: 13 }}>
            Besoin d&apos;un exemple complet, de la v1 à la v2 ?
            <button className="linklike">Préparer la démo</button>
            <span>(données fictives, étiquetées, sans doublon)</span>
          </form>
        )}
      </section>
    </main>
  );
}

/*
 * Ton pari face au réel (DEC-56) : un graphique « haltère » par test révélé.
 * Le précédent graphique montrait seulement l'écart, sous forme de barre sans repère : avec un seul test,
 * c'était un pavé noir illisible. Ici, chaque ligne garde ses deux ancres sur une échelle 0–100 :
 * cercle creux = ton pari, point plein = le réel, trait = l'erreur. Forme et libellés portent le sens, pas la couleur.
 */
function BetVsReal({ rows, example }: { rows: Row[]; example: boolean }) {
  const ticks = [0, 25, 50, 75, 100];
  return (
    <figure style={{ margin: 0, flex: "2 1 440px", minWidth: 0 }} className="stack">
      <figcaption className="row" style={{ justifyContent: "space-between", gap: 12, alignItems: "baseline" }}>
        <span className="lab" style={{ fontSize: 11 }}>
          Ton pari face au réel{example ? " · exemple fictif" : " · derniers tests révélés"}
        </span>
        <span className="mono" style={{ fontSize: 11, display: "flex", gap: 14 }} aria-hidden="true">
          <span>
            <span style={{ display: "inline-block", width: 12, height: 12, borderRadius: "50%", border: "2px solid #4A4844", verticalAlign: "-2px", marginRight: 5 }} />
            pari
          </span>
          <span>
            <span style={{ display: "inline-block", width: 10, height: 10, borderRadius: "50%", background: "#121212", verticalAlign: "-1px", marginRight: 5 }} />
            réel
          </span>
        </span>
      </figcaption>
      <div role="img" aria-label={rows.map((r) => `${r.test.title} : pari ${r.test.betRate} %, réel ${r.rate} %`).join(" ; ")} className="stack" style={{ gap: 10 }}>
        {rows.map((r) => {
          const bet = r.test.betRate!;
          const real = r.rate!;
          const lo = Math.min(bet, real);
          return (
            <div key={r.test.id} title={`${r.test.title} : pari ${bet} %, réel ${real} %`} className="chart-row">
              <span style={{ fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.test.title}</span>
              <div className="chart-track" style={{ position: "relative", height: 20 }}>
                {ticks.map((t) => (
                  <div key={t} aria-hidden="true" style={{ position: "absolute", left: `${t}%`, top: 0, bottom: 0, borderLeft: "1px solid #E4E1DA" }} />
                ))}
                <div aria-hidden="true" style={{ position: "absolute", left: `${lo}%`, width: `${Math.abs(real - bet)}%`, top: 9, borderTop: "2px solid #121212" }} />
                {/* Point plein dessous, anneau évidé dessus : si pari = réel, on lit une cible, pas une tache. */}
                <div aria-hidden="true" style={{ position: "absolute", left: `${real}%`, top: 5, width: 10, height: 10, transform: "translateX(-50%)", borderRadius: "50%", background: "#121212" }} />
                <div aria-hidden="true" style={{ position: "absolute", left: `${bet}%`, top: 1, width: 18, height: 18, transform: "translateX(-50%)", borderRadius: "50%", border: "2px solid #4A4844" }} />
              </div>
              <span className="mono" style={{ fontSize: 12, textAlign: "right", whiteSpace: "nowrap" }}>
                {bet}→{real} <strong>{signed(real - bet)}</strong>
              </span>
            </div>
          );
        })}
        <div aria-hidden="true" className="chart-row">
          <span />
          <div className="chart-track" style={{ position: "relative", height: 14 }}>
            {ticks.map((t) => (
              <span key={t} className="mono muted" style={{ position: "absolute", left: `${t}%`, transform: "translateX(-50%)", fontSize: 10 }}>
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
