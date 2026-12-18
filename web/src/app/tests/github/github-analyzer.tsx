"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { RepoAnalysis } from "@/lib/github";
import type { Format } from "@/lib/types";
import { analyzeRepoAction, createFromProposalAction } from "../../actions";

export function GithubAnalyzer() {
  const router = useRouter();
  const [repo, setRepo] = useState("");
  const [preview, setPreview] = useState("");
  const [format, setFormat] = useState<Format>("mobile");
  const [analysis, setAnalysis] = useState<RepoAnalysis | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const create = (route: string, mission: string) =>
    startTransition(async () => {
      setCreating(route);
      setError(null);
      const res = await createFromProposalAction({ repo: analysis!.repo, route, mission, previewUrl: preview, format });
      setCreating(null);
      if (!res.ok) setError(res.error);
      else router.push(`/tests/${res.id}/mission${res.warning ? `?note=${encodeURIComponent(res.warning)}` : ""}`);
    });

  return (
    <div className="stack" style={{ gap: 28 }}>
      <form
        className="card stack"
        style={{ padding: 22, gap: 16 }}
        onSubmit={(e) => {
          e.preventDefault();
          startTransition(async () => {
            setError(null);
            setAnalysis(null);
            const res = await analyzeRepoAction(repo);
            if (res.ok) setAnalysis(res.analysis);
            else setError(res.error);
          });
        }}
      >
        <div className="split" style={{ gap: 16 }}>
          <div className="stack" style={{ flex: "2 1 320px" }}>
            <label htmlFor="repo" className="lab">
              Dépôt public
            </label>
            <input id="repo" className="field mono" placeholder="github.com/propriétaire/dépôt" value={repo} onChange={(e) => setRepo(e.target.value)} required />
          </div>
          <div className="stack" style={{ flex: "2 1 320px" }}>
            <label htmlFor="preview" className="lab">
              Préproduction (facultatif)
            </label>
            <input id="preview" className="field mono" type="url" placeholder="https://preview.mon-app.dev" value={preview} onChange={(e) => setPreview(e.target.value)} />
          </div>
          <div className="stack" style={{ flex: "1 1 200px" }}>
            <span className="lab">Format</span>
            <div className="seg" role="group" aria-label="Format des captures">
              <button type="button" aria-pressed={format === "mobile"} onClick={() => setFormat("mobile")}>
                Mobile
              </button>
              <button type="button" aria-pressed={format === "desktop"} onClick={() => setFormat("desktop")}>
                Ordinateur
              </button>
            </div>
          </div>
        </div>
        {/* Q-10 : la confiance se gagne en disant exactement ce qu'on lit et ce qu'on garde. */}
        <p className="note" style={{ fontSize: 14 }}>
          Lecture seule, dépôts publics uniquement, aucun jeton demandé. Angle mort lit l&apos;arborescence et une trentaine de fichiers par l&apos;API publique de
          GitHub, et n&apos;en garde aucune copie : seuls les écrans trouvés et l&apos;audit s&apos;affichent ici.
        </p>
        <button className="btn" style={{ alignSelf: "flex-start" }} disabled={pending || !repo.trim()}>
          {pending && !creating ? "Lecture du dépôt…" : "Analyser le dépôt"}
        </button>
      </form>

      {error && (
        <p role="alert" className="callout">
          {error}
        </p>
      )}

      {analysis && (
        <div className="split" style={{ gap: 32 }} aria-live="polite">
          <section className="main" aria-labelledby="propositions" style={{ gap: 16 }}>
            <div className="stack" style={{ gap: 4 }}>
              <span className="lab">
                {analysis.repo} · {analysis.framework} · {analysis.filesRead} fichiers lus
              </span>
              <h2 id="propositions" className="disp" style={{ fontSize: 24, fontWeight: 800 }}>
                {analysis.proposals.length ? "Ce que l'IA propose de tester" : "Écrans trouvés"}
              </h2>
              {analysis.proposals.length > 0 && (
                <p className="muted" style={{ fontSize: 14 }}>
                  L&apos;IA propose, tu choisis (DEC-20). Chaque mission décrit un objectif ; relis-la avant de parier.
                </p>
              )}
            </div>
            {analysis.proposals.map((p) => {
              const dynamic = p.ecran.includes(":");
              return (
                <article key={p.ecran + p.mission} className="card stack" style={{ padding: 18, gap: 10 }}>
                  <span className="mono" style={{ fontSize: 13, fontWeight: 700 }}>
                    {p.ecran}
                  </span>
                  <p className="disp" style={{ fontSize: 19, fontWeight: 700, lineHeight: 1.25 }}>
                    « {p.mission} »
                  </p>
                  <span style={{ fontSize: 14 }}>{p.pourquoi}</span>
                  <span className="muted" style={{ fontSize: 14 }}>
                    Risque pressenti : {p.risque}
                  </span>
                  <div className="row">
                    <button className="btn sm" disabled={pending} onClick={() => create(p.ecran, p.mission)}>
                      {creating === p.ecran ? (preview ? "Capture de l'écran…" : "Création…") : preview && !dynamic ? "Créer ce test et capturer l'écran" : "Créer ce test"}
                    </button>
                    {dynamic && <span className="muted" style={{ fontSize: 13 }}>Écran à paramètre : tu importeras une capture d&apos;un cas réel.</span>}
                  </div>
                </article>
              );
            })}
            {!analysis.proposals.length && (
              <p className="muted">
                {analysis.routes.length
                  ? "Pas de proposition de l'IA (clé OpenRouter absente) : choisis un écran dans la liste."
                  : "Aucun écran reconnu (Next.js, Nuxt, SvelteKit, Astro ou HTML statique). Utilise plutôt la source URL."}
              </p>
            )}
          </section>
          <aside className="side" style={{ gap: 20 }}>
            <div className="card stack" style={{ padding: 16, gap: 8 }}>
              <span className="lab">Écrans trouvés · {analysis.routes.length}</span>
              <ul style={{ margin: 0, paddingLeft: 0, listStyle: "none", maxHeight: 260, overflowY: "auto", display: "flex", flexDirection: "column", gap: 4 }}>
                {analysis.routes.map((r) => (
                  <li key={r.path} className="row" style={{ justifyContent: "space-between", gap: 8, flexWrap: "nowrap" }}>
                    <span className="mono" style={{ fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={r.file}>
                      {r.path}
                    </span>
                    <button className="linkish" style={{ fontSize: 13, flex: "none" }} disabled={pending} onClick={() => create(r.path, "")}>
                      Tester
                    </button>
                  </li>
                ))}
              </ul>
            </div>
            <div className="card stack" style={{ padding: 16, gap: 8 }}>
              <span className="lab">Audit du code</span>
              {analysis.issues.length === 0 ? (
                <p className="muted" style={{ fontSize: 14 }}>
                  Rien de relevé dans les fichiers lus. L&apos;audit par motifs est approximatif : la source URL vérifie la page rendue.
                </p>
              ) : (
                analysis.issues.map((i) => (
                  <details key={i.code}>
                    <summary style={{ fontSize: 14, cursor: "pointer" }}>
                      <strong className="mono">{i.count}</strong> {i.label} <span className="muted mono">· WCAG {i.wcag}</span>
                    </summary>
                    <ul className="mono muted" style={{ fontSize: 12, margin: "6px 0 0", paddingLeft: 18 }}>
                      {i.examples.map((x) => (
                        <li key={x}>{x}</li>
                      ))}
                    </ul>
                  </details>
                ))
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
