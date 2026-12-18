"use client";

import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import { toImage, type GazeSample } from "@/lib/gaze-math";
import { gazeAvailable, GazeTracker } from "@/lib/gaze-tracker";
import { Logo } from "@/components/icons";
import { PrototypeFrame, type FrameMessage } from "@/components/prototype-frame";
import { mediaUrl, rectStyle } from "@/components/shot";
import type { Confidence, CorrectZone, Format, PathStep, SessionMode } from "@/lib/types";
import { confidenceLabel, type GuessLabel } from "@/lib/types";

/*
 * Parcours du participant sur son téléphone (P1 → P5), sans compte (DEC-11).
 * P1, P2, P5 portent la marque ; P3 et P4 sont neutres pour ne pas influencer le clic (DEC-25).
 */

type Step = "chargement" | "close" | "accueil" | "regard" | "calibration" | "mission" | "test" | "fin" | "resultat";

// Calibration du regard : 9 points, puis un point de contrôle au centre.
const CALIB_POINTS = [
  [0.1, 0.1], [0.5, 0.1], [0.9, 0.1],
  [0.1, 0.5], [0.5, 0.5], [0.9, 0.5],
  [0.1, 0.9], [0.5, 0.9], [0.9, 0.9],
].map(([x, y]) => ({ x, y }));
type Result = {
  success: boolean;
  confidence: Confidence;
  x: number;
  y: number;
  correctZones: CorrectZone[];
  n: number;
  successCount: number;
  sureFail: number;
  /** Test de parcours : écrans vus et écrans d'arrivée, par leur nom. */
  journey?: { seen: string[]; goals: string[] } | null;
};

const elapsedSince = (start: number | null) => (start ? performance.now() - start : 0);

const store = {
  get(key: string) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string) {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Navigation privée : le parcours marche quand même, sans reprise possible.
    }
  },
};

export function ParticipantFlow(props: {
  code: string;
  mode: SessionMode;
  open: boolean;
  revealed: boolean;
  mission: string;
  missionShort: string;
  image: string;
  imageW: number;
  imageH: number;
  format: Format;
  guessLabel: GuessLabel;
  eyeTracking: boolean;
  /** Visuels générés (DEC-25), décoratifs : alt vide, ils n'apportent pas d'information. */
  visuals: { accueil: boolean; fin: boolean };
  /** Test de parcours (DEC-61) : le prototype recréé et son écran de départ. */
  journey?: { html: string; start: string } | null;
}) {
  const { code, mode } = props;
  const key = `angle-mort:${code}`;
  const [step, setStep] = useState<Step>("chargement");
  const [token, setToken] = useState<string | null>(null);
  const [tap, setTap] = useState<{ x: number; y: number } | null>(null);
  const [revealed, setRevealed] = useState(props.revealed);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showMission, setShowMission] = useState(false);
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);
  const [withdrawn, setWithdrawn] = useState(false);
  const shownAt = useRef<number | null>(null);
  // Suivi du regard (DEC-52) : la caméra ne s'allume qu'après l'accord, et s'éteint au moment du geste.
  const tracker = useRef<GazeTracker | null>(null);
  const video = useRef<HTMLVideoElement | null>(null);
  const shotRef = useRef<HTMLDivElement | null>(null);
  const gaze = useRef<GazeSample[]>([]);
  const [dot, setDot] = useState<{ x: number; y: number } | null>(null);
  const [gazeNote, setGazeNote] = useState<string | null>(null);
  const [tracking, setTracking] = useState(false);
  // Parcours (DEC-61) : chaque geste dans le prototype, puis « J'ai fini ».
  const journey = props.journey ?? null;
  const steps = useRef<PathStep[]>([]);
  const [finishing, setFinishing] = useState(false);
  // Le chrono d'un parcours part quand le prototype est affiché ; chaque geste est gardé (200 au plus).
  const onFrame = useCallback((m: FrameMessage) => {
    if (m.type === "ready") shownAt.current = performance.now();
    if (m.type === "step" && steps.current.length < 200) steps.current.push({ s: m.s, x: m.x, y: m.y, el: m.el, to: m.to, t: m.t });
  }, []);

  const stopTracker = useCallback(() => {
    tracker.current?.stop();
    tracker.current = null;
    setTracking(false);
  }, []);
  useEffect(() => () => tracker.current?.stop(), []);

  // Calibration : on suit un point des yeux, sans bouger la tête.
  useEffect(() => {
    if (step !== "calibration") return;
    let cancelled = false;
    (async () => {
      video.current ??= document.createElement("video");
      try {
        const t = await GazeTracker.start(video.current);
        if (cancelled) return t.stop();
        const samples: { features: number[][]; target: { x: number; y: number } }[] = [];
        for (const target of CALIB_POINTS) {
          setDot(target);
          await new Promise((r) => setTimeout(r, 450));
          samples.push({ features: await t.collect(900), target });
          if (cancelled) return t.stop();
        }
        const ok = t.calibrate(samples);
        setDot({ x: 0.5, y: 0.5 });
        await new Promise((r) => setTimeout(r, 400));
        const check = (await t.collect(700)).length ? [t.gaze(), t.gaze(), t.gaze()].filter(Boolean) : [];
        const err = check.length ? Math.max(...check.map((g) => Math.hypot(g!.x - 0.5, g!.y - 0.5))) : 1;
        setDot(null);
        if (!ok || err > 0.2) {
          t.stop();
          setGazeNote("Calibration trop imprécise : on continue sans le regard. Ta réponse compte autant.");
        } else {
          tracker.current = t;
          setTracking(true);
        }
      } catch {
        setGazeNote("Caméra indisponible ou refusée : on continue sans le regard.");
      }
      if (!cancelled) setStep("mission");
    })();
    return () => {
      cancelled = true;
    };
  }, [step]);

  // Pendant le test : une estimation toutes les 100 ms, ramenée dans le repère de la maquette.
  useEffect(() => {
    if (step !== "test" || !tracker.current) return;
    gaze.current = [];
    const timer = setInterval(() => {
      if (!tracker.current || !shotRef.current || gaze.current.length >= 300) return;
      const g = tracker.current.gaze();
      if (!g) return;
      const r = shotRef.current.getBoundingClientRect();
      const p = toImage(g, { w: window.innerWidth, h: window.innerHeight }, r);
      if (p) gaze.current.push({ x: p.x, y: p.y, t: Math.round(elapsedSince(shownAt.current)) });
    }, 100);
    return () => clearInterval(timer);
  }, [step]);
  const api = `/api/s/${code}`;

  // Reprise : un participant qui recharge la page retrouve son étape.
  useEffect(() => {
    const saved = store.get(key);
    (async () => {
      if (!saved) return setStep(props.open ? "accueil" : "close");
      try {
        const res = await fetch(`${api}?token=${encodeURIComponent(saved)}`, { cache: "no-store" });
        const s = (await res.json()) as { joined: boolean; answered: boolean; open: boolean; revealed: boolean };
        setRevealed(s.revealed);
        if (s.joined) setToken(saved);
        setStep(s.answered ? "fin" : !s.open ? "close" : s.joined ? "mission" : "accueil");
      } catch {
        setStep("accueil");
      }
    })();
  }, [api, key, props.open]);

  // Le chrono démarre à l'affichage de l'écran (l'image affine ce départ quand elle a fini de charger).
  useEffect(() => {
    if (step === "test") shownAt.current = performance.now();
  }, [step]);

  // En attendant la révélation, on sonde doucement.
  useEffect(() => {
    if (step !== "fin" || revealed) return;
    const t = setInterval(async () => {
      try {
        const res = await fetch(api, { cache: "no-store" });
        const s = (await res.json()) as { revealed: boolean };
        if (s.revealed) setRevealed(true);
      } catch {
        /* on réessaie */
      }
    }, 4000);
    return () => clearInterval(t);
  }, [api, step, revealed]);

  const join = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(api, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "join" }) });
      const json = (await res.json()) as { token?: string; error?: string };
      if (!json.token) throw new Error(json.error ?? "Impossible de rejoindre");
      store.set(key, json.token);
      setToken(json.token);
      setStep(props.eyeTracking && gazeAvailable() ? "regard" : "mission");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Impossible de rejoindre");
    } finally {
      setBusy(false);
    }
  }, [api, key, props.eyeTracking]);

  async function answer(confidence: Confidence) {
    if ((!tap && !journey) || !token) return;
    setBusy(true);
    setError(null);
    try {
      const payload = journey
        ? { action: "answer", token, confidence, path: steps.current, timeMs: elapsedSince(shownAt.current) }
        : { action: "answer", token, ...tap, confidence, timeMs: elapsedSince(shownAt.current), gaze: gaze.current.length ? gaze.current : undefined };
      const res = await fetch(api, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!json.ok) throw new Error(json.error ?? "Réponse non enregistrée");
      stopTracker();
      setStep("fin");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Réponse non enregistrée");
    } finally {
      setBusy(false);
    }
  }

  async function withdraw() {
    setBusy(true);
    try {
      const res = await fetch(api, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: token ?? store.get(key) }),
      });
      if (res.ok) {
        setWithdrawn(true);
        try {
          localStorage.removeItem(key);
        } catch {
          // stockage indisponible : rien à effacer
        }
      }
    } finally {
      setBusy(false);
      setConfirmWithdraw(false);
    }
  }

  async function showResult() {
    setBusy(true);
    try {
      const res = await fetch(`${api}?token=${encodeURIComponent(token ?? store.get(key) ?? "")}&result=1`, { cache: "no-store" });
      const json = (await res.json()) as { result: Result | null };
      if (json.result) {
        setResult(json.result);
        setStep("resultat");
      }
    } finally {
      setBusy(false);
    }
  }

  function onTap(e: MouseEvent<HTMLDivElement>) {
    if (tap) return; // Un seul geste compte (DEC-14).
    if (tracker.current) {
      // Le regard s'arrête au geste : la caméra s'éteint tout de suite.
      stopTracker();
    }
    const b = e.currentTarget.getBoundingClientRect();
    setTap({ x: Math.min(1, Math.max(0, (e.clientX - b.left) / b.width)), y: Math.min(1, Math.max(0, (e.clientY - b.top) / b.height)) });
  }

  if (step === "chargement") return <div className="phone" aria-busy="true" />;

  if (step === "close")
    return (
      <main className="phone">
        <Brand />
        <h1 className="disp" style={{ fontSize: 34, fontWeight: 800, lineHeight: 1.05, marginTop: 24 }}>
          Cette séance est close.
        </h1>
        <p style={{ fontSize: 17 }}>Merci d&apos;être passé. Les réponses sont déjà en route vers la révélation.</p>
      </main>
    );

  if (step === "accueil")
    return (
      <main className="phone">
        <Brand />
        {props.visuals.accueil ? (
          // eslint-disable-next-line @next/next/no-img-element -- visuel statique en WebP, 22 Ko
          <img src="/visuels/accueil-reticule.webp" alt="" width={1200} height={900} style={{ width: "100%", height: "auto", border: "1px solid #121212", marginTop: 8 }} />
        ) : (
          <div className="graph" style={{ aspectRatio: "4 / 3", display: "flex", alignItems: "center", justifyContent: "center", border: "1px solid #121212", marginTop: 8 }} aria-hidden="true">
            <span className="viser" style={{ display: "inline-flex" }}>
              <Logo size={120} />
            </span>
          </div>
        )}
        <h1 className="disp" style={{ fontSize: 36, lineHeight: 1.02, fontWeight: 800, marginTop: 4 }}>
          Une mission.
          <br />
          {journey ? "Fais comme chez toi." : "Un seul geste."}
        </h1>
        {/* Script d'accueil (DEC-12, Krug) : réduire l'anxiété d'évaluation. */}
        <p style={{ fontSize: 17 }}>On teste l&apos;interface, pas toi. Si tu te trompes, c&apos;est sa faute à elle.</p>
        <p className="mono muted" style={{ fontSize: 12, letterSpacing: ".06em" }}>
          {journey ? "2 MIN · ANONYME · RIEN À INSTALLER" : "30 S · ANONYME · RIEN À INSTALLER"}
        </p>
        {/* Information RGPD (DEC-44) : avant de commencer, sans mur de consentement. */}
        <details className="privacy">
          <summary>Ce qu&apos;on garde de ta réponse</summary>
          <ul>
            <li>
              {journey ? "Les écrans que tu parcours, les endroits que tu touches" : "L'endroit que tu touches"}, ton niveau de confiance et le temps mis.
            </li>
            <li>Ni nom, ni e-mail, ni compte, ni cookie publicitaire.</li>
            <li>Un code technique sur ton téléphone, pour reprendre si la page se recharge et pour retirer ta réponse.</li>
            <li>{mode === "link" ? "Seul le designer de ce test voit les réponses, regroupées." : "Les réponses ne s'affichent qu'à la révélation, regroupées, jamais nominatives."} Elles sont supprimées avec le test.</li>
          </ul>
          <p>Tu peux retirer ta réponse à tout moment depuis l&apos;écran de fin.</p>
        </details>
        {error && <p role="alert">{error}</p>}
        <button className="big-btn ink" style={{ marginTop: "auto" }} onClick={join} disabled={busy}>
          {busy ? "Un instant…" : "C'est parti"}
        </button>
      </main>
    );

  if (step === "mission")
    return (
      <main className="phone">
        {gazeNote && (
          <p className="muted" role="status" style={{ fontSize: 13 }}>
            {gazeNote}
          </p>
        )}
        <span className="lab">Ta mission</span>
        <p className="disp" style={{ fontSize: 28, fontWeight: 800, lineHeight: 1.15 }}>
          {props.mission}
        </p>
        {journey ? (
          <div style={{ borderTop: "1px solid #121212", paddingTop: 16, fontSize: 16 }}>
            Un site va s&apos;afficher. <strong>Navigue comme d&apos;habitude jusqu&apos;à accomplir la mission</strong>, puis touche « J&apos;ai fini ». Si tu bloques,
            dis-le : c&apos;est une réponse aussi utile.
          </div>
        ) : (
          <div style={{ borderTop: "1px solid #121212", paddingTop: 16, fontSize: 16 }}>
            Un écran va s&apos;afficher. <strong>Touche l&apos;endroit où tu irais en premier.</strong> Un seul geste compte.
          </div>
        )}
        {props.format === "desktop" && (
          <p className="muted" style={{ fontSize: 14 }}>
            C&apos;est un écran d&apos;ordinateur : tu peux zoomer avec deux doigts avant de toucher.
          </p>
        )}
        <div className="stack" style={{ marginTop: "auto", gap: 10 }}>
          <button className="big-btn ink" onClick={() => setStep("test")}>
            Afficher l&apos;écran
          </button>
          <span className="mono muted" style={{ fontSize: 12, textAlign: "center" }}>
            Le chrono démarre à l&apos;affichage.
          </span>
        </div>
      </main>
    );

  if (step === "regard")
    return (
      <main className="phone">
        <Brand />
        <span className="lab" style={{ marginTop: 16 }}>
          Facultatif · expérimental
        </span>
        <h1 className="disp" style={{ fontSize: 30, lineHeight: 1.05, fontWeight: 800 }}>
          Tu veux nous montrer où tu regardes ?
        </h1>
        <p style={{ fontSize: 16 }}>
          Avec ta caméra, on estime où se posent tes yeux avant ton geste. Ça aide à savoir si une information a été ratée ou mal comprise.
        </p>
        <ul className="muted" style={{ fontSize: 14, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 4, margin: 0 }}>
          <li>Les images de ta caméra ne quittent jamais ton appareil : seul le point regardé, sur la maquette, est envoyé.</li>
          <li>La caméra s&apos;éteint dès que tu touches l&apos;écran.</li>
          <li>Le moteur de détection se télécharge depuis les serveurs de Google (jsDelivr et Google Storage).</li>
          <li>Sans caméra, ta réponse compte exactement autant.</li>
        </ul>
        <div className="stack" style={{ marginTop: "auto", gap: 10 }}>
          <button className="big-btn ink" onClick={() => setStep("calibration")}>
            Oui, activer la caméra
          </button>
          <button className="big-btn" style={{ background: "transparent" }} onClick={() => setStep("mission")}>
            Non merci, continuer
          </button>
        </div>
      </main>
    );

  if (step === "calibration")
    return (
      <div style={{ position: "fixed", inset: 0, background: "#F4F2ED" }} className="graph">
        <p className="disp" style={{ position: "absolute", top: "40%", left: 0, right: 0, textAlign: "center", fontSize: 22, fontWeight: 700 }} aria-live="polite">
          {dot ? "Suis le point des yeux, sans bouger la tête." : "La caméra démarre…"}
        </p>
        {dot && (
          <span
            aria-hidden="true"
            style={{ position: "absolute", left: `${dot.x * 100}%`, top: `${dot.y * 100}%`, transform: "translate(-50%, -50%)", width: 28, height: 28, borderRadius: "50%", background: "#121212", boxShadow: "0 0 0 8px rgba(18,18,18,.15)" }}
          />
        )}
      </div>
    );

  if (step === "test" && journey) {
    return (
      <div className="neutre" style={{ height: "100dvh", display: "flex", flexDirection: "column" }}>
        <div className="neutre-bar">
          <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }}>Mission : {props.missionShort}</span>
          <span style={{ display: "flex", gap: 6, flex: "none", alignItems: "center" }}>
            <button aria-label="Relire la mission" aria-expanded={showMission} onClick={() => setShowMission((v) => !v)}>
              ⓘ
            </button>
            {/* Toujours à portée, jamais dans le prototype : finir est une décision du participant. */}
            <button className="neutre-done" onClick={() => setFinishing(true)}>
              J&apos;ai fini
            </button>
          </span>
        </div>
        {showMission && (
          <div role="dialog" aria-label="Ta mission" style={{ background: "#fff", padding: "14px 16px", fontSize: 16, borderBottom: "1px solid #3A3A3A" }}>
            {props.mission}
          </div>
        )}
        <div style={{ flex: 1, minHeight: 0 }}>
          <PrototypeFrame html={journey.html} format={props.format} mode="play" screen={journey.start} height="100%" title="Le site à tester" onMessage={onFrame} />
        </div>
        {finishing && (
          <>
            <div className="sheet-backdrop" aria-hidden="true" onClick={() => setFinishing(false)} />
            <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="conf-title">
              {/* Confiance demandée à la fin, jamais avant (DEC-05) : « sûr d'avoir réussi » mais raté = l'angle mort. */}
              <h2 id="conf-title" style={{ margin: "0 0 4px", fontSize: 22, lineHeight: 1.25 }}>
                Quelle confiance as-tu d&apos;avoir accompli la mission ?
              </h2>
              {(["sur", "pense", "devine"] as const).map((c, i) => (
                <button key={c} className="nb" autoFocus={i === 0} disabled={busy} onClick={() => answer(c)}>
                  {confidenceLabel(c, props.guessLabel)}
                </button>
              ))}
              <button className="nb" disabled={busy} onClick={() => answer("devine")} style={{ background: "transparent" }}>
                Je n&apos;ai pas réussi
              </button>
              <button className="linkish muted" style={{ fontSize: 14, alignSelf: "center", fontWeight: 500 }} onClick={() => setFinishing(false)}>
                Continuer le parcours
              </button>
              {error && (
                <p role="alert" style={{ fontSize: 14 }}>
                  {error}
                </p>
              )}
            </div>
          </>
        )}
      </div>
    );
  }

  if (step === "test")
    return (
      <div className="neutre">
        <div className="neutre-bar">
          <span style={{ display: "flex", gap: 10, minWidth: 0, alignItems: "center" }}>
            <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>Mission : {props.missionShort}</span>
            {/* Toujours visible, jamais tronqué : le participant doit savoir que la caméra tourne. */}
            {tracking && <span style={{ flex: "none", fontWeight: 500 }}>● regard suivi</span>}
          </span>
          <button aria-label="Relire la mission" aria-expanded={showMission} onClick={() => setShowMission((v) => !v)}>
            ⓘ
          </button>
        </div>
        {showMission && (
          <div role="dialog" aria-label="Ta mission" style={{ position: "sticky", top: 44, zIndex: 4, background: "#fff", padding: "14px 16px", fontSize: 16, borderBottom: "1px solid #3A3A3A" }}>
            {props.mission}
          </div>
        )}
        <div style={{ padding: "8px 15px 40px", maxWidth: 480, margin: "0 auto" }}>
          <div
            ref={shotRef}
            onClick={onTap}
            style={{ position: "relative", width: "100%", aspectRatio: `${props.imageW} / ${props.imageH}`, borderRadius: 6, overflow: "hidden", cursor: "pointer", background: "#fff" }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- coordonnées exactes du toucher */}
            <img
              src={mediaUrl(props.image)}
              alt="L'écran à tester"
              width={props.imageW}
              height={props.imageH}
              draggable={false}
              onLoad={() => (shownAt.current = performance.now())}
              style={{ width: "100%", height: "auto", userSelect: "none", pointerEvents: "none" }}
            />
            {tap && <div className="tapmark" style={{ left: `${tap.x * 100}%`, top: `${tap.y * 100}%` }} aria-hidden="true" />}
          </div>
        </div>
        {tap && (
          <>
            <div className="sheet-backdrop" aria-hidden="true" />
            <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="conf-title">
              {/* Confiance demandée après le clic, jamais avant (DEC-05), dans la zone du pouce. */}
              <h2 id="conf-title" style={{ margin: "0 0 4px", fontSize: 22, lineHeight: 1.25 }}>
                Quelle confiance as-tu dans ton choix ?
              </h2>
              {(["sur", "pense", "devine"] as const).map((c, i) => (
                <button key={c} className="nb" autoFocus={i === 0} disabled={busy} onClick={() => answer(c)}>
                  {confidenceLabel(c, props.guessLabel)}
                </button>
              ))}
              {error && (
                <p role="alert" style={{ fontSize: 14 }}>
                  {error}
                </p>
              )}
            </div>
          </>
        )}
      </div>
    );

  if (step === "fin")
    return (
      <main className="phone">
        <div className="disp" style={{ marginTop: 24, fontSize: 60, fontWeight: 800, lineHeight: 1 }}>
          Merci !
        </div>
        <p className="disp" style={{ fontSize: 21, fontWeight: 700, lineHeight: 1.25 }}>
          {mode === "live" ? "Lève les yeux vers l'écran. C'est le designer qui va transpirer." : "Ta réponse est enregistrée. Le designer la découvrira avec celles des autres."}
        </p>
        {props.visuals.fin && mode === "live" ? (
          // eslint-disable-next-line @next/next/no-img-element -- visuel statique en WebP
          <img src="/visuels/fin-salle.webp" alt="" width={1200} height={1200} style={{ width: "100%", height: "auto", border: "1px solid #121212" }} />
        ) : (
          <div className="graph" style={{ aspectRatio: "1", border: "1px solid #121212", display: "flex", alignItems: "center", justifyContent: "center" }} aria-hidden="true">
            <span className="mono" style={{ fontSize: 64, fontWeight: 700, letterSpacing: "-.04em" }}>
              {revealed ? "✓" : "…"}
            </span>
          </div>
        )}
        <div className="stack" style={{ marginTop: "auto", gap: 8 }}>
          <span className="mono muted" style={{ fontSize: 12, textAlign: "center" }} aria-live="polite">
            {revealed ? "C'EST RÉVÉLÉ" : "APRÈS LA RÉVÉLATION"}
          </span>
          {/* Résultat personnel seulement à la demande (DEC-21). */}
          <button className="big-btn" style={{ background: "transparent" }} disabled={!revealed || busy || withdrawn} onClick={showResult}>
            Voir mon résultat
          </button>
          <span className="muted" style={{ fontSize: 13, textAlign: "center" }}>
            Seulement si tu le demandes.
          </span>
          {withdrawn ? (
            <p role="status" className="muted" style={{ fontSize: 13, textAlign: "center" }}>
              Ta réponse a été retirée. Merci quand même !
            </p>
          ) : confirmWithdraw ? (
            <div className="row" style={{ justifyContent: "center", gap: 8 }} role="group" aria-label="Confirmer le retrait">
              <span style={{ fontSize: 13 }}>Retirer ta réponse ?</span>
              <button className="btn2 sm" onClick={() => setConfirmWithdraw(false)}>
                Non
              </button>
              <button className="btn sm" onClick={withdraw} disabled={busy}>
                Oui, la retirer
              </button>
            </div>
          ) : (
            <button className="linkish muted" style={{ fontSize: 13, alignSelf: "center", fontWeight: 500 }} onClick={() => setConfirmWithdraw(true)}>
              Retirer ma réponse
            </button>
          )}
        </div>
      </main>
    );

  // Résultat personnel
  const r = result!;
  const sure = r.confidence === "sur";
  if (r.journey)
    return (
      <main className="phone">
        <span className="lab">Ton résultat</span>
        <h1 className="disp" style={{ fontSize: 34, fontWeight: 800, lineHeight: 1.05 }}>
          {r.success ? "Mission accomplie." : "Pas jusqu'au bout."}
        </h1>
        <p style={{ fontSize: 17 }}>
          {r.success && sure && "Et tu le savais."}
          {r.success && !sure && "Même en hésitant : tu as atteint le bon écran."}
          {!r.success && sure && `Tu pensais avoir réussi : tu fais partie des ${r.sureFail} personnes dans l'angle mort. C'est le site qui t'a piégé, pas toi.`}
          {!r.success && !sure && "Tu hésitais, et le site ne t'a pas aidé. C'est exactement ce qu'on cherchait à voir."}
        </p>
        <div className="stack" style={{ gap: 6 }}>
          <span className="lab">Ton chemin</span>
          <ol style={{ margin: 0, paddingLeft: 22, display: "flex", flexDirection: "column", gap: 4, fontSize: 16 }}>
            {r.journey.seen.map((name, i) => (
              <li key={i}>{name}</li>
            ))}
          </ol>
        </div>
        <p className="muted" style={{ fontSize: 14 }}>
          L&apos;arrivée attendue : {r.journey.goals.join(" ou ")}. {r.successCount} sur {r.n} y sont arrivés.
        </p>
      </main>
    );
  return (
    <main className="phone">
      <span className="lab">Ton résultat</span>
      <h1 className="disp" style={{ fontSize: 34, fontWeight: 800, lineHeight: 1.05 }}>
        {r.success ? "Trouvé du premier coup." : "Pas du premier coup."}
      </h1>
      <p style={{ fontSize: 17 }}>
        {r.success && sure && "Et tu le savais."}
        {r.success && !sure && "Même en hésitant : ton instinct était bon."}
        {!r.success && sure && `Tu étais sûr de toi : tu fais partie des ${r.sureFail} personnes dans l'angle mort. C'est l'interface qui t'a piégé, pas toi.`}
        {!r.success && !sure && "Tu hésitais, et l'interface ne t'a pas aidé. C'est exactement ce qu'on cherchait à voir."}
      </p>
      <div style={{ position: "relative", width: "min(100%, 260px)", aspectRatio: `${props.imageW} / ${props.imageH}`, alignSelf: "center", borderRadius: 16, overflow: "hidden", boxShadow: "0 0 0 2px #121212" }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- calques positionnés */}
        <img src={mediaUrl(props.image)} alt="L'écran testé, avec ton geste et la bonne réponse" style={{ width: "100%" }} />
        {r.correctZones.map((z, i) => (
          <div key={i} className="zone" style={rectStyle(z)} />
        ))}
        <div className="tapmark" style={{ left: `${r.x * 100}%`, top: `${r.y * 100}%` }} />
      </div>
      <p className="muted" style={{ fontSize: 14, textAlign: "center" }}>
        Cercle : ton geste. Pointillés : la bonne réponse. {r.successCount} sur {r.n} l&apos;ont trouvée.
      </p>
    </main>
  );
}

function Brand() {
  return (
    <div className="row" style={{ gap: 8 }}>
      <Logo size={20} />
      <strong className="disp" style={{ fontSize: 16 }}>
        Angle mort
      </strong>
    </div>
  );
}
