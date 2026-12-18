import { Suspense } from "react";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { io } from "next/cache";
import QRCode from "qrcode";
import { Logo } from "@/components/icons";
import { joinBase } from "@/lib/network";
import { getTest, listSessions, sessionCounts } from "@/lib/repo";
import { revealAction } from "../../../actions";
import { Clock, SalleLive } from "./salle-live";

export const metadata = { title: "Salle" };

export default function Page({ params }: PageProps<"/tests/[id]/salle">) {
  return (
    <Suspense fallback={<div className="screen graph" />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const h = await headers();
  await io();
  const test = getTest(id);
  if (!test) notFound();
  if (test.revealedAt) redirect(`/tests/${id}/revelation`);
  const session = listSessions(id)
    .filter((s) => s.status === "open" && s.mode === "live")
    .at(-1);
  if (!session) redirect(`/tests/${id}/diffusion`);

  const base = joinBase(h.get("host"), h.get("x-forwarded-proto"));
  const url = `${base}/${session.code}`;
  const qr = await QRCode.toString(url, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#121212", light: "#FFFFFF" } });

  return (
    <div className="screen graph">
      <div className="screen-head">
        <div className="row" style={{ gap: 10 }}>
          <Logo size={26} />
          <strong className="disp" style={{ fontSize: 20, fontWeight: 700 }}>
            Angle mort
          </strong>
          <span className="muted" style={{ fontSize: 18 }}>
            · {test.title}
          </span>
        </div>
        <Clock openedAt={session.openedAt} />
      </div>

      <div style={{ flex: 1, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 420px), 1fr))", gap: "clamp(24px, 5vw, 64px)", alignItems: "center" }}>
        <div className="stack" style={{ alignItems: "center", gap: 18 }}>
          <div
            role="img"
            aria-label={`QR code de la séance, adresse ${url}`}
            style={{ width: "min(300px, 60vw)", aspectRatio: "1", background: "#fff", outline: "16px solid #fff", border: "2px solid #121212", padding: 10 }}
            dangerouslySetInnerHTML={{ __html: qr }}
          />
          <div className="row" style={{ alignItems: "baseline", gap: 14, marginTop: 10, justifyContent: "center" }}>
            <span className="mono muted" style={{ fontSize: 22 }}>
              {base.replace(/^https?:\/\//, "")}/
            </span>
            <span className="mono" style={{ fontSize: "clamp(48px, 6vw, 72px)", fontWeight: 700, letterSpacing: ".08em", lineHeight: 1 }}>
              {session.code}
            </span>
          </div>
        </div>
        <div className="stack" style={{ gap: 26 }}>
          <div>
            <span className="lab" style={{ fontSize: 14 }}>
              La mission
            </span>
            <p className="disp" style={{ marginTop: 8, fontSize: "clamp(22px, 2.4vw, 30px)", fontWeight: 700, lineHeight: 1.2 }}>
              {test.mission}
            </p>
          </div>
          <SalleLive testId={id} code={session.code} target={session.target} initial={sessionCounts(session.id)} reveal={revealAction.bind(null, id)} />
        </div>
      </div>
    </div>
  );
}
