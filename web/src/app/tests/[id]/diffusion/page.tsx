import Link from "next/link";
import { Suspense } from "react";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { io } from "next/cache";
import { PageFallback, Steps, TestHeader } from "@/components/chrome";
import { joinBase } from "@/lib/network";
import { getTest, listSessions, sessionCounts, testCounts, testState } from "@/lib/repo";
import { closeSessionsAction, openSessionAction, revealAction } from "../../../actions";
import { CopyLink, LiveFooter } from "./diffusion-client";

export const metadata = { title: "Diffusion" };

export default function Page({ params, searchParams }: PageProps<"/tests/[id]/diffusion">) {
  return (
    <Suspense fallback={<PageFallback />}>
      <Content params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Content({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { id } = await params;
  const { lien } = await searchParams;
  const h = await headers();
  await io();
  const test = getTest(id);
  if (!test) notFound();
  if (!test.sealedAt) redirect(`/tests/${id}/pari`);
  if (test.revealedAt) redirect(`/tests/${id}/rapport`);
  const sessions = listSessions(id);
  const base = joinBase(h.get("host"), h.get("x-forwarded-proto"));
  const openLive = sessions.find((s) => s.status === "open" && s.mode === "live");
  const total = testCounts(id);

  return (
    <>
      <TestHeader title={test.title} state={testState(test, sessions)} demo={test.demo} />
      <Steps testId={id} current="diffusion" reached={3} />
      <main className="page" style={{ display: "flex", flexDirection: "column", gap: 28 }}>
        <div className="stack" style={{ gap: 6 }}>
          <span className="lab">Étape 4 · Diffusion</span>
          <h1 className="h1">Qui va passer ton test ?</h1>
          <p className="muted" style={{ maxWidth: 640 }}>
            Une séance en direct pour le moment fort, ou un lien à envoyer pour un gros échantillon. Tu peux combiner les deux : chaque séance reste un calque distinct à la révélation (DEC-22).
          </p>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 20 }}>
          <section className="card stack" style={{ padding: 22, gap: 14 }} aria-labelledby="live-title">
            <span className="lab">En salle</span>
            <h2 id="live-title" className="disp" style={{ fontSize: 24, fontWeight: 800 }}>
              Séance en direct
            </h2>
            <p className="muted" style={{ fontSize: 14 }}>
              QR code au vidéoprojecteur, compteur en direct, aucun clic visible avant la révélation (DEC-04).
            </p>
            {test.format === "desktop" && (
              <p className="note" role="note">
                Ta maquette est un écran d&apos;ordinateur : en salle, les participants la verront réduite sur leur téléphone, avec des cibles trop petites
                (Q-02). Pour mesurer juste, préfère le lien à partager, ouvert sur ordinateur.
              </p>
            )}
            {openLive ? (
              <Link className="btn" href={`/tests/${id}/salle`}>
                Retour à la salle · {openLive.code}
              </Link>
            ) : (
              <form action={async (fd: FormData) => {
                "use server";
                await openSessionAction(id, "live", String(fd.get("label") ?? ""), String(fd.get("code") ?? ""), { target: Number(fd.get("target")) || null });
              }} className="stack" style={{ gap: 12 }}>
                <div className="stack">
                  <label htmlFor="live-label" className="lab">
                    Nom de la séance
                  </label>
                  <input id="live-label" name="label" className="field" placeholder="Ex. : Jury, Étudiants B2" maxLength={40} />
                </div>
                <div className="stack">
                  <label htmlFor="live-code" className="lab">
                    Code à 3 lettres (facultatif)
                  </label>
                  <input id="live-code" name="code" className="field mono" placeholder="GVA" maxLength={3} pattern="[A-Za-z]{3}" style={{ width: 120, textTransform: "uppercase", fontSize: 18, fontWeight: 700, letterSpacing: ".08em" }} />
                </div>
                <div className="stack">
                  <label htmlFor="live-target" className="lab">
                    Objectif de réponses (facultatif)
                  </label>
                  <input id="live-target" name="target" type="number" min={1} max={10000} className="field mono" placeholder="30" style={{ width: 120 }} />
                </div>
                <button className="btn">Ouvrir la salle</button>
              </form>
            )}
          </section>

          <section className="card stack" style={{ padding: 22, gap: 14 }} aria-labelledby="link-title">
            <span className="lab">À distance</span>
            <h2 id="link-title" className="disp" style={{ fontSize: 24, fontWeight: 800 }}>
              Lien à partager
            </h2>
            <p className="muted" style={{ fontSize: 14 }}>
              Pour tes propres utilisateurs : de gros échantillons, une carte de chaleur qui veut dire quelque chose.
            </p>
            <form action={async (fd: FormData) => {
              "use server";
              await openSessionAction(id, "link", String(fd.get("label") ?? ""), "", {
                target: Number(fd.get("target")) || null,
                closesAt: String(fd.get("closesAt") ?? "") || null,
              });
            }} className="stack" style={{ gap: 12 }}>
              <div className="stack">
                <label htmlFor="link-label" className="lab">
                  Nom du lien
                </label>
                <input id="link-label" name="label" className="field" placeholder="Ex. : Newsletter de décembre" maxLength={40} />
              </div>
              <div className="row" style={{ gap: 12, alignItems: "flex-end" }}>
                <div className="stack">
                  <label htmlFor="link-target" className="lab">
                    Clore à
                  </label>
                  <div className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
                    <input id="link-target" name="target" type="number" min={1} max={10000} defaultValue={50} className="field mono" style={{ width: 96 }} />
                    <span className="muted" style={{ fontSize: 14 }}>
                      réponses
                    </span>
                  </div>
                </div>
                <div className="stack">
                  <label htmlFor="link-date" className="lab">
                    ou le
                  </label>
                  <input id="link-date" name="closesAt" type="datetime-local" className="field" />
                </div>
              </div>
              {/* Q-08 : avec un lien, les réponses restent scellées ; la clôture automatique évite d'aller les surveiller. */}
              <p className="muted" style={{ fontSize: 13 }}>
                Le lien se ferme seul à l&apos;objectif ou à la date. D&apos;ici là, tu ne vois qu&apos;un compteur : pas de quoi être tenté de relancer selon les premiers
                clics.
              </p>
              <button className="btn2">Créer un lien</button>
            </form>
          </section>
        </div>

        {sessions.length > 0 && (
          <section className="stack" style={{ gap: 12 }} aria-labelledby="sessions-title">
            <h2 id="sessions-title" className="disp" style={{ fontSize: 20, fontWeight: 700 }}>
              Séances et liens
            </h2>
            <div style={{ overflowX: "auto" }}>
              <table className="t" style={{ minWidth: 640 }}>
                <thead>
                  <tr>
                    <th scope="col">Nom</th>
                    <th scope="col">Type</th>
                    <th scope="col">Adresse</th>
                    <th scope="col">Réponses</th>
                    <th scope="col">Clôture</th>
                    <th scope="col">État</th>
                  </tr>
                </thead>
                <tbody>
                  {sessions.map((s) => {
                    const c = sessionCounts(s.id);
                    const url = `${base}/${s.code}`;
                    return (
                      <tr key={s.id} style={lien === s.code ? { background: "#F4F2ED" } : undefined}>
                        <th scope="row" style={{ fontWeight: 600 }}>
                          {s.label}
                        </th>
                        <td>{s.mode === "live" ? "En direct" : "Lien"}</td>
                        <td>
                          {s.status === "open" ? <CopyLink url={url} highlight={lien === s.code} /> : <span className="mono muted">{s.code}</span>}
                        </td>
                        <td className="num-cell">
                          {c.answered} / {c.joined}
                        </td>
                        <td className="num-cell" style={{ fontSize: 13 }}>
                          {[s.target ? `à ${s.target}` : null, s.closesAt ? `le ${new Date(s.closesAt).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}` : null]
                            .filter(Boolean)
                            .join(" ou ") || <span className="muted">à la main</span>}
                        </td>
                        <td>{s.status === "open" ? <span className="chip"><span className="dot live-dot" aria-hidden="true" />Ouvert</span> : <span className="chip dash">Clos</span>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <LiveFooter
          testId={id}
          initial={total}
          hasOpen={sessions.some((s) => s.status === "open")}
          reveal={revealAction.bind(null, id)}
          close={closeSessionsAction.bind(null, id)}
        />
      </main>
    </>
  );
}
