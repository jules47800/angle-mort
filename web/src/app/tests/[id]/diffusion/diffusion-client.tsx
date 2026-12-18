"use client";

import { useState } from "react";
import { usePoll, type TestStatus } from "@/lib/use-poll";

export function CopyLink({ url, highlight }: { url: string; highlight?: boolean }) {
  const [copied, setCopied] = useState(false);
  return (
    <span className="row" style={{ gap: 8, flexWrap: "nowrap" }}>
      <span className="mono" style={{ fontSize: 13, fontWeight: highlight ? 700 : 400 }}>
        {url.replace(/^https?:\/\//, "")}
      </span>
      <button
        className="btn2 sm"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
          } catch {
            setCopied(false);
          }
        }}
      >
        {copied ? "Copié" : "Copier"}
      </button>
    </span>
  );
}

/** Le compteur avance sans montrer les clics (DEC-04). La révélation demande au moins une réponse. */
export function LiveFooter({
  testId,
  initial,
  hasOpen,
  reveal,
  close,
}: {
  testId: string;
  initial: { joined: number; answered: number };
  hasOpen: boolean;
  reveal: () => Promise<void>;
  close: () => Promise<void>;
}) {
  const status = usePoll<TestStatus>(`/api/tests/${testId}/status`, 2000);
  const answered = status ? status.sessions.reduce((s, x) => s + x.answered, 0) : initial.answered;
  const joined = status ? status.sessions.reduce((s, x) => s + x.joined, 0) : initial.joined;
  const open = status ? status.sessions.some((s) => s.status === "open") : hasOpen;
  const [confirmSmall, setConfirmSmall] = useState(false);
  const small = answered > 0 && answered < 10;
  return (
    <div className="footer-bar">
      <span className="mono" style={{ fontSize: 14 }} aria-live="polite">
        <strong>{answered}</strong> réponse{answered > 1 ? "s" : ""} · {joined} participant{joined > 1 ? "s" : ""} arrivé{joined > 1 ? "s" : ""}
      </span>
      <div className="row">
        {open && (
          <form action={close}>
            <button className="btn2">Clore sans révéler</button>
          </form>
        )}
        {/* Q-07 : sous 10 réponses, la carte et le diagnostic disent peu. On prévient, on ne bloque pas. */}
        {small && !confirmSmall ? (
          <button className="btn" onClick={() => setConfirmSmall(true)}>
            Clore et révéler →
          </button>
        ) : (
          <form action={reveal} className="row" style={{ gap: 10 }}>
            {small && (
              <span className="muted" style={{ fontSize: 13, maxWidth: 300 }} role="status">
                Seulement {answered} réponse{answered > 1 ? "s" : ""} : la carte sera peu lisible. Visons 30.
              </span>
            )}
            <button className="btn" disabled={answered === 0}>
              {small ? "Révéler quand même" : "Clore et révéler →"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
