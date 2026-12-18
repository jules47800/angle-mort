import Link from "next/link";
import { Suspense } from "react";
import { io } from "next/cache";
import { BrandHeader, PageFallback } from "@/components/chrome";
import { customPersonas } from "@/lib/persona-store";
import { PERSONAS, type Persona } from "@/lib/personas";
import { deletePersonaAction } from "../actions";
import { PersonaForm } from "./persona-form";

export const metadata = { title: "Personas" };

export default function Page() {
  return (
    <>
      <BrandHeader>
        <nav aria-label="Navigation principale" style={{ display: "flex", gap: 24, fontSize: 14, fontWeight: 600, flex: 1, marginLeft: 24 }}>
          <Link href="/tests" style={{ textDecoration: "none" }}>
            Tests
          </Link>
          <Link href="/personas" aria-current="page" style={{ textDecoration: "underline", textUnderlineOffset: 6, textDecorationThickness: 2 }}>
            Personas
          </Link>
        </nav>
      </BrandHeader>
      <Suspense fallback={<PageFallback />}>
        <Content />
      </Suspense>
    </>
  );
}

function Trait({ label, value }: { label: string; value: number }) {
  return (
    <div className="tr">
      <span>{label}</span>
      <div className="bar" role="img" aria-label={`${label} : ${value} sur 100`}>
        <div className="fill" style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

function Card({ p, custom }: { p: Persona; custom: boolean }) {
  return (
    <article className="card pc">
      <div className="row" style={{ gap: 10, justifyContent: "space-between" }}>
        <div className="row" style={{ gap: 10 }}>
          <div className="av" aria-hidden="true">
            {p.initials}
          </div>
          <strong>{p.name}</strong>
        </div>
        <span className={`chip${custom ? "" : " dash"}`}>{custom ? "À toi" : "De base"}</span>
      </div>
      <Trait label="Aisance numérique" value={p.traits.aisance} />
      <Trait label="Rythme (pressé)" value={p.traits.rythme} />
      <Trait label="Vue" value={p.traits.vue} />
      <details>
        <summary style={{ fontSize: 13, cursor: "pointer" }}>Ce que le modèle reçoit</summary>
        <p className="muted" style={{ fontSize: 13, marginTop: 6 }}>
          {p.behavior}
        </p>
      </details>
      {custom && (
        <form action={deletePersonaAction.bind(null, p.id)}>
          <button className="linkish muted" style={{ fontSize: 13, fontWeight: 500 }}>
            Retirer ce persona
          </button>
        </form>
      )}
    </article>
  );
}

async function Content() {
  await io();
  const mine = customPersonas();
  return (
    <main className="page stack" style={{ gap: 28 }}>
      <div className="stack" style={{ gap: 6, maxWidth: 720 }}>
        <span className="lab">Panel IA</span>
        <h1 className="h1">Tes personas</h1>
        <p className="muted">
          Un persona est une façon de faire, pas un âge ou un métier (DEC-07). Ils passent tous chacun de tes tests ; plus il y en a, plus le panel coûte.
        </p>
      </div>
      <div className="personas">
        {PERSONAS.map((p) => (
          <Card key={p.id} p={p} custom={false} />
        ))}
        {mine.map((p) => (
          <Card key={p.id} p={p} custom />
        ))}
      </div>
      {mine.length < 6 ? (
        <PersonaForm />
      ) : (
        <p className="note">Tu as déjà 6 personas à toi : retires-en un pour en créer un autre (c&apos;est le coût du panel qui limite).</p>
      )}
    </main>
  );
}
