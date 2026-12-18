"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { buildSrcDoc, VIEWPORT, type RuntimeMode } from "@/lib/prototype";
import type { Format, PathStep } from "@/lib/types";

/*
 * Lecteur de prototype (DEC-61). Le document tourne dans une iframe sandbox SANS allow-same-origin :
 * il ne peut lire ni cookie, ni stockage, ni page d'Angle mort, et sa CSP lui interdit tout réseau.
 * Il ne parle au parent que par postMessage, et le parent vérifie la source de chaque message.
 *
 * Format ordinateur : le cadre garde sa vraie largeur (1280 px) et il est réduit à l'échelle du conteneur,
 * pour que la mise en page soit celle d'un écran d'ordinateur, pas une version tassée.
 */

export type FrameMessage =
  | { type: "ready"; screens: string[] }
  | { type: "screen"; screen: string; depth: number }
  | ({ type: "step" } & PathStep)
  | { type: "pick"; index: number; label: string; goto: string | null; screen: string };

const noop = () => () => {};

export function PrototypeFrame({
  html,
  format,
  mode,
  screen,
  height,
  title,
  onMessage,
  reloadKey,
}: {
  html: string;
  format: Format;
  mode: RuntimeMode;
  /** Écran affiché ; le changer navigue sans recharger le cadre. */
  screen?: string | null;
  /** Hauteur visible du cadre, en px CSS de la page. */
  height: number | string;
  title: string;
  onMessage?: (m: FrameMessage) => void;
  /** Change cette clé pour recharger le document (après une modification du HTML). */
  reloadKey?: string | number;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const box = useRef<HTMLDivElement>(null);
  // Origine de la page (pour autoriser nos images dans la CSP du cadre) : lue côté navigateur seulement.
  const origin = useSyncExternalStore(
    noop,
    () => window.location.origin,
    () => null,
  );
  const [boxW, setBoxW] = useState(0);
  const handler = useRef(onMessage);
  const currentScreen = useRef(screen);
  useEffect(() => {
    handler.current = onMessage;
    currentScreen.current = screen;
  }, [onMessage, screen]);

  // Le document n'est reconstruit que si le HTML, le mode ou la clé changent (pas à chaque changement d'écran :
  // l'écran voulu est envoyé au cadre dès qu'il se déclare prêt).
  const srcDoc = useMemo(
    () => (origin ? buildSrcDoc(html, { mode, format, origin }) + `<!--${reloadKey ?? ""}-->` : ""),
    [html, mode, format, origin, reloadKey],
  );

  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow) return;
      const m = e.data as { am?: number } & FrameMessage;
      if (!m || m.am !== 1) return;
      // Écran demandé avant que le cadre soit prêt : on le redemande.
      if (m.type === "ready" && currentScreen.current) frame.current?.contentWindow?.postMessage({ am: 1, type: "go", screen: currentScreen.current }, "*");
      handler.current?.(m);
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, []);

  useEffect(() => {
    if (!screen) return;
    frame.current?.contentWindow?.postMessage({ am: 1, type: "go", screen }, "*");
  }, [screen]);

  useEffect(() => {
    if (!box.current) return;
    const ro = new ResizeObserver(([e]) => setBoxW(e.contentRect.width));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);

  const desktop = format === "desktop";
  const vw = VIEWPORT.desktop.width;
  const scale = desktop && boxW ? Math.min(1, boxW / vw) : 1;
  const h = typeof height === "number" ? height : undefined;

  return (
    <div ref={box} style={{ position: "relative", width: "100%", height, overflow: "hidden", background: "#fff" }}>
      {srcDoc && (
        <iframe
          ref={frame}
          title={title}
          sandbox="allow-scripts"
          srcDoc={srcDoc}
          referrerPolicy="no-referrer"
          style={
            desktop
              ? { border: 0, width: vw, height: h ? h / scale : `${100 / scale}%`, transform: `scale(${scale})`, transformOrigin: "0 0", display: "block" }
              : { border: 0, width: "100%", height: "100%", display: "block" }
          }
        />
      )}
    </div>
  );
}
