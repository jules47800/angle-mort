import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { io } from "next/cache";
import { PageFallback, Steps, TestHeader } from "@/components/chrome";
import { hasKey } from "@/lib/openrouter";
import { getTest, listSessions, testState } from "@/lib/repo";
import { versionOptions } from "@/lib/load";
import { MissionEditor } from "./mission-editor";

export const metadata = { title: "Maquette et mission" };

export default function Page({ params, searchParams }: PageProps<"/tests/[id]/mission">) {
  return (
    <Suspense fallback={<PageFallback />}>
      <Content params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Content({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { id } = await params;
  const { note } = await searchParams;
  await io();
  const test = getTest(id);
  if (!test) notFound();
  // Pari scellé : la maquette et la mission sont figées (DEC-03).
  if (test.sealedAt) redirect(`/tests/${id}/panel`);
  return (
    <>
      <TestHeader title={test.title} state={testState(test, listSessions(id))} />
      <Steps testId={id} current="mission" reached={0} />
      {typeof note === "string" && (
        <p className="callout" role="status" style={{ margin: "20px 32px 0" }}>
          {note.slice(0, 300)}
        </p>
      )}
      <MissionEditor test={test} hasKey={hasKey()} versions={versionOptions(id)} />
    </>
  );
}
