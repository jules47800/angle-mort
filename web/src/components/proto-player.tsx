"use client";

import { useState } from "react";
import { PrototypeFrame, type FrameMessage } from "@/components/prototype-frame";
import type { Format } from "@/lib/types";

export type PlayerScreen = { id: string; name: string; origin: "source" | "imagine" };

/*
 * Prototype jouable, avec la liste de ses écrans (DEC-61). On peut cliquer dans le prototype comme un
 * participant, ou sauter directement à un écran. Les écrans imaginés par l'IA portent une étiquette
 * en pointillés (même code que « brouillon ») : ils sont à vérifier avant de parier.
 */
export function ProtoPlayer({ html, format, screens, height, start }: { html: string; format: Format; screens: PlayerScreen[]; height?: number; start?: string | null }) {
  const [screen, setScreen] = useState<string | null>(start ?? screens[0]?.id ?? null);
  const [shown, setShown] = useState<string | null>(start ?? screens[0]?.id ?? null);
  const h = height ?? (format === "mobile" ? 700 : 560);
  const onMessage = (m: FrameMessage) => {
    if (m.type === "screen") setShown(m.screen);
  };
  return (
    <div className="stack" style={{ gap: 12, minWidth: 0 }}>
      <div className="row" role="group" aria-label="Écrans du prototype" style={{ gap: 6 }}>
        {screens.map((s) => (
          <button
            key={s.id}
            type="button"
            className={`chip${shown === s.id ? " ink" : ""}${s.origin === "imagine" ? " dash" : ""}`}
            aria-pressed={shown === s.id}
            style={{ cursor: "pointer", minHeight: 28 }}
            onClick={() => {
              // Un même écran redemandé doit quand même y retourner : on repasse par null.
              setScreen(null);
              requestAnimationFrame(() => setScreen(s.id));
              setShown(s.id);
            }}
          >
            {s.name}
            {s.origin === "imagine" ? " · imaginé" : ""}
          </button>
        ))}
      </div>
      <div
        style={
          format === "mobile"
            ? { width: "min(100%, 410px)", alignSelf: "center", border: "10px solid #121212", borderRadius: 34, overflow: "hidden", background: "#121212" }
            : { width: "100%", border: "1px solid #121212", borderRadius: 6, overflow: "hidden" }
        }
      >
        <div style={{ borderRadius: format === "mobile" ? 24 : 0, overflow: "hidden" }}>
          <PrototypeFrame html={html} format={format} mode="play" screen={screen} height={h} title="Prototype recréé par l'IA" onMessage={onMessage} />
        </div>
      </div>
      <span className="muted" style={{ fontSize: 13, textAlign: "center" }}>
        Clique dans le prototype comme un participant. Les liens non reproduits ne mènent nulle part.
      </span>
    </div>
  );
}
