"use client";

import { useEffect, useState } from "react";

/** Sonde une adresse à intervalle régulier tant que `active` est vrai. Suffisant pour une salle de 40 personnes. */
export function usePoll<T>(url: string, intervalMs: number, active = true): T | null {
  const [data, setData] = useState<T | null>(null);
  useEffect(() => {
    if (!active) return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      try {
        const res = await fetch(url, { cache: "no-store" });
        if (res.ok && !stop) setData((await res.json()) as T);
      } catch {
        // Réseau instable en salle : on réessaie au prochain tour.
      }
      if (!stop) timer = setTimeout(tick, intervalMs);
    };
    void tick();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [url, intervalMs, active]);
  return data;
}

export type TestStatus = {
  revealed: boolean;
  panel: { status: "running" | "done" | "error"; done: number; failed: number; total: number; error: string | null } | null;
  sessions: { code: string; mode: "live" | "link"; status: "open" | "closed"; openedAt: string; label: string; joined: number; answered: number }[];
  diagnostic: { status: "running" | "done" | "error"; error: string | null } | null;
  agents: { total: number; done: number } | null;
};
