import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { io } from "next/cache";
import { PageFallback, Steps, TestHeader } from "@/components/chrome";
import { hasKey } from "@/lib/openrouter";
import { getTest, listSessions, testState } from "@/lib/repo";
import { MissionEditor } from "./mission-editor";

export const metadata = { title: "Maquette et mission" };

export default function Page({ params }: PageProps<"/tests/[id]/mission">) {
  return (
    <Suspense fallback={<PageFallback />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await io();
  const test = getTest(id);
  if (!test) notFound();
  // Pari scellé : la maquette et la mission sont figées (DEC-03).
  if (test.sealedAt) redirect(`/tests/${id}/panel`);
  return (
    <>
      <TestHeader title={test.title} state={testState(test, listSessions(id))} />
      <Steps testId={id} current="mission" reached={0} />
      <MissionEditor test={test} hasKey={hasKey()} />
    </>
  );
}
