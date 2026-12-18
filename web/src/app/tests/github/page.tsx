import Link from "next/link";
import { BrandHeader } from "@/components/chrome";
import { GithubAnalyzer } from "./github-analyzer";

export const metadata = { title: "Analyser un dépôt GitHub" };

export default function Page() {
  return (
    <>
      <BrandHeader>
        <Link href="/tests" className="back" style={{ fontSize: 14, fontWeight: 600, textDecoration: "none", marginLeft: 16 }}>
          ← Tes tests
        </Link>
      </BrandHeader>
      <main className="page stack" style={{ gap: 28 }}>
        <div className="stack" style={{ gap: 6, maxWidth: 720 }}>
          <span className="lab">Source · GitHub</span>
          <h1 className="h1">Quels écrans de ton app tester en premier ?</h1>
          <p className="muted">
            Angle mort lit ton dépôt public, repère les écrans, audite le code et te propose les missions les plus utiles. Tu choisis ; si tu donnes l&apos;adresse
            de ta préproduction, le robot capture l&apos;écran pour toi.
          </p>
        </div>
        <GithubAnalyzer />
      </main>
    </>
  );
}
