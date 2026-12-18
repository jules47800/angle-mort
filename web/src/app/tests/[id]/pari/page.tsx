import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { io } from "next/cache";
import { PageFallback, Steps, TestHeader } from "@/components/chrome";
import { getTest, listSessions, testState } from "@/lib/repo";
import { BetEditor } from "./bet-editor";

export const metadata = { title: "Ton pari" };

export default function Page({ params }: PageProps<"/tests/[id]/pari">) {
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
  if (test.sealedAt) redirect(`/tests/${id}/panel`);
  if (!test.image || !test.mission || !test.correctZones.length) redirect(`/tests/${id}/mission`);
  return (
    <>
      <TestHeader title={test.title} state={testState(test, listSessions(id))} />
      <Steps testId={id} current="pari" reached={1} />
      <BetEditor test={test} />
    </>
  );
}
