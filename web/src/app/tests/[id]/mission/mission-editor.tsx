"use client";

import { VersionPicker, type VersionOption } from "@/components/version-picker";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { DrawableShot } from "@/components/drawable-shot";
import { ZoneBox } from "@/components/shot";
import Link from "next/link";
import type { AuditIssue, CorrectZone, Format, MissionReview, PageElement, Test } from "@/lib/types";
import { deleteTestAction, reviewMissionAction, saveMissionAction } from "../../../actions";

const time = (iso: string) => new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

const PROBLEM_LABELS: Record<MissionReview["problemes"][number]["type"], string> = {
  souffle_la_reponse: "Souffle la réponse",
  decrit_une_action: "Décrit une action",
  ambigue: "Ambiguë",
  plusieurs_taches: "Plusieurs tâches",
  trop_longue: "Trop longue",
  autre: "À revoir",
};

export function MissionEditor({ test, hasKey, versions }: { test: Test; hasKey: boolean; versions: VersionOption[] }) {
  const router = useRouter();
  const [image, setImage] = useState({ file: test.image, w: test.imageW ?? 0, h: test.imageH ?? 0, name: !test.image ? "" : test.imageSource === "ia" ? "Retouchée par l'IA, à vérifier" : test.imageSource === "demo" ? "Maquette de démo" : test.imageSource === "url" ? "Capture du robot" : "Maquette importée" });
  const [title, setTitle] = useState(test.title);
  const [format, setFormat] = useState<Format>(test.format);
  const [mission, setMission] = useState(test.mission);
  const [missionShort, setMissionShort] = useState(test.missionShort);
  const [guessLabel, setGuessLabel] = useState(test.guessLabel);
  const [eyeTracking, setEyeTracking] = useState(test.eyeTracking);
  const [zones, setZones] = useState<CorrectZone[]>(test.correctZones);
  const [drawing, setDrawing] = useState(!test.correctZones.length && Boolean(test.image));
  const [status, setStatus] = useState<string>(test.updatedAt ? `Enregistré · ${time(test.updatedAt)}` : "");
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [over, setOver] = useState(false);
  const [pending, startTransition] = useTransition();
  const [review, setReview] = useState<MissionReview | null>(null);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewing, startReview] = useTransition();
  // Source URL (DEC-45) : le robot capture la page, relève ses éléments cliquables et audite son code.
  const [source, setSource] = useState<"maquette" | "url" | "github">(test.imageSource === "url" ? "url" : "maquette");
  const [pageUrl, setPageUrl] = useState(test.sourceUrl ?? "");
  const [elements, setElements] = useState<PageElement[]>(test.pageElements);
  const [audit, setAudit] = useState<AuditIssue[]>(test.audit);
  const [capturing, setCapturing] = useState(false);

  async function capture() {
    setError(null);
    setCapturing(true);
    try {
      const res = await fetch(`/api/tests/${test.id}/capture`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: pageUrl, format }),
      });
      const json = (await res.json()) as { image?: string; w?: number; h?: number; title?: string; url?: string; elements?: PageElement[]; audit?: AuditIssue[]; error?: string };
      if (!res.ok || !json.image) throw new Error(json.error ?? "Capture impossible");
      setImage({ file: json.image, w: json.w!, h: json.h!, name: "Capture du robot" });
      setElements(json.elements ?? []);
      setAudit(json.audit ?? []);
      if (json.title && title === "Nouveau test") setTitle(json.title.slice(0, 80));
      setZones([]);
      setDrawing(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Capture impossible");
    } finally {
      setCapturing(false);
    }
  }
  const fileInput = useRef<HTMLInputElement>(null);
  const first = useRef(true);

  // Enregistrement automatique, 600 ms après la dernière modification.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setStatus("Modifications…");
    const t = setTimeout(async () => {
      const res = await saveMissionAction(test.id, { title, format, mission, missionShort, correctZones: zones, guessLabel, eyeTracking });
      if (res.ok && res.savedAt) setStatus(`Enregistré · ${time(res.savedAt)}`);
      else setError(res.error ?? "Enregistrement impossible");
    }, 600);
    return () => clearTimeout(t);
  }, [test.id, title, format, mission, missionShort, zones, guessLabel, eyeTracking]);

  async function upload(file: File) {
    setError(null);
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setError("Formats acceptés : PNG, JPEG ou WebP. Exporte ton écran depuis Figma en PNG.");
      return;
    }
    setUploading(true);
    try {
      const bitmap = await createImageBitmap(file);
      const body = new FormData();
      body.set("file", file);
      body.set("w", String(bitmap.width));
      body.set("h", String(bitmap.height));
      const res = await fetch(`/api/tests/${test.id}/image`, { method: "POST", body });
      const json = (await res.json()) as { image?: string; w?: number; h?: number; error?: string };
      if (!res.ok || !json.image) throw new Error(json.error ?? "Import impossible");
      setImage({ file: json.image, w: json.w!, h: json.h!, name: file.name });
      setFormat(json.w! > json.h! ? "desktop" : "mobile");
      setZones([]);
      setDrawing(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Import impossible");
    } finally {
      setUploading(false);
    }
  }

  const missing = [!image.file && "une maquette", !mission.trim() && "une mission", !zones.length && "la bonne réponse"].filter(Boolean) as string[];
  const shotWidth = format === "mobile" ? 320 : "100%";

  return (
    <main className="page split">
      <section className="main" aria-label="Maquette">
        {test.imageSource === "ia" && image.file && (
          <p className="callout" role="note">
            <strong>Maquette retouchée par l&apos;IA.</strong> Vérifie chaque texte et chaque chiffre avant de parier : un modèle d&apos;image peut écrire une faute ou un faux
            prix. Remplace-la par ta propre v2 si besoin.
          </p>
        )}
        {image.file ? (
          <>
            <div className="row" style={{ gap: 8 }}>
              <button className={drawing ? "btn sm" : "btn2 sm"} aria-pressed={drawing} onClick={() => setDrawing((d) => !d)}>
                ▭ {drawing ? "Dessine la bonne réponse sur la maquette" : zones.length ? "Dessiner un autre chemin juste" : "Dessiner la bonne réponse"}
              </button>
              {drawing && (
                <span className="muted" style={{ fontSize: 13 }}>
                  {source === "url" && elements.length
                    ? "Clique sur un élément en pointillés : la zone l'épouse. Ou glisse pour tracer un cadre. Au clavier : Tab jusqu'à la maquette, puis Espace et Entrée."
                    : "Glisse pour tracer un cadre, ou clique sur l'élément. Au clavier : Tab jusqu'à la maquette, flèches, puis Entrée."}
                </span>
              )}
            </div>
            <div className="card graph stage">
              <DrawableShot
                image={image.file}
                imageW={image.w}
                imageH={image.h}
                format={format}
                width={shotWidth}
                drawing={drawing}
                snapRects={source === "url" ? elements : []}
                label="Maquette : dessine la zone de la bonne réponse"
                onDraw={(r, name) => {
                  const label = name ? `« ${name.slice(0, 50)} »` : "";
                  setZones((z) => [...z, { x: r.x, y: r.y, w: r.w, h: r.h, label: label || (z.length ? `chemin ${z.length + 1}` : "la bonne réponse") }].slice(0, 4));
                  setDrawing(false);
                }}
              >
                {zones.map((z, i) => (
                  <ZoneBox key={i} rect={z} kind="correct" tag={zones.length > 1 ? `Bonne réponse ${i + 1}` : "Bonne réponse"} tagBelow />
                ))}
              </DrawableShot>
            </div>
            <p className="muted" style={{ fontSize: 13 }}>
              La zone en pointillés est la bonne réponse. Un clic dedans (à un doigt près) compte comme une réussite.
            </p>
          </>
        ) : source === "url" ? (
          <UrlForm url={pageUrl} setUrl={setPageUrl} format={format} capturing={capturing} onCapture={capture} />
        ) : source === "github" ? (
          <GithubCard />
        ) : (
          <label
            className={`dropzone${over ? " over" : ""}`}
            onDragOver={(e) => {
              e.preventDefault();
              setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setOver(false);
              const f = e.dataTransfer.files[0];
              if (f) void upload(f);
            }}
          >
            <span className="lab">Ta maquette</span>
            <strong className="disp" style={{ fontSize: 24 }}>
              {uploading ? "Import en cours…" : "Glisse ici la capture de ton écran"}
            </strong>
            <span className="muted">PNG, JPEG ou WebP, 10 Mo maximum. Un écran à la fois : on mesure le premier clic.</span>
            <span className="btn2 sm">Choisir un fichier</span>
            <input
              ref={fileInput}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void upload(f);
              }}
            />
          </label>
        )}
      </section>

      <section className="side" aria-label="Réglages du test">
        <div className="stack">
          <span className="lab">Ce que tu testes</span>
          <div className="seg" role="group" aria-label="Source du test">
            <button aria-pressed={source === "maquette"} onClick={() => setSource("maquette")}>
              Maquette
            </button>
            <button aria-pressed={source === "url"} onClick={() => setSource("url")}>
              URL
            </button>
            <button aria-pressed={source === "github"} onClick={() => setSource("github")}>
              GitHub
            </button>
          </div>
          {image.file && (
            <div className="card row" style={{ padding: 12, gap: 12, flexWrap: "nowrap" }}>
              <div className="soft" style={{ width: 44, height: 44, flex: "none", background: "#F4F2ED" }} aria-hidden="true" />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{image.name}</div>
                <div className="mono muted" style={{ fontSize: 12 }}>
                  {image.w} × {image.h} px
                </div>
              </div>
              {source === "url" ? (
                <button className="btn2 sm" onClick={() => void capture()} disabled={capturing || !pageUrl}>
                  {capturing ? "Capture…" : "Recapturer"}
                </button>
              ) : (
                <button className="btn2 sm" onClick={() => fileInput.current?.click()} disabled={uploading}>
                  {uploading ? "Import…" : "Remplacer"}
                </button>
              )}
              <input
                ref={fileInput}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void upload(f);
                }}
              />
            </div>
          )}
        </div>

        {source === "url" && image.file && (
          <div className="stack">
            <label htmlFor="page-url" className="lab">
              Page capturée
            </label>
            <input id="page-url" className="field mono" style={{ fontSize: 13 }} value={pageUrl} onChange={(e) => setPageUrl(e.target.value)} />
            {audit.length > 0 ? (
              <div className="card stack" style={{ padding: 14, gap: 10 }}>
                <span className="lab">Ce que le robot a lu dans le code</span>
                {audit.map((a) => (
                  <details key={a.code}>
                    <summary style={{ fontSize: 14, cursor: "pointer" }}>
                      <strong className="mono">{a.count}</strong> {a.label} <span className="muted mono">· WCAG {a.wcag}</span>
                    </summary>
                    <ul className="muted" style={{ fontSize: 13, margin: "6px 0 0", paddingLeft: 18 }}>
                      {a.examples.map((x, i) => (
                        <li key={i}>{x}</li>
                      ))}
                    </ul>
                  </details>
                ))}
              </div>
            ) : (
              <p className="muted" style={{ fontSize: 13 }}>
                Le robot n&apos;a rien relevé dans le code de cet écran. {elements.length} élément{elements.length > 1 ? "s" : ""} cliquable{elements.length > 1 ? "s" : ""}.
              </p>
            )}
          </div>
        )}

        <div className="stack">
          <span className="lab">Format</span>
          <div className="seg" role="group" aria-label="Format de la maquette">
            <button aria-pressed={format === "mobile"} onClick={() => setFormat("mobile")}>
              Mobile
            </button>
            <button aria-pressed={format === "desktop"} onClick={() => setFormat("desktop")}>
              Ordinateur
            </button>
          </div>
          {format === "desktop" && (
            <p className="muted" style={{ fontSize: 13 }}>
              En séance live, les participants testent sur leur téléphone : un écran d&apos;ordinateur réduit fausse la taille des cibles.
            </p>
          )}
        </div>

        <div className="stack">
          <label htmlFor="title" className="lab">
            Nom du test
          </label>
          <input id="title" className="field" value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} />
        </div>

        <div className="stack">
          <label htmlFor="mission" className="lab">
            Mission donnée aux participants
          </label>
          <textarea id="mission" rows={3} className="field" style={{ fontSize: 16 }} maxLength={200} value={mission} onChange={(e) => setMission(e.target.value)} />
          <div className="mono muted" style={{ fontSize: 12, textAlign: "right" }}>
            {mission.length} / 200
          </div>
          <p className="note">
            Décris un <strong>objectif</strong>, pas un bouton. Si ta mission reprend un mot écrit sur la maquette, elle souffle la réponse.
          </p>
          <button
            className="btn2 sm"
            style={{ alignSelf: "flex-start" }}
            disabled={!hasKey || !image.file || !mission.trim() || reviewing}
            title={!hasKey ? "Clé OpenRouter absente" : !image.file ? "Importe d'abord la maquette" : undefined}
            onClick={() =>
              startReview(async () => {
                setReviewError(null);
                const res = await reviewMissionAction(test.id, mission);
                if (res.ok) setReview(res.review);
                else setReviewError(res.error);
              })
            }
          >
            {reviewing ? "Relecture…" : "Faire relire par l'IA"}
          </button>
          {reviewError && (
            <p role="alert" className="muted" style={{ fontSize: 13 }}>
              {reviewError}
            </p>
          )}
          {review && (
            <div className="card stack" style={{ padding: 14, gap: 10 }} aria-live="polite">
              <div className="row" style={{ justifyContent: "space-between" }}>
                <span className="lab">Relecture IA</span>
                <span className={`chip${review.verdict === "ok" ? " ink" : " dash"}`}>{review.verdict === "ok" ? "Mission claire" : "À revoir"}</span>
              </div>
              {review.problemes.map((p, i) => (
                <div key={i} className="stack" style={{ gap: 2 }}>
                  <strong style={{ fontSize: 14 }}>{PROBLEM_LABELS[p.type] ?? "À revoir"}</strong>
                  <span style={{ fontSize: 14 }}>{p.explication}</span>
                  {p.extrait && (
                    <span className="mono muted" style={{ fontSize: 12 }}>
                      « {p.extrait} »
                    </span>
                  )}
                </div>
              ))}
              {review.verdict !== "ok" && review.proposition && review.proposition !== mission.trim() && (
                <div className="stack" style={{ gap: 8, borderTop: "1px solid #D9D6CF", paddingTop: 10 }}>
                  <span className="lab">Proposition</span>
                  <p style={{ fontSize: 15 }}>{review.proposition}</p>
                  <div className="row">
                    <button
                      className="btn sm"
                      onClick={() => {
                        setMission(review.proposition);
                        setReview(null);
                      }}
                    >
                      Utiliser cette version
                    </button>
                    <button className="btn2 sm" onClick={() => setReview(null)}>
                      Garder la mienne
                    </button>
                  </div>
                </div>
              )}
              <span className="muted" style={{ fontSize: 12 }}>
                L&apos;IA propose, tu décides. Rien n&apos;est changé sans ton clic.
              </span>
            </div>
          )}
        </div>

        <div className="stack">
          <label htmlFor="short" className="lab">
            Rappel pendant le test
          </label>
          <input id="short" className="field" maxLength={48} placeholder="Ex. : coût total, 50 participants" value={missionShort} onChange={(e) => setMissionShort(e.target.value)} />
          <span className="muted" style={{ fontSize: 13 }}>
            Affiché dans la barre grise au-dessus de la maquette, sur le téléphone.
          </span>
        </div>

        <div className="stack">
          <span className="lab" id="lab-guess">
            Troisième bouton de confiance
          </span>
          <div className="seg" role="group" aria-labelledby="lab-guess">
            <button aria-pressed={guessLabel === "devine"} onClick={() => setGuessLabel("devine")}>
              J&apos;ai deviné
            </button>
            <button aria-pressed={guessLabel === "hasard"} onClick={() => setGuessLabel("hasard")}>
              Au hasard
            </button>
          </div>
          <span className="muted" style={{ fontSize: 13 }}>
            « J&apos;ai deviné » est plus franc, « Au hasard » moins gênant à avouer. Les deux comptent comme « hésitant ». Pour trancher, fais deux séances
            et compare la part de « sûrs » : c&apos;est le rôle d&apos;Angle mort.
          </span>
        </div>

        <div className="stack">
          <label className="row" style={{ gap: 10, flexWrap: "nowrap", alignItems: "flex-start" }}>
            <input type="checkbox" checked={eyeTracking} onChange={(e) => setEyeTracking(e.target.checked)} style={{ width: 20, height: 20, accentColor: "#121212", marginTop: 2 }} />
            <span className="stack" style={{ gap: 4 }}>
              <strong style={{ fontSize: 14 }}>Proposer le suivi du regard (expérimental)</strong>
              <span className="muted" style={{ fontSize: 13 }}>
                Le participant peut accepter qu&apos;on estime où il regarde avant de cliquer. Tout est calculé sur son appareil ; seule la trace du regard sur
                la maquette est envoyée. La caméra exige une page en HTTPS : pour une séance live, lance la salle avec <code>npm run salle:https</code>.
              </span>
            </span>
          </label>
        </div>

        {versions.length > 0 && <VersionPicker testId={test.id} value={test.parentId} options={versions} />}

        <div className="stack">
          <span className="lab">Bonne réponse</span>
          {zones.length === 0 ? (
            <div className="card" style={{ padding: 12, fontSize: 14 }}>
              {image.file ? "Dessine-la sur la maquette." : "Importe d'abord ta maquette."}
            </div>
          ) : (
            zones.map((z, i) => (
              <div key={i} className="card row" style={{ padding: 12, gap: 8, flexWrap: "nowrap" }}>
                <span className="chip ink">{i + 1}</span>
                <label className="sr-only" htmlFor={`z${i}`}>
                  Nom de la zone {i + 1}
                </label>
                <input
                  id={`z${i}`}
                  className="field"
                  style={{ padding: "8px 10px" }}
                  value={z.label}
                  maxLength={60}
                  onChange={(e) => setZones((all) => all.map((zz, j) => (j === i ? { ...zz, label: e.target.value } : zz)))}
                />
                <button className="btn2 sm" aria-label={`Supprimer la zone ${i + 1}`} onClick={() => setZones((all) => all.filter((_, j) => j !== i))}>
                  ✕
                </button>
              </div>
            ))
          )}
          {zones.length > 0 && zones.length < 4 && (
            <button className="btn2 sm thin dash" style={{ alignSelf: "flex-start" }} onClick={() => setDrawing(true)}>
              + Autre chemin juste
            </button>
          )}
        </div>

        {error && (
          <p role="alert" className="callout" style={{ borderLeftColor: "#B23C00" }}>
            {error}
          </p>
        )}

        <div className="footer-bar">
          <span className="mono muted" style={{ fontSize: 12 }} aria-live="polite">
            {status}
          </span>
          <button
            className="btn"
            disabled={missing.length > 0 || pending}
            onClick={() =>
              startTransition(async () => {
                const res = await saveMissionAction(test.id, { title, format, mission, missionShort, correctZones: zones, guessLabel, eyeTracking });
                if (!res.ok) setError(res.error ?? "Enregistrement impossible");
                else router.push(`/tests/${test.id}/pari`);
              })
            }
          >
            Suivant : ton pari →
          </button>
        </div>
        {missing.length > 0 && (
          <p className="muted" style={{ fontSize: 13, marginTop: -12, textAlign: "right" }}>
            Il manque {missing.join(", ")}.
          </p>
        )}
        <form action={deleteTestAction.bind(null, test.id)}>
          <button className="btn2 sm thin" style={{ borderColor: "transparent", textDecoration: "underline", padding: 0 }}>
            Supprimer ce brouillon
          </button>
        </form>
      </section>
    </main>
  );
}

function UrlForm({ url, setUrl, format, capturing, onCapture }: { url: string; setUrl: (u: string) => void; format: Format; capturing: boolean; onCapture: () => void }) {
  return (
    <form
      className="dropzone"
      style={{ cursor: "default", alignItems: "stretch", textAlign: "left" }}
      onSubmit={(e) => {
        e.preventDefault();
        onCapture();
      }}
    >
      <span className="lab">Une page en ligne</span>
      <strong className="disp" style={{ fontSize: 24 }}>
        {capturing ? "Le robot ouvre la page…" : "Colle l'adresse de la page à tester"}
      </strong>
      <label htmlFor="url-a-capturer" className="sr-only">
        Adresse de la page
      </label>
      <input id="url-a-capturer" className="field mono" type="url" inputMode="url" placeholder="https://" value={url} onChange={(e) => setUrl(e.target.value)} required />
      <span className="muted" style={{ fontSize: 14 }}>
        Un robot l&apos;ouvre comme {format === "mobile" ? "un téléphone (390 × 844)" : "un ordinateur (1440 × 900)"} et capture l&apos;écran tel qu&apos;il s&apos;affiche
        à l&apos;ouverture : c&apos;est ce que voit un participant avant son premier geste. Il relève aussi les éléments cliquables et audite le code. Pages
        publiques seulement.
      </span>
      <button className="btn" style={{ alignSelf: "flex-start" }} disabled={capturing || !url}>
        {capturing ? "Capture…" : "Capturer la page"}
      </button>
    </form>
  );
}

function GithubCard() {
  return (
    <div className="dropzone" style={{ cursor: "default" }}>
      <span className="lab">Un dépôt GitHub</span>
      <strong className="disp" style={{ fontSize: 24 }}>
        Laisse l&apos;IA proposer quoi tester
      </strong>
      <span className="muted" style={{ maxWidth: 480 }}>
        Angle mort lit ton dépôt public (sans le copier), repère les écrans et propose les missions les plus utiles. Tu choisis, le robot capture la préproduction.
      </span>
      <Link className="btn" href="/tests/github">
        Analyser un dépôt
      </Link>
    </div>
  );
}
