import { Suspense } from "react";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { io } from "next/cache";
import { BrandHeader, MainNav, PageFallback } from "@/components/chrome";
import { joinBase } from "@/lib/network";
import { getPrototype, listSessions, testsUsingPrototype, testState } from "@/lib/repo";
import { StudioRun, type RunTest } from "./studio-run";

export const metadata = { title: "Studio IA" };

export default function Page({ params, searchParams }: PageProps<"/tests/studio/[pid]">) {
  return (
    <>
      <BrandHeader>
        <MainNav current="/tests/studio" />
      </BrandHeader>
      <Suspense fallback={<PageFallback />}>
        <Content params={params} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Content({ params, searchParams }: { params: Promise<{ pid: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { pid } = await params;
  const { note } = await searchParams;
  const h = await headers();
  await io();
  const proto = getPrototype(pid);
  if (!proto) notFound();
  const base = joinBase(h.get("host"), h.get("x-forwarded-proto"));
  const tests: RunTest[] = testsUsingPrototype(pid).map((t) => {
    const sessions = listSessions(t.id);
    const link = sessions.find((s) => s.status === "open" && s.mode === "link");
    return {
      id: t.id,
      title: t.title,
      mission: t.mission,
      start: t.startScreen,
      goals: t.goalScreens,
      notes: t.aiNotes,
      state: testState(t, sessions),
      bet: t.betRate,
      link: link ? { code: link.code, url: `${base}/${link.code}` } : null,
    };
  });
  return (
    <StudioRun
      note={typeof note === "string" ? note.slice(0, 200) : null}
      proto={{
        id: proto.id,
        title: proto.title,
        format: proto.format,
        sourceType: proto.sourceType,
        sourceRef: proto.sourceRef,
        status: proto.status,
        progress: proto.progress,
        error: proto.error,
        warnings: proto.warnings,
        cost: proto.cost,
        html: proto.status === "done" ? proto.html : "",
        screens: proto.screens.map((s) => ({ id: s.id, name: s.name, origin: s.origin })),
      }}
      tests={tests}
    />
  );
}
