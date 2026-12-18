import Link from "next/link";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { io } from "next/cache";
import { TestHeader } from "@/components/chrome";
import { PageFallback } from "@/components/chrome";
import { clientReport, loadReport, versionOptions } from "@/lib/load";
import { hasKey } from "@/lib/openrouter";
import { ReportTabs } from "./report-tabs";

export const metadata = { title: "Rapport" };

export default function Page({ params, searchParams }: PageProps<"/tests/[id]/rapport">) {
  return (
    <Suspense fallback={<PageFallback />}>
      <Content params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Content({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { id } = await params;
  const { onglet } = await searchParams;
  await io();
  const report = loadReport(id);
  if (!report) notFound();
  if (!report.test.revealedAt) redirect(`/tests/${id}/diffusion`);
  return (
    <>
      <TestHeader title={report.test.title} state={report.state} demo={report.test.demo}>
        <Link href={`/tests/${id}/revelation`} className="btn2 sm no-print">
          Rejouer la révélation
        </Link>
      </TestHeader>
      <ReportTabs report={clientReport(report)} initialTab={typeof onglet === "string" ? onglet : "resume"} hasKey={hasKey()} versions={versionOptions(id).filter((v) => v.revealed)} />
    </>
  );
}
