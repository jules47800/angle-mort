import { existsSync } from "node:fs";
import path from "node:path";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { io } from "next/cache";
import { getPrototype, getSessionByCode, getTest } from "@/lib/repo";
import { ParticipantFlow } from "./participant-flow";

export const metadata = { title: "Une mission, un seul geste" };

/** Adresse courte à taper depuis le vidéoprojecteur : angle-mort/GVA (insensible à la casse). */
export default function Page({ params }: PageProps<"/[code]">) {
  return (
    <Suspense fallback={<div className="phone" />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!/^[a-zA-Z]{3}$/.test(code)) notFound();
  await io();
  const session = getSessionByCode(code);
  const test = session && getTest(session.testId);
  if (!session || !test?.image) notFound();
  // Test de parcours (DEC-61) : le participant reçoit le prototype, jamais les écrans d'arrivée.
  const proto = test.prototypeId ? getPrototype(test.prototypeId) : null;
  return (
    <ParticipantFlow
      code={session.code}
      mode={session.mode}
      open={session.status === "open"}
      revealed={Boolean(test.revealedAt)}
      mission={test.mission}
      missionShort={test.missionShort || test.mission}
      image={test.image}
      imageW={test.imageW!}
      imageH={test.imageH!}
      format={test.format}
      guessLabel={test.guessLabel}
      eyeTracking={test.eyeTracking && !proto}
      journey={proto && test.startScreen ? { html: proto.html, start: test.startScreen } : null}
      visuals={{
        accueil: existsSync(path.join(process.cwd(), "public", "visuels", "accueil-reticule.webp")),
        fin: existsSync(path.join(process.cwd(), "public", "visuels", "fin-salle.webp")),
      }}
    />
  );
}
