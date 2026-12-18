import Link from "next/link";
import { Suspense } from "react";
import { io } from "next/cache";
import { BrandHeader, MainNav, PageFallback } from "@/components/chrome";
import { hasKey } from "@/lib/openrouter";
import { listPrototypes, testsUsingPrototype } from "@/lib/repo";
import { StudioForm } from "./studio-form";

export const metadata = { title: "Studio IA" };

const SOURCE_LABEL = { github: "Dépôt GitHub", url: "Page web", code: "Code collé", images: "Captures", files: "Projet local (MCP)" } as const;
const date = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default function Page() {
  return (
    <>
      <BrandHeader>
        <MainNav current="/tests/studio" />
      </BrandHeader>
      <Suspense fallback={<PageFallback />}>
        <Content />
      </Suspense>
    </>
  );
}

async function Content() {
  await io();
  const runs = listPrototypes().slice(0, 12);
  return (
    <main style={{ maxWidth: 1180, margin: "0 auto", padding: "36px 32px", display: "flex", flexDirection: "column", gap: 32 }}>
      <div className="stack" style={{ gap: 10, maxWidth: 760 }}>
        <span className="lab">Studio IA</span>
        <h1 className="disp" style={{ fontSize: 44, lineHeight: 1.02, fontWeight: 800 }}>
          Donne ton interface. L&apos;IA la recrée et prépare les tests.
        </h1>
        <p className="muted" style={{ fontSize: 17, maxWidth: 640 }}>
          Elle lit ton code ou ta page, recrée chaque écran à l&apos;identique et cliquable, repère les parcours où les gens risquent de se tromper et écrit
          les missions. Il te reste à parier, puis à partager le lien.
        </p>
      </div>

      <StudioForm hasKey={hasKey()} />

      <section className="stack" style={{ gap: 12 }} aria-labelledby="runs-title">
        <h2 id="runs-title" className="disp" style={{ fontSize: 20, fontWeight: 700 }}>
          Tes analyses
        </h2>
        {runs.length === 0 ? (
          <p className="muted">Aucune analyse pour l&apos;instant. La première prend une à cinq minutes.</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table className="t" style={{ minWidth: 640 }}>
              <thead>
                <tr>
                  <th scope="col">Analyse</th>
                  <th scope="col">Source</th>
                  <th scope="col">Écrans</th>
                  <th scope="col">Tests</th>
                  <th scope="col">État</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((p) => (
                  <tr key={p.id}>
                    <th scope="row" style={{ fontWeight: 500 }}>
                      <Link className="rowlink" href={`/tests/studio/${p.id}`}>
                        {p.title}
                      </Link>
                      <div className="muted" style={{ fontSize: 13 }}>
                        {date(p.createdAt)} · {p.format === "mobile" ? "Mobile" : "Ordinateur"}
                      </div>
                    </th>
                    <td style={{ fontSize: 14 }}>
                      {SOURCE_LABEL[p.sourceType]}
                      <div className="muted mono" style={{ fontSize: 12, maxWidth: 260, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {p.sourceRef}
                      </div>
                    </td>
                    <td className="num-cell">{p.screens.length || <span className="muted">—</span>}</td>
                    <td className="num-cell">{testsUsingPrototype(p.id).length || <span className="muted">—</span>}</td>
                    <td>
                      {p.status === "running" ? (
                        <span className="chip">
                          <span className="dot live-dot" aria-hidden="true" />
                          En cours
                        </span>
                      ) : p.status === "error" ? (
                        <span className="chip dash">Échec</span>
                      ) : (
                        <span className="chip ink">Prête</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="muted" style={{ fontSize: 13 }}>
          Pas de code sous la main ?{" "}
          <Link href="/tests" style={{ fontWeight: 600 }}>
            Teste une simple capture d&apos;écran
          </Link>{" "}
          (premier clic, sans parcours).
        </p>
      </section>
    </main>
  );
}
