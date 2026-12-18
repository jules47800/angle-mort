import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { io } from "next/cache";
import { PageFallback, Steps, TestHeader } from "@/components/chrome";
import { AGENT_MODELS, PANEL_MODEL, hasKey } from "@/lib/openrouter";
import { estimatePanel } from "@/lib/panel";
import Link from "next/link";
import { allPersonas } from "@/lib/persona-store";
import { getTest, latestAgentRuns, latestRun, listSessions, testState } from "@/lib/repo";
import { AgentControl } from "./agent-control";
import { PanelControl } from "./panel-control";

export const metadata = { title: "Panel IA" };

export default function Page({ params }: PageProps<"/tests/[id]/panel">) {
  return (
    <Suspense fallback={<PageFallback />}>
      <Content params={params} />
    </Suspense>
  );
}

function Trait({ label, value }: { label: string; value: number }) {
  return (
    <div className="tr">
      <span>{label}</span>
      <div className="bar" role="img" aria-label={`${label} : ${value} sur 100`}>
        <div className="fill" style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await io();
  const test = getTest(id);
  if (!test) notFound();
  if (!test.sealedAt) redirect(`/tests/${id}/pari`);
  const sessions = listSessions(id);
  const run = latestRun(id);
  const personas = allPersonas();
  const agents = latestAgentRuns(id);
  // Lu après io() : c'est l'heure de la requête, pas celle du build.
  // eslint-disable-next-line react-hooks/purity
  const justSealed = Date.now() - new Date(test.sealedAt).getTime() < 15_000;

  return (
    <>
      <TestHeader title={test.title} state={testState(test, sessions)} demo={test.demo} />
      <Steps testId={id} current="panel" reached={sessions.length ? 3 : 2} />
      <main className="page split" style={{ gap: 28 }}>
        <section className="main" aria-label="Personas du panel" style={{ gap: 18 }}>
          <div className="card row" style={{ gap: 18, padding: "12px 16px", flexWrap: "nowrap" }}>
            {/* Le tampon s'imprime au moment où l'on arrive du scellage (DEC-25). */}
            <span className={`stamp${justSealed ? " stamp-in" : ""}`}>{test.betRate != null ? "Scellé" : "Figé"}</span>
            {test.betRate != null ? (
              <span style={{ fontSize: 14 }}>
                Ton pari : <strong className="mono">{test.betRate}{" "}%</strong> de réussite,{" "}
                <strong>
                  {test.betRisks.length} zone{test.betRisks.length > 1 ? "s" : ""} à risque
                </strong>
                . Il ne bougera plus.
              </span>
            ) : (
              <span style={{ fontSize: 14 }}>
                Test figé, sans pari. Tu peux encore{" "}
                <Link href={`/tests/${id}/pari`} style={{ fontWeight: 600 }}>
                  parier
                </Link>{" "}
                jusqu&apos;à la révélation (facultatif).
              </span>
            )}
          </div>
          <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-end", gap: 16 }}>
            <div className="stack" style={{ gap: 6 }}>
              <span className="lab">Étape 3 · Panel IA</span>
              <h1 className="h1">{personas.length} personas vont passer ton test</h1>
              <p className="muted" style={{ fontSize: 14, maxWidth: 560 }}>
                Des utilisateurs simulés, définis par leur façon de faire, pas par leur âge. Ils passent avant les humains.
              </p>
            </div>
            <Link href="/personas" className="btn2 sm thin dash">
              + Créer un persona
            </Link>
          </div>
          <div className="personas">
            {personas.map((p) => (
              <article key={p.id} className="card pc">
                <div className="row" style={{ gap: 10 }}>
                  <div className="av" aria-hidden="true">
                    {p.initials}
                  </div>
                  <strong>{p.name}</strong>
                </div>
                <Trait label="Aisance numérique" value={p.traits.aisance} />
                <Trait label="Rythme (pressé)" value={p.traits.rythme} />
                <Trait label="Vue" value={p.traits.vue} />
                <div className="row" style={{ gap: 6 }}>
                  {p.tags.map((t) => (
                    <span key={t} className="chip">
                      {t}
                    </span>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </section>
        <aside className="side" aria-label="Lancement du panel" style={{ flex: "1 1 320px", gap: 16, paddingTop: 70 }}>
          <PanelControl
            testId={id}
            model={run?.model ?? PANEL_MODEL}
            hasKey={hasKey()}
            initial={run && { status: run.status, done: run.done, failed: run.failed, total: run.total, error: run.error }}
            estimates={[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => estimatePanel(n, personas.length, test.prototypeId ? 4 : 1))}
            personaCount={personas.length}
          />
          <p className="muted note" style={{ fontSize: 13 }}>
            Les réponses du panel restent scellées jusqu&apos;à la révélation, comme ton pari.
          </p>
          <AgentControl
            testId={id}
            models={AGENT_MODELS}
            hasKey={hasKey()}
            initial={agents.length ? { total: agents.length, done: agents.filter((a) => a.status !== "running").length } : null}
          />
        </aside>
      </main>
    </>
  );
}
