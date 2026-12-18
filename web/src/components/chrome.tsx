import Link from "next/link";
import type { ReactNode } from "react";
import type { TestState } from "@/lib/types";
import { Lock, Logo } from "./icons";

export function StateChip({ state }: { state: TestState }) {
  switch (state) {
    case "brouillon":
      return <span className="chip dash">Brouillon</span>;
    case "scelle":
      return (
        <span className="chip">
          <Lock />
          Scellé
        </span>
      );
    case "direct":
      return (
        <span className="chip">
          <span className="dot live-dot" aria-hidden="true" />
          En direct
        </span>
      );
    case "attente":
      return <span className="chip">Prêt à révéler</span>;
    case "revele":
      return <span className="chip ink">Révélé</span>;
  }
}

export function BrandHeader({ children }: { children?: ReactNode }) {
  return (
    <header className="top">
      <Link href="/tests" className="brand">
        <Logo />
        <strong>Angle mort</strong>
      </Link>
      {children}
    </header>
  );
}

const NAV = [
  { href: "/tests/studio", label: "Studio IA" },
  { href: "/tests", label: "Tests" },
  { href: "/personas", label: "Personas" },
] as const;

/**
 * Navigation principale. Le studio IA vient en premier : c'est par lui qu'un test commence (DEC-61).
 * La page courante est soulignée et annoncée (aria-current), pas seulement mise en gras.
 */
export function MainNav({ current }: { current: (typeof NAV)[number]["href"] }) {
  return (
    <nav aria-label="Navigation principale" style={{ display: "flex", gap: 24, fontSize: 14, fontWeight: 600, flex: 1, marginLeft: 24, flexWrap: "wrap" }}>
      {NAV.map((n) => (
        <Link
          key={n.href}
          href={n.href}
          aria-current={n.href === current ? "page" : undefined}
          style={n.href === current ? { textDecoration: "underline", textUnderlineOffset: 6, textDecorationThickness: 2 } : { textDecoration: "none" }}
        >
          {n.label}
        </Link>
      ))}
    </nav>
  );
}

/** En-tête d'un test : retour au tableau de bord, nom du test, état. */
export function TestHeader({ title, state, demo, children }: { title: string; state: TestState; demo?: boolean; children?: ReactNode }) {
  return (
    <header className="top">
      <Link href="/tests" className="back">
        ← Tes tests
      </Link>
      <span className="muted" aria-hidden="true">
        /
      </span>
      <strong style={{ fontSize: 15 }}>{title}</strong>
      <StateChip state={state} />
      {demo && <span className="chip dash">Exemple · données fictives</span>}
      <span className="spacer" />
      {children}
    </header>
  );
}

const STEPS = [
  { slug: "mission", label: "Maquette & mission" },
  { slug: "pari", label: "Ton pari" },
  { slug: "panel", label: "Panel IA" },
  { slug: "diffusion", label: "Diffusion" },
] as const;

export type StepSlug = (typeof STEPS)[number]["slug"];

/**
 * Étapes de création. L'ordre est imposé (DEC-03) : une étape passée reste visible,
 * mais on ne revient pas modifier une maquette ou un pari une fois scellé.
 */
export function Steps({ testId, current, reached }: { testId: string; current: StepSlug; reached: number }) {
  const index = STEPS.findIndex((s) => s.slug === current);
  return (
    <nav aria-label="Étapes de création" className="steps">
      {STEPS.map((s, i) => {
        const done = i < index || i < reached;
        const content = (
          <>
            <span className={`num${i === index ? " on" : ""}`}>{done && i !== index ? "✓" : i + 1}</span>
            {s.label}
          </>
        );
        const linkable = i !== index && i <= reached && !(reached >= 2 && i < 2);
        return (
          <span key={s.slug} style={{ display: "contents" }}>
            {i > 0 && (
              <span className="mono muted" aria-hidden="true">
                ——
              </span>
            )}
            {linkable ? (
              <Link className="step" href={`/tests/${testId}/${s.slug}`}>
                {content}
              </Link>
            ) : (
              <span className="step" aria-current={i === index ? "step" : undefined}>
                {content}
              </span>
            )}
          </span>
        );
      })}
    </nav>
  );
}

/** Indice de la dernière étape atteinte, pour les liens du fil d'étapes. */
export function reachedStep(t: { image: string | null; mission: string; correctZones: unknown[]; sealedAt: string | null }, hasRun: boolean, hasSession: boolean): number {
  if (hasSession) return 3;
  if (hasRun) return 3;
  if (t.sealedAt) return 2;
  if (t.image && t.mission && t.correctZones.length) return 1;
  return 0;
}

export function PageFallback() {
  return (
    <div className="page" aria-busy="true">
      <span className="lab">Chargement…</span>
    </div>
  );
}
