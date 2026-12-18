import Link from "next/link";
import { Suspense } from "react";
import { io } from "next/cache";
import { Logo } from "@/components/icons";
import { Calculator } from "@/components/site/calculator";
import { ReviewsCarousel } from "@/components/site/reviews";
import { Visual } from "@/components/site/visual";
import { loadReport } from "@/lib/load";
import { listTests } from "@/lib/repo";

/*
 * Page produit d'Angle mort (W1), construite sur les 10 erreurs mesurées par Baymard (DEC-18).
 * Chaque bloc porte le code de l'erreur qu'il évite (B1 à B10). C'est aussi la page « corrigée »
 * montrée à la fin de la démo, face aux tarifs piégés (DEC-23).
 */

export const metadata = {
  title: { absolute: "Angle mort · Teste tes interfaces avant tes utilisateurs" },
  description: "Parie sur ton interface, fais-la tester par de vrais humains, un panel IA et des agents IA, et découvre qui se trompe en étant sûr de lui.",
};

/* Avis d'exemple, étiquetés comme tels, à remplacer par ceux recueillis pendant les tests (Q-07). */
const REVIEWS = [
  { text: "Je pariais 80 %. La salle a fait 41 %. Je ne regarde plus un prix en gros de la même façon.", who: "Designer produit", stat: { pari: 80, reel: 41 } },
  { text: "Le moment où le projecteur s'allume sur la case orange, toute l'équipe a compris en deux secondes.", who: "Responsable UX", stat: { pari: 70, reel: 52 } },
  { text: "Les agents IA réussissaient là où les humains pressés échouaient. On n'aurait jamais pensé à le mesurer.", who: "Développeur front", stat: { pari: 65, reel: 38 } },
];

export default function Home() {
  return (
    <div className="site">
      <header className="top" style={{ gap: 28 }}>
        <Link href="/" className="brand">
          <Logo />
          <strong>Angle mort</strong>
        </Link>
        <nav aria-label="Navigation" className="row site-nav" style={{ gap: 24, fontSize: 15, fontWeight: 600, flex: 1 }}>
          <a href="#comment" className="nav-link">
            Comment ça marche
          </a>
          <a href="#tarifs" className="nav-link">
            Tarifs
          </a>
          <a href="#agents" className="nav-link">
            Agents IA
          </a>
        </nav>
        <Link href="/tests" className="site-nav" style={{ fontSize: 15, fontWeight: 600, textDecoration: "none" }}>
          Espace designer
        </Link>
        {/* Baymard B4 : pas de compte imposé pour commencer. */}
        <Link className="btn" href="/tests/studio">
          Essayer sans compte
        </Link>
      </header>

      <section className="graph hero">
        <div className="stack" style={{ flex: "1 1 460px", gap: 24 }}>
          <span className="lab">Studio IA · parcours · pari · panel IA · agents</span>
          <h1 className="disp" style={{ fontSize: "clamp(42px, 6vw, 64px)", lineHeight: 0.98, fontWeight: 800, letterSpacing: "-.035em" }}>
            Tu penses que ton interface est intuitive ? On va vérifier.
          </h1>
          <p className="muted" style={{ fontSize: 19, maxWidth: 520 }}>
            Donne ton code, ta page ou tes captures : l&apos;IA recrée ton interface, cliquable, et prépare les tests de parcours. Tu paries, tu partages le lien,
            et tu découvres qui se trompe en étant sûr de lui.
          </p>
          <div className="row" style={{ gap: 12 }}>
            <Link className="btn lg" href="/tests/studio">
              Recréer mon interface
            </Link>
            <a className="btn2 lg" href="#rapport">
              Voir un rapport
            </a>
          </div>
        </div>
        <Suspense fallback={<ReportFigure data={null} />}>
          <LiveReport />
        </Suspense>
      </section>

      <section className="ink">
        <div className="sec row" style={{ padding: "26px 32px", gap: 32, justifyContent: "space-between" }}>
          <span className="lab" style={{ color: "#D9D6CF" }}>
            L&apos;IA recrée ton interface à partir
          </span>
          <div className="mono row" style={{ gap: 36, fontSize: 15, fontWeight: 500 }}>
            <span>D&apos;UN DÉPÔT GITHUB</span>
            <span>D&apos;UNE PAGE WEB</span>
            <span>DE TON CODE</span>
            <span>DE CAPTURES</span>
          </div>
        </div>
      </section>

      <section id="comment" className="sec stack" style={{ gap: 36 }}>
        <h2 className="h2-site">Comment ça marche</h2>
        <ol className="how">
          {[
            ["01", "Donne ton interface", "L'IA la recrée écran par écran, cliquable, et écrit les tests des parcours à risque."],
            ["02", "Parie", "Combien iront au bout ? Ton pari est scellé : c'est lui qu'on mesure."],
            ["03", "Partage le lien", "Tes utilisateurs font le parcours sur leur téléphone, ou toute la salle avec un QR code."],
            ["04", "Révèle et corrige", "Ton pari, le panel IA et les humains, côte à côte. Puis une v2 à retester."],
          ].map(([n, t, d]) => (
            <li key={n}>
              <span className="mono" style={{ fontSize: 14, fontWeight: 700 }}>
                {n}
              </span>
              <strong className="disp" style={{ fontSize: 22 }}>
                {t}
              </strong>
              <span className="muted" style={{ fontSize: 15 }}>
                {d}
              </span>
            </li>
          ))}
        </ol>
        {/* Baymard B3 : le produit « porté », en situation. */}
        <figure className="stack" style={{ margin: 0, gap: 10 }}>
          <Visual name="seance-salle" ratio="16 / 7" alt="Une salle sur ses téléphones, le QR code d'Angle mort au vidéoprojecteur" hint="une séance en salle, le QR code au vidéoprojecteur" />
          <figcaption className="muted" style={{ fontSize: 14 }}>
            En situation : la salle sur ses téléphones, la révélation au mur.
          </figcaption>
        </figure>
      </section>

      <section id="tarifs" style={{ background: "#FFFFFF", borderTop: "1px solid #121212", borderBottom: "1px solid #121212" }}>
        <div className="sec stack" style={{ gap: 32 }}>
          <div className="stack" style={{ gap: 10 }}>
            <span className="lab">Tarifs</span>
            <h2 className="h2-site">Combien ça coûte, vraiment</h2>
            <p className="muted" style={{ maxWidth: 640 }}>
              Le prix total, crédits IA compris, avant même de créer un compte. Pas d&apos;astérisque, pas de surprise.
            </p>
          </div>
          <Calculator />
        </div>
      </section>

      <section id="agents" className="sec split" style={{ gap: 48, alignItems: "center" }}>
        <div className="stack" style={{ flex: "1 1 460px", gap: 18 }}>
          <span className="lab">Compatibilité agents</span>
          <h2 className="h2-site">Tes utilisateurs ne sont plus tous humains</h2>
          <p style={{ fontSize: 17 }}>
            De plus en plus de pages sont parcourues par des agents IA pour le compte de quelqu&apos;un. Angle mort leur fait passer ta mission, et te montre ce
            qu&apos;ils auraient répondu à leur humain.
          </p>
          <p className="muted">Et Angle mort se pilote lui-même depuis Claude ou ton éditeur, grâce à son serveur MCP.</p>
        </div>
        <div className="card stack" style={{ flex: "1 1 380px", padding: 22, gap: 10 }}>
          <span className="lab">Sur nos propres tarifs</span>
          <div className="calc-line mono">
            <span>HUMAINS PRESSÉS</span>
            <strong>TOMBÉS DANS LE PIÈGE</strong>
          </div>
          <div className="calc-line mono">
            <span>AGENTS IA (3 MODÈLES)</span>
            <strong>3 / 3 RÉUSSIS</strong>
          </div>
          <p className="muted" style={{ fontSize: 14 }}>
            Les agents lisent l&apos;astérisque que les humains survolent. Le piège visait les humains.
          </p>
        </div>
      </section>

      <section className="sec stack" style={{ gap: 28 }}>
        <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-end" }}>
          <h2 className="h2-site">Ce qu&apos;en disent les designers</h2>
          <span className="chip dash" style={{ whiteSpace: "normal" }}>Exemples, à remplacer par nos avis recueillis</span>
        </div>
        <ReviewsCarousel label="Avis de designers">
          {REVIEWS.map((r) => (
            <article key={r.who} className="card stack review">
              {/* Baymard B10 : l'avis vient avec la capture du résultat. */}
              <div className="graph review-shot" aria-hidden="true">
                <span className="mono">PARI {r.stat.pari}</span>
                <strong className="mono">RÉEL {r.stat.reel}</strong>
              </div>
              <p style={{ fontSize: 15 }}>« {r.text} »</p>
              <span className="lab" style={{ fontSize: 11 }}>
                {r.who}
              </span>
            </article>
          ))}
        </ReviewsCarousel>
        {/* Baymard B9 : une critique affichée, avec la réponse de l'équipe. */}
        <article className="card stack" style={{ padding: 24, gap: 14 }}>
          <span className="lab">★★☆☆☆ · Un avis critique</span>
          <p className="disp" style={{ fontSize: 24, fontWeight: 700 }}>
            « Le panel IA ne trouve pas les mêmes erreurs que les humains. »
          </p>
          <div className="callout stack" style={{ gap: 6 }}>
            <span className="lab" style={{ color: "#121212" }}>
              Réponse de l&apos;équipe Angle mort
            </span>
            <span style={{ fontSize: 15 }}>C&apos;est voulu. Le panel IA est une hypothèse, et Angle mort te montre l&apos;écart avec les vrais utilisateurs à chaque test.</span>
          </div>
        </article>
      </section>

      <section className="sec legal">
        <div id="resiliation" className="stack">
          <h2 className="disp">Résiliation et remboursement</h2>
          <p>Sans engagement : tu résilies en deux clics depuis ton espace, effet à la fin du mois en cours. Un mois commencé et sans test lancé est remboursé sur simple demande.</p>
        </div>
        <div id="donnees" className="stack">
          <h2 className="disp">Données et confidentialité</h2>
          <p>Les participants restent anonymes : ni nom, ni compte, ni cookie publicitaire. Les réponses sont supprimées 30 jours après la résiliation, et à tout moment sur demande.</p>
        </div>
        <div id="accessibilite" className="stack">
          <h2 className="disp">Accessibilité</h2>
          <p>Contrastes vérifiés (WCAG 2.2), boutons de confiance de 56 px dans la zone du pouce, animations coupées si ton appareil le demande, carte de chaleur lisible par les daltoniens.</p>
        </div>
      </section>

      <footer className="ink">
        <div className="sec row" style={{ padding: "44px 32px", gap: 32 }}>
          <strong className="disp" style={{ fontSize: 20, flex: 1 }}>
            Angle mort
          </strong>
          <nav aria-label="Pied de page" className="row" style={{ gap: 24, fontSize: 15 }}>
            <a href="#tarifs">Tarifs</a>
            <a href="#resiliation">Résiliation et remboursement</a>
            <a href="#donnees">Données et confidentialité</a>
            <a href="#accessibilite">Accessibilité</a>
          </nav>
        </div>
      </footer>
    </div>
  );
}

type FigureData = { n: number; matrix: { sureFail: number; sureOk: number; unsureFail: number; unsureOk: number }; bet: number | null; panel: number | null; rate: number; real: boolean };

/** Baymard B2 : une vraie capture de rapport, lisible, pas une illustration. */
async function LiveReport() {
  await io();
  // Le dernier test révélé avec assez de participants pour que ses chiffres veuillent dire quelque chose.
  const candidates = listTests()
    .filter((t) => t.revealedAt)
    .map((t) => loadReport(t.id)!)
    .filter((r) => r.results.n >= 10)
    .sort((a, b) => Number(a.test.demo) - Number(b.test.demo) || b.test.revealedAt!.localeCompare(a.test.revealedAt!));
  const r = candidates[0];
  return (
    <ReportFigure
      data={r ? { n: r.results.n, matrix: r.results.matrix, bet: r.results.bet, panel: r.results.panel?.rate ?? null, rate: r.results.rate, real: !r.test.demo } : null}
    />
  );
}

function ReportFigure({ data }: { data: FigureData | null }) {
  const d = data ?? { n: 34, matrix: { sureFail: 14, sureOk: 7, unsureFail: 9, unsureOk: 4 }, bet: 75, panel: 53, rate: 32, real: false };
  return (
    <figure id="rapport" className="stack" style={{ margin: 0, flex: "1 1 500px", gap: 10 }}>
      <div className="card stack" style={{ padding: 20, gap: 14 }}>
        <div className="row" style={{ justifyContent: "space-between" }}>
          <span className="lab">Révélation 3 / 3 · N = {d.n}</span>
          <span className="lab">{d.real ? "Capture réelle" : "Exemple"}</span>
        </div>
        <strong className="disp" style={{ fontSize: 24, fontWeight: 800 }}>
          Se tromper en étant sûr de soi.
        </strong>
        <div className="mini-matrix">
          <div className="blind">
            <span>Sûrs, mais ratés</span>
            <strong className="mono" style={{ fontSize: 44 }}>
              {d.matrix.sureFail}
            </strong>
          </div>
          <div>
            <span>Sûrs et réussis</span>
            <strong className="mono">{d.matrix.sureOk}</strong>
          </div>
          <div>
            <span>Hésitants et ratés</span>
            <strong className="mono">{d.matrix.unsureFail}</strong>
          </div>
          <div>
            <span>Hésitants mais réussis</span>
            <strong className="mono">{d.matrix.unsureOk}</strong>
          </div>
        </div>
        <div className="mono row" style={{ justifyContent: "space-between", fontSize: 13, borderTop: "1px solid #121212", paddingTop: 10 }}>
          <span>PARI {d.bet ?? "—"} %</span>
          <span>PANEL IA {d.panel ?? "—"} %</span>
          <strong>HUMAINS {d.rate} %</strong>
        </div>
      </div>
      <figcaption className="muted" style={{ fontSize: 14 }}>
        {d.real ? `Un vrai rapport, pas une illustration : les chiffres de notre dernier test révélé (${d.n} participants).` : "Exemple aux données fictives, remplacé par notre dernier vrai test dès qu'il dépasse 10 participants."}
      </figcaption>
    </figure>
  );
}
