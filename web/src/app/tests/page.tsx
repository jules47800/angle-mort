import Link from "next/link";
import { Suspense } from "react";
import { io } from "next/cache";
import { BrandHeader, PageFallback, reachedStep, StateChip } from "@/components/chrome";
import { latestRun, listAnswers, listSessions, listTests, testCounts, testState } from "@/lib/repo";
import { pct, signed } from "@/lib/results";
import type { Test, TestState } from "@/lib/types";
import { newTestAction, seedDemoAction } from "../actions";
import { TestMenu } from "./test-menu";

export const metadata = { title: "Tes tests" };

export default function Page() {
  return (
    <>
      <BrandHeader>
        <nav aria-label="Navigation principale" style={{ display: "flex", gap: 24, fontSize: 14, fontWeight: 600, flex: 1, marginLeft: 24 }}>
          <Link href="/tests" aria-current="page" style={{ textDecoration: "underline", textUnderlineOffset: 6, textDecorationThickness: 2 }}>
            Tests
          </Link>
          <Link href="/personas" style={{ textDecoration: "none" }}>
            Personas
          </Link>
        </nav>
      </BrandHeader>
      <Suspense fallback={<PageFallback />}>
        <Dashboard />
      </Suspense>
    </>
  );
}

type Row = { test: Test; state: TestState; answered: number; joined: number; rate: number | null; href: string; sub: string };

function hrefFor(t: Test, state: TestState, hasRun: boolean, hasLive: boolean): string {
  const base = `/tests/${t.id}`;
  if (state === "revele") return `${base}/rapport`;
  if (state === "direct") return hasLive ? `${base}/salle` : `${base}/diffusion`;
  if (state === "attente") return `${base}/diffusion`;
  if (state === "scelle") return hasRun ? `${base}/diffusion` : `${base}/panel`;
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
    const format = test.format === "mobile" ? "Mobile" : "Ordinateur";
    const sub =
      state === "revele"
        ? `${format} · révélé le ${date(test.revealedAt!)}`
        : state === "direct"
          ? `${format} · ${hasLive ? "séance en direct" : "lien partagé"}`
          : state === "scelle"
            ? `${format} · ${hasRun ? "panel IA lancé" : "pari scellé"}`
            : `${format} · modifié le ${date(test.updatedAt)}`;
    return { test, state, answered, joined, rate, sub, href: hrefFor(test, state, hasRun, hasLive) };
  });

  const revealed = rows
    .filter((r) => r.rate != null && r.test.betRate != null)
    .sort((a, b) => a.test.revealedAt!.localeCompare(b.test.revealedAt!));
  const last = revealed.slice(-5);
  const gaps = revealed.map((r) => r.rate! - r.test.betRate!);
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
        <form action={newTestAction}>
          <button className="btn">+ Nouveau test</button>
        </form>
      </div>

      {/* Score de lucidité (DEC-17) : apprendre par la calibration, sans culpabiliser (Q-05). */}
      <section className="card graph" aria-label="Ta lucidité" style={{ padding: "24px 28px", display: "flex", gap: 40, alignItems: "center", flexWrap: "wrap" }}>
        <div style={{ flex: "1 1 320px" }} className="stack">
          <span className="lab">Ta lucidité</span>
          <div className="mono" style={{ fontSize: 56, fontWeight: 700, lineHeight: 1, letterSpacing: "-.04em" }}>
            {mean == null ? "—" : `${signed(mean)} pts`}
          </div>
          <p className="muted" style={{ fontSize: 15, maxWidth: 380 }}>
            {lucidityText(mean)}
          </p>
        </div>
        {last.length > 0 && (
          <figure style={{ margin: 0, flex: "2 1 440px" }} className="stack">
            <figcaption className="lab" style={{ fontSize: 11 }}>
              Écart pari / réel · derniers tests révélés
            </figcaption>
            <div style={{ display: "flex", gap: 18, alignItems: "flex-start", height: 132, borderTop: "2px solid #121212", paddingTop: 2 }}>
              {last.map((r, i) => {
                const g = r.rate! - r.test.betRate!;
                const latest = i === last.length - 1;
                return (
                  <div key={r.test.id} style={{ flex: "0 1 120px", display: "flex", flexDirection: "column", alignItems: "center", gap: 6, minWidth: 0 }}>
                    <div style={{ width: "100%", height: Math.max(3, Math.min(100, Math.abs(g) * 2)), background: "#121212", opacity: latest ? 1 : 0.35 }} />
                    <span className="mono" style={{ fontSize: 12, fontWeight: latest ? 700 : 400, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "100%" }}>
                      {signed(g)}
                      {latest ? ` · ${r.test.title.split(" — ")[0].toLowerCase()}` : ""}
                    </span>
                  </div>
                );
              })}
            </div>
          </figure>
        )}
      </section>

      <section className="stack" style={{ gap: 12 }}>
        <h2 className="disp" style={{ fontSize: 20, fontWeight: 700 }}>
          Récents
        </h2>
        {rows.length === 0 ? (
          <div className="card" style={{ padding: 28, display: "flex", flexDirection: "column", gap: 14, alignItems: "flex-start" }}>
            <p style={{ fontSize: 17, fontWeight: 600 }}>Aucun test pour l&apos;instant.</p>
            <p className="muted" style={{ maxWidth: 560 }}>
              Importe une maquette, écris une mission, parie sur le résultat. Ou prépare la démo de soutenance : nos propres tarifs, piégés exprès (DEC-23).
            </p>
            <div className="row">
              <form action={newTestAction}>
                <button className="btn">+ Nouveau test</button>
              </form>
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
                          </div>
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
      </section>
    </main>
  );
}
