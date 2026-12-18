"use client";

import { useEffect, useRef } from "react";
import type { Point } from "@/lib/types";

/*
 * Carte de chaleur en cividis, palette séquentielle conçue pour les daltoniens
 * (Nuñez, Anderton et Renslow, 2018), jamais d'arc-en-ciel (DEC-15).
 * Estimation de densité par noyaux gaussiens, recalculée à chaque taille d'affichage.
 */

const STOPS: [number, [number, number, number]][] = [
  [0, [0, 32, 76]],
  [0.25, [65, 77, 107]],
  [0.5, [124, 123, 120]],
  [0.75, [188, 175, 111]],
  [1, [255, 233, 69]],
];

function palette(): Uint8ClampedArray {
  const out = new Uint8ClampedArray(256 * 4);
  for (let i = 0; i < 256; i++) {
    const t = i / 255;
    const k = STOPS.findIndex(([s]) => s >= t);
    const [s1, c1] = STOPS[Math.max(0, k - 1)];
    const [s2, c2] = STOPS[Math.max(0, k)];
    const f = s2 === s1 ? 0 : (t - s1) / (s2 - s1);
    for (let j = 0; j < 3; j++) out[i * 4 + j] = c1[j] + (c2[j] - c1[j]) * f;
    // Les faibles densités restent transparentes pour laisser lire la maquette.
    out[i * 4 + 3] = Math.min(225, Math.max(0, (t - 0.04) * 1.7) * 255);
  }
  return out;
}

export function Heatmap({ points, radius = 0.1 }: { points: Point[]; radius?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const lut = palette();
    const draw = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
      const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx || !points.length) return;
      const r = radius * w;
      ctx.clearRect(0, 0, w, h);
      for (const p of points) {
        const g = ctx.createRadialGradient(p.x * w, p.y * h, 0, p.x * w, p.y * h, r);
        g.addColorStop(0, "rgba(0,0,0,0.12)");
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g;
        ctx.fillRect(p.x * w - r, p.y * h - r, r * 2, r * 2);
      }
      const img = ctx.getImageData(0, 0, w, h);
      const d = img.data;
      let max = 0;
      for (let i = 3; i < d.length; i += 4) if (d[i] > max) max = d[i];
      const scale = max ? 255 / max : 0;
      for (let i = 0; i < d.length; i += 4) {
        const v = Math.min(255, Math.round(d[i + 3] * scale));
        d[i] = lut[v * 4];
        d[i + 1] = lut[v * 4 + 1];
        d[i + 2] = lut[v * 4 + 2];
        d[i + 3] = lut[v * 4 + 3];
      }
      ctx.putImageData(img, 0, 0);
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [points, radius]);

  return <canvas ref={ref} aria-hidden="true" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }} />;
}

export function CividisLegend() {
  return (
    <div className="stack" style={{ gap: 6 }}>
      <div style={{ height: 14, border: "1px solid #121212", background: "linear-gradient(90deg, #00204C, #414D6B, #7C7B78, #BCAF6F, #FFE945)" }} aria-hidden="true" />
      <div className="mono muted" style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
        <span>PEU DE CLICS</span>
        <span>CIVIDIS</span>
        <span>BEAUCOUP</span>
      </div>
    </div>
  );
}
