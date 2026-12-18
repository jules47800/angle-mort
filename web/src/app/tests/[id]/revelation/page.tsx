import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { io } from "next/cache";
import { clientReport, loadReport } from "@/lib/load";
import { RevealShow } from "./reveal-show";

export const metadata = { title: "Révélation" };

export default function Page({ params }: PageProps<"/tests/[id]/revelation">) {
  return (
    <Suspense fallback={<div className="screen" />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await io();
  const report = loadReport(id);
  if (!report) notFound();
  // La révélation n'existe qu'après « Clore et révéler » (DEC-04).
  if (!report.test.revealedAt) redirect(`/tests/${id}/diffusion`);
  return <RevealShow report={clientReport(report)} />;
}
