"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

/*
 * Formulaire du studio (DEC-61). Une seule décision par ligne, dans l'ordre où on la prend :
 * d'où vient l'interface, sur quel appareil on la teste, ce qu'on veut vérifier (facultatif).
 * Les quatre sources restent visibles d'un coup (reconnaître plutôt que se souvenir) ; GitHub d'abord,
 * parce que c'est la source la plus riche : le code donne les vrais textes, les vrais liens et les vrais écrans.
 */

type Kind = "github" | "url" | "code" | "images";

const KINDS: { id: Kind; label: string }[] = [
  { id: "github", label: "Dépôt GitHub" },
  { id: "url", label: "Page web" },
  { id: "code", label: "Code" },
  { id: "images", label: "Captures" },
];

const HELP: Record<Kind, string> = {
  github: "Dépôt public. L'IA lit les écrans (routes) et leurs composants, sans rien copier d'autre. 60 lectures GitHub par heure sans compte.",
  url: "Page publique. Un robot l'ouvre, relève le texte, les styles et les liens internes, et suit ceux qui mènent aux écrans utiles.",
  code: "Colle un ou plusieurs écrans (HTML, JSX, Vue, Svelte…). Sépare les fichiers par une ligne « // fichier : nom ».",
  images: "Jusqu'à 6 captures, dans l'ordre du parcours. L'IA relit chaque texte sur l'image ; les liens entre écrans sont déduits.",
};

export function StudioForm({ hasKey }: { hasKey: boolean }) {
  const router = useRouter();
  const [kind, setKind] = useState<Kind>("github");
  const [value, setValue] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [format, setFormat] = useState<"mobile" | "desktop">("mobile");
  const [focus, setFocus] = useState("");
  const [share, setShare] = useState(true);
  const [panel, setPanel] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const ready = hasKey && (kind === "images" ? files.length > 0 : value.trim().length > 0);

  const addFiles = (list: FileList | null) => {
    if (!list) return;
    const ok = [...list].filter((f) => ["image/png", "image/jpeg", "image/webp"].includes(f.type));
    if (ok.length < list.length) setError("Formats acceptés : PNG, JPEG ou WebP.");
    setFiles((cur) => [...cur, ...ok].slice(0, 6));
  };

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      let res: Response;
      if (kind === "images") {
        const body = new FormData();
        files.forEach((f) => body.append("files", f));
        body.set("format", format);
        body.set("focus", focus);
        body.set("share", share ? "1" : "0");
        body.set("panel", panel ? "1" : "0");
        res = await fetch("/api/tests/studio", { method: "POST", body });
      } else {
        res = await fetch("/api/tests/studio", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type: kind, value, format, focus, share, panel }),
        });
      }
      const json = (await res.json()) as { id?: string; error?: string };
      if (!res.ok || !json.id) throw new Error(json.error ?? "Lancement impossible");
      router.push(`/tests/studio/${json.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Lancement impossible");
      setBusy(false);
    }
  }

  return (
    <form
      className="card"
      style={{ padding: "26px 28px", display: "flex", flexDirection: "column", gap: 22, maxWidth: 820 }}
      onSubmit={(e) => {
        e.preventDefault();
        if (ready && !busy) void submit();
      }}
    >
      <div className="stack" style={{ gap: 10 }}>
        <span className="lab" id="lab-source">
          1 · D&apos;où vient l&apos;interface ?
        </span>
        <div className="seg" role="group" aria-labelledby="lab-source" style={{ flexWrap: "wrap" }}>
          {KINDS.map((k) => (
            <button type="button" key={k.id} aria-pressed={kind === k.id} onClick={() => setKind(k.id)}>
              {k.label}
            </button>
          ))}
        </div>
        {kind === "github" && (
          <>
            <label htmlFor="src-github" className="sr-only">
              Adresse du dépôt GitHub
            </label>
            <input id="src-github" className="field mono" placeholder="github.com/propriétaire/dépôt" value={value} onChange={(e) => setValue(e.target.value)} autoComplete="off" spellCheck={false} aria-describedby="src-help" />
          </>
        )}
        {kind === "url" && (
          <>
            <label htmlFor="src-url" className="sr-only">
              Adresse de la page
            </label>
            <input id="src-url" className="field mono" type="url" inputMode="url" placeholder="https://" value={value} onChange={(e) => setValue(e.target.value)} aria-describedby="src-help" />
          </>
        )}
        {kind === "code" && (
          <>
            <label htmlFor="src-code" className="sr-only">
              Code de l&apos;interface
            </label>
            <textarea id="src-code" className="field mono" rows={10} style={{ fontSize: 13 }} placeholder={"// fichier : app/page.tsx\nexport default function Page() { … }"} value={value} onChange={(e) => setValue(e.target.value)} aria-describedby="src-help" spellCheck={false} />
            <span className="mono muted" style={{ fontSize: 12, textAlign: "right" }}>
              {value.length.toLocaleString("fr-FR")} / 150 000 caractères
            </span>
          </>
        )}
        {kind === "images" && (
          <label
            className={`dropzone${over ? " over" : ""}`}
            style={{ padding: "26px 20px" }}
            onDragOver={(e) => {
              e.preventDefault();
              setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setOver(false);
              addFiles(e.dataTransfer.files);
            }}
          >
            <strong className="disp" style={{ fontSize: 20 }}>
              Glisse ici tes captures, dans l&apos;ordre du parcours
            </strong>
            <span className="btn2 sm">Choisir des fichiers</span>
            <input ref={input} type="file" multiple accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => addFiles(e.target.files)} aria-describedby="src-help" />
          </label>
        )}
        {kind === "images" && files.length > 0 && (
          <ol className="stack" style={{ gap: 6, margin: 0, paddingLeft: 20, fontSize: 14 }}>
            {files.map((f, i) => (
              <li key={`${f.name}-${i}`}>
                <span className="row" style={{ gap: 8, flexWrap: "nowrap" }}>
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.name}</span>
                  <button type="button" className="linklike muted" aria-label={`Retirer ${f.name}`} onClick={() => setFiles((all) => all.filter((_, j) => j !== i))}>
                    retirer
                  </button>
                </span>
              </li>
            ))}
          </ol>
        )}
        <span id="src-help" className="muted" style={{ fontSize: 13 }}>
          {HELP[kind]}
        </span>
      </div>

      <div className="stack" style={{ gap: 10 }}>
        <span className="lab" id="lab-format">
          2 · Sur quel appareil ?
        </span>
        <div className="seg" role="group" aria-labelledby="lab-format">
          <button type="button" aria-pressed={format === "mobile"} onClick={() => setFormat("mobile")}>
            Téléphone
          </button>
          <button type="button" aria-pressed={format === "desktop"} onClick={() => setFormat("desktop")}>
            Ordinateur
          </button>
        </div>
      </div>

      <div className="stack" style={{ gap: 8 }}>
        <label htmlFor="focus" className="lab">
          3 · Ce que tu veux vérifier <span style={{ textTransform: "none", letterSpacing: 0, fontWeight: 500 }}>(facultatif)</span>
        </label>
        <input id="focus" className="field" maxLength={300} placeholder="Ex. : que les gens trouvent le coût total avant de payer" value={focus} onChange={(e) => setFocus(e.target.value)} />
        <span className="muted" style={{ fontSize: 13 }}>
          Sans précision, l&apos;IA choisit les parcours où une erreur coûte le plus : prix, inscription, paiement, navigation principale.
        </span>
      </div>

      <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0, gap: 8 }}>
        <legend className="lab" style={{ marginBottom: 8 }}>
          4 · Quand c&apos;est prêt
        </legend>
        <label className="row" style={{ gap: 10, flexWrap: "nowrap", fontSize: 15, alignItems: "flex-start" }}>
          <input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} style={{ width: 20, height: 20, accentColor: "#121212", marginTop: 1 }} />
          <span>
            Créer les liens de partage tout de suite
            <span className="muted" style={{ display: "block", fontSize: 13 }}>
              Les tests sont figés à ce moment-là. Décoche pour relire les missions et les liens avant de partager.
            </span>
          </span>
        </label>
        <label className="row" style={{ gap: 10, flexWrap: "nowrap", fontSize: 15 }}>
          <input type="checkbox" checked={panel} onChange={(e) => setPanel(e.target.checked)} style={{ width: 20, height: 20, accentColor: "#121212" }} />
          Lancer le panel IA sur chaque test (environ 0,02 € par test)
        </label>
      </fieldset>

      {error && (
        <p role="alert" className="callout" style={{ borderLeftColor: "#B23C00" }}>
          {error}
        </p>
      )}

      <div className="row" style={{ gap: 16, alignItems: "center" }}>
        <button className="btn" disabled={!ready || busy}>
          {busy ? "Lancement…" : "Recréer et préparer les tests →"}
        </button>
        <span className="muted" style={{ fontSize: 13, maxWidth: 420 }}>
          {hasKey
            ? "Une à cinq minutes. Le coût réel en crédits IA s'affiche à la fin. Tu peux quitter la page : l'analyse continue."
            : "Clé OpenRouter absente : ajoute OPENROUTER_API_KEY dans web/.env.local, puis relance le serveur."}
        </span>
      </div>
    </form>
  );
}
