"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { PrototypeFrame, type FrameMessage } from "@/components/prototype-frame";
import type { PlayerScreen } from "@/components/proto-player";
import { VersionPicker, type VersionOption } from "@/components/version-picker";
import { CLICKABLE, graphOf, shortestPath } from "@/lib/prototype";
import type { Format, Test } from "@/lib/types";
import { deleteTestAction, relinkAction, saveMissionAction, setJourneyAction } from "../../../actions";

/*
 * Éditeur d'un test de parcours (DEC-61). Tout arrive pré-rempli par le studio ; le designer relit et corrige.
 * - « Jouer » : on essaie le parcours comme un participant.
 * - « Relier » : on touche un élément, on choisit l'écran où il mène. Le lien est posé dans le HTML
 *   (attribut data-goto), le serveur nettoie le document et refait le rendu de l'écran.
 * Le chemin le plus court est recalculé à chaque changement : un test sans chemin ne peut pas être parié.
 */

const time = (iso: string) => new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

type Pick = { index: number; label: string; goto: string | null; screen: string };

export function JourneyEditor({
  test,
  proto,
  versions,
}: {
  test: Test;
  proto: { id: string; title: string; html: string; format: Format; screens: PlayerScreen[] };
  versions: VersionOption[];
}) {
  const router = useRouter();
  const [html, setHtml] = useState(proto.html);
  const [mode, setMode] = useState<"play" | "edit">("play");
  const [screen, setScreen] = useState<string | null>(test.startScreen ?? proto.screens[0]?.id ?? null);
  const [shown, setShown] = useState<string | null>(screen);
  const [start, setStart] = useState(test.startScreen ?? proto.screens[0]?.id ?? "");
  const [goals, setGoals] = useState<string[]>(test.goalScreens);
  const [pick, setPick] = useState<Pick | null>(null);
  const [target, setTarget] = useState("");
  const [title, setTitle] = useState(test.title);
  const [mission, setMission] = useState(test.mission);
  const [missionShort, setMissionShort] = useState(test.missionShort);
  const [guessLabel, setGuessLabel] = useState(test.guessLabel);
  const [status, setStatus] = useState(`Enregistré · ${time(test.updatedAt)}`);
  const [error, setError] = useState<string | null>(null);
  const [linking, startLink] = useTransition();
  const [pending, startNext] = useTransition();
  const first = useRef(true);

  const names = useMemo(() => new Map(proto.screens.map((s) => [s.id, s.name])), [proto.screens]);
  const graph = useMemo(() => graphOf(html), [html]);
  const path = start && goals.length ? shortestPath(graph, start, goals) : null;

  // Textes : enregistrement automatique, 600 ms après la dernière frappe.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setStatus("Modifications…");
    const t = setTimeout(async () => {
      const res = await saveMissionAction(test.id, { title, format: test.format, mission, missionShort, correctZones: [], guessLabel });
      if (res.ok && res.savedAt) setStatus(`Enregistré · ${time(res.savedAt)}`);
      else setError(res.error ?? "Enregistrement impossible");
    }, 600);
    return () => clearTimeout(t);
  }, [test.id, test.format, title, mission, missionShort, guessLabel]);

  async function saveJourney(nextStart: string, nextGoals: string[]) {
    setStart(nextStart);
    setGoals(nextGoals);
    setStatus("Modifications…");
    const res = await setJourneyAction(test.id, nextStart, nextGoals);
    if (res.ok) setStatus(`Enregistré · ${time(new Date().toISOString())}`);
    else setError(res.error ?? "Enregistrement impossible");
  }

  function onFrame(m: FrameMessage) {
    if (m.type === "screen") setShown(m.screen);
    if (m.type === "pick" && m.index >= 0) {
      setPick({ index: m.index, label: m.label, goto: m.goto, screen: m.screen });
      setTarget(m.goto ?? "");
    }
  }

  function applyLink() {
    if (!pick) return;
    // Même analyseur HTML que le cadre, même sélecteur : l'index désigne le même élément.
    const doc = new DOMParser().parseFromString(html, "text/html");
    const el = doc.querySelectorAll(CLICKABLE)[pick.index];
    if (!el) return setError("Élément introuvable : recharge la page.");
    if (target) el.setAttribute("data-goto", target);
    else el.removeAttribute("data-goto");
    const next = `<!doctype html>${doc.documentElement.outerHTML}`;
    startLink(async () => {
      setError(null);
      const res = await relinkAction(test.id, next, pick.screen);
      if (!res.ok) return setError(res.error ?? "Lien non enregistré");
      setHtml(next);
      setPick(null);
      setStatus(`Lien enregistré · ${time(new Date().toISOString())}`);
      router.refresh();
    });
  }

  const missing = [!mission.trim() && "une mission", !goals.length && "un écran d'arrivée", goals.length > 0 && !path && "un chemin jusqu'à l'arrivée"].filter(Boolean) as string[];
  const height = proto.format === "mobile" ? 700 : 560;

  return (
    <main className="page split">
      <section className="main" aria-label="Prototype">
        <div className="row" style={{ gap: 10, justifyContent: "space-between" }}>
          <div className="seg" role="group" aria-label="Mode du prototype">
            <button aria-pressed={mode === "play"} onClick={() => { setMode("play"); setPick(null); }}>
              Jouer
            </button>
            <button aria-pressed={mode === "edit"} onClick={() => setMode("edit")}>
              Relier un élément
            </button>
          </div>
          <span className="muted" style={{ fontSize: 13 }}>
            {mode === "play" ? "Fais le parcours comme un participant." : "Touche un élément du prototype, puis choisis où il mène. Pointillés : liens déjà posés."}
          </span>
        </div>
        <div className="row" role="group" aria-label="Écrans du prototype" style={{ gap: 6 }}>
          {proto.screens.map((s) => (
            <button
              key={s.id}
              type="button"
              className={`chip${shown === s.id ? " ink" : ""}${s.origin === "imagine" ? " dash" : ""}`}
              aria-pressed={shown === s.id}
              style={{ cursor: "pointer", minHeight: 28 }}
              onClick={() => {
                setScreen(null);
                requestAnimationFrame(() => setScreen(s.id));
                setShown(s.id);
              }}
            >
              {s.id === start ? "▶ " : ""}
              {s.name}
              {goals.includes(s.id) ? " ◎" : ""}
              {s.origin === "imagine" ? " · imaginé" : ""}
            </button>
          ))}
        </div>
        <div className="card graph stage" style={{ padding: proto.format === "mobile" ? 24 : 16 }}>
          <div
            style={
              proto.format === "mobile"
                ? { width: "min(100%, 410px)", border: "10px solid #121212", borderRadius: 34, overflow: "hidden", background: "#121212" }
                : { width: "100%", border: "1px solid #121212", borderRadius: 6, overflow: "hidden" }
            }
          >
            <div style={{ borderRadius: proto.format === "mobile" ? 24 : 0, overflow: "hidden" }}>
              <PrototypeFrame html={html} format={proto.format} mode={mode} screen={screen} height={height} title="Prototype du test" onMessage={onFrame} reloadKey={mode} />
            </div>
          </div>
        </div>
        <p className="muted" style={{ fontSize: 13 }}>
          ▶ départ · ◎ arrivée · pointillés : écran imaginé par l&apos;IA, à vérifier.
        </p>
      </section>

      <section className="side" aria-label="Réglages du test">
        <div className="stack" style={{ gap: 6 }}>
          <span className="lab">Ce que tu testes</span>
          <div className="card" style={{ padding: 12, fontSize: 14 }}>
            Parcours sur le prototype recréé par l&apos;IA · <strong>{proto.title}</strong>
            <div>
              <Link href={`/tests/studio/${proto.id}`} style={{ fontSize: 13 }}>
                Voir l&apos;analyse et ses autres tests
              </Link>
            </div>
          </div>
        </div>

        {pick && (
          <div className="card stack" style={{ padding: 14, gap: 10, borderWidth: 2 }} role="dialog" aria-label="Relier un élément">
            <span className="lab">Relier · écran {names.get(pick.screen) ?? pick.screen}</span>
            <strong style={{ fontSize: 15 }}>« {pick.label || "élément sans texte"} »</strong>
            <label htmlFor="goto" className="muted" style={{ fontSize: 13 }}>
              Mène à
            </label>
            <select id="goto" className="field" value={target} onChange={(e) => setTarget(e.target.value)}>
              <option value="">Nulle part (lien non reproduit)</option>
              {proto.screens
                .filter((s) => s.id !== pick.screen)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
            </select>
            <div className="row">
              <button className="btn sm" onClick={applyLink} disabled={linking || target === (pick.goto ?? "")}>
                {linking ? "Enregistrement…" : "Enregistrer le lien"}
              </button>
              <button className="btn2 sm" onClick={() => setPick(null)}>
                Annuler
              </button>
            </div>
          </div>
        )}

        <div className="stack">
          <label htmlFor="start" className="lab">
            Écran de départ
          </label>
          <select id="start" className="field" value={start} onChange={(e) => void saveJourney(e.target.value, goals.filter((g) => g !== e.target.value))}>
            {proto.screens.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0, gap: 8 }}>
          <legend className="lab" style={{ marginBottom: 8 }}>
            Écran d&apos;arrivée : la mission est réussie quand on l&apos;atteint
          </legend>
          {proto.screens
            .filter((s) => s.id !== start)
            .map((s) => (
              <label key={s.id} className="row" style={{ gap: 10, flexWrap: "nowrap", fontSize: 15 }}>
                <input
                  type="checkbox"
                  checked={goals.includes(s.id)}
                  onChange={(e) => void saveJourney(start, e.target.checked ? [...goals, s.id] : goals.filter((g) => g !== s.id))}
                  style={{ width: 20, height: 20, accentColor: "#121212" }}
                />
                {s.name}
              </label>
            ))}
          <p className={path ? "mono" : "note"} style={{ fontSize: 13 }} aria-live="polite">
            {!goals.length
              ? "Choisis au moins un écran d'arrivée."
              : path
                ? `Chemin le plus court : ${path.map((id) => names.get(id) ?? id).join(" → ")} (${path.length - 1} clic${path.length > 2 ? "s" : ""})`
                : "Aucun lien ne mène encore du départ à l'arrivée : passe en mode « Relier un élément »."}
          </p>
        </fieldset>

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
          <textarea id="mission" rows={4} className="field" style={{ fontSize: 16 }} maxLength={200} value={mission} onChange={(e) => setMission(e.target.value)} />
          <div className="mono muted" style={{ fontSize: 12, textAlign: "right" }}>
            {mission.length} / 200
          </div>
          <p className="note">
            Un <strong>objectif</strong>, pas un bouton. Si la mission reprend un mot écrit dans l&apos;interface, elle souffle la réponse.
          </p>
          {test.aiNotes && (
            <p className="muted" style={{ fontSize: 13 }}>
              <strong style={{ color: "#121212" }}>Pourquoi l&apos;IA propose ce test :</strong> {test.aiNotes.pourquoi} <strong style={{ color: "#121212" }}>Risque :</strong>{" "}
              {test.aiNotes.risque}
            </p>
          )}
        </div>

        <div className="stack">
          <label htmlFor="short" className="lab">
            Rappel pendant le test
          </label>
          <input id="short" className="field" maxLength={48} value={missionShort} onChange={(e) => setMissionShort(e.target.value)} />
          <span className="muted" style={{ fontSize: 13 }}>
            Affiché dans la barre grise au-dessus du prototype, sur le téléphone.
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
        </div>

        {versions.length > 0 && <VersionPicker testId={test.id} value={test.parentId} options={versions} />}

        {error && (
          <p role="alert" className="callout" style={{ borderLeftColor: "#B23C00" }}>
            {error}
          </p>
        )}

        <div className="footer-bar">
          <span className="mono muted" style={{ fontSize: 12 }} aria-live="polite">
            {status}
          </span>
          <button className="btn" disabled={missing.length > 0 || pending} onClick={() => startNext(() => router.push(`/tests/${test.id}/pari`))}>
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
