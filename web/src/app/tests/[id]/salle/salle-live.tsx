"use client";

import { useEffect, useRef, useState } from "react";
import { usePoll, type TestStatus } from "@/lib/use-poll";

/* Écran de salle (S1). Seul un compteur avance : les clics restent secrets (DEC-04). */

function useSession(testId: string, code: string) {
  const status = usePoll<TestStatus>(`/api/tests/${testId}/status`, 1000);
  return status?.sessions.find((s) => s.code === code) ?? null;
}

export function SalleLive({
  testId,
  code,
  target,
  initial,
  reveal,
}: {
  testId: string;
  code: string;
  target: number | null;
  initial: { joined: number; answered: number };
  reveal: () => Promise<void>;
}) {
  const s = useSession(testId, code);
  const joined = s?.joined ?? initial.joined;
  const answered = s?.answered ?? initial.answered;
  const formRef = useRef<HTMLFormElement>(null);
  const [submitting, setSubmitting] = useState(false);

  // Raccourci présentateur : Espace pour clore et révéler.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Space" && answered > 0 && !(e.target instanceof HTMLInputElement)) {
        e.preventDefault();
        formRef.current?.requestSubmit();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [answered]);

  const squares = Math.max(joined, answered);
  const small = squares > 16;

  return (
    <>
      <div className="row" style={{ alignItems: "flex-end", gap: 16, flexWrap: "nowrap" }} aria-live="polite">
        <span className="mono" style={{ fontSize: "clamp(80px, 10vw, 128px)", fontWeight: 700, lineHeight: 0.85, letterSpacing: "-.05em" }}>
          {answered}
          <span className="muted" style={{ fontWeight: 400 }}>
            /{joined}
          </span>
        </span>
        <span className="disp" style={{ fontSize: 26, fontWeight: 700, paddingBottom: 4 }}>
          {answered === 1 ? "a répondu" : "ont répondu"}
        </span>
      </div>
      <div className="row" style={{ gap: small ? 6 : 10 }} aria-hidden="true">
        {Array.from({ length: Math.min(60, squares) }, (_, i) => (
          <div key={i} className={`sq${small ? " small" : ""}`} style={i < answered ? { background: "#121212" } : { borderStyle: "dashed" }} />
        ))}
        {squares === 0 && <span className="muted">En attente des premiers téléphones…</span>}
      </div>
      <p style={{ fontSize: 19 }}>
        Les clics restent secrets jusqu&apos;à la révélation. Pas de copiage.
        {target ? ` Objectif : ${target} réponses.` : ""}
      </p>
      <form
        ref={formRef}
        action={async () => {
          setSubmitting(true);
          await reveal();
        }}
        className="row"
        style={{ justifyContent: "flex-end", gap: 14 }}
      >
        <span className="lab">Présentateur</span>
        <button className="btn lg" disabled={answered === 0 || submitting}>
          {submitting ? "Révélation…" : "Clore et révéler →"}
        </button>
        <span className="kbd" aria-hidden="true">
          ESPACE
        </span>
      </form>
    </>
  );
}

export function Clock({ openedAt }: { openedAt: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const first = setTimeout(() => setNow(Date.now()), 0);
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, []);
  const secs = now ? Math.max(0, Math.floor((now - new Date(openedAt).getTime()) / 1000)) : 0;
  const mm = String(Math.floor(secs / 60)).padStart(2, "0");
  const ss = String(secs % 60).padStart(2, "0");
  return (
    <span className="mono" style={{ fontSize: 18, fontWeight: 700 }}>
      <span className="dot live-dot" style={{ width: 10, height: 10, marginRight: 8 }} aria-hidden="true" />
      EN DIRECT · <span suppressHydrationWarning>{mm}:{ss}</span>
    </span>
  );
}
