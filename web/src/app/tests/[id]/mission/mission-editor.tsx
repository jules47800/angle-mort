"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { DrawableShot } from "@/components/drawable-shot";
import { ZoneBox } from "@/components/shot";
import type { CorrectZone, Format, MissionReview, Test } from "@/lib/types";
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

export function MissionEditor({ test, hasKey }: { test: Test; hasKey: boolean }) {
  const router = useRouter();
  const [image, setImage] = useState({ file: test.image, w: test.imageW ?? 0, h: test.imageH ?? 0, name: !test.image ? "" : test.imageSource === "ia" ? "Retouchée par l'IA, à vérifier" : test.imageSource === "demo" ? "Maquette de démo" : "Maquette importée" });
  const [title, setTitle] = useState(test.title);
  const [format, setFormat] = useState<Format>(test.format);
  const [mission, setMission] = useState(test.mission);
  const [missionShort, setMissionShort] = useState(test.missionShort);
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
      const res = await saveMissionAction(test.id, { title, format, mission, missionShort, correctZones: zones });
      if (res.ok && res.savedAt) setStatus(`Enregistré · ${time(res.savedAt)}`);
      else setError(res.error ?? "Enregistrement impossible");
    }, 600);
    return () => clearTimeout(t);
  }, [test.id, title, format, mission, missionShort, zones]);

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
            prix. Remplace-la par ta propre v2 si besoin (DEC-20).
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
                  Glisse pour tracer un cadre, ou clique sur l&apos;élément.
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
                label="Maquette : dessine la zone de la bonne réponse"
                onDraw={(r) => {
                  setZones((z) => [...z, { ...r, label: z.length ? `chemin ${z.length + 1}` : "la bonne réponse" }].slice(0, 4));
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
            <span className="muted">PNG, JPEG ou WebP, 10 Mo maximum. Un écran à la fois : on mesure le premier clic (DEC-14).</span>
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
            <button aria-pressed="true">Maquette</button>
            <button disabled title="Bientôt : un robot capture les pages publiques (DEC-19)">
              URL <span className="chip dash" style={{ fontSize: 9, padding: "2px 5px" }}>Bientôt</span>
            </button>
            <button disabled title="Bientôt : lecture du code et de la préproduction (DEC-19)">
              GitHub <span className="chip dash" style={{ fontSize: 9, padding: "2px 5px" }}>Bientôt</span>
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
              <button className="btn2 sm" onClick={() => fileInput.current?.click()} disabled={uploading}>
                {uploading ? "Import…" : "Remplacer"}
              </button>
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
              En séance live, les participants testent sur leur téléphone : un écran d&apos;ordinateur réduit fausse la taille des cibles (Q-02).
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
                const res = await saveMissionAction(test.id, { title, format, mission, missionShort, correctZones: zones });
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
