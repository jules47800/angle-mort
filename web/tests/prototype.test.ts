import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildSrcDoc,
  cleanPath,
  goodFirstSteps,
  graphOf,
  PLACEHOLDER_IMG,
  reachedGoal,
  sanitizePrototypeHtml,
  screensOf,
  shortestPath,
  slug,
  summarizeJourneys,
  visited,
} from "../src/lib/prototype.ts";

const HTML = `<!doctype html><html><head><style>.a{}</style></head><body>
<section data-screen="accueil" data-name="Accueil"><a data-goto="tarifs">Tarifs</a><a data-goto="aide">Aide</a></section>
<section data-screen="tarifs" data-name="Tarifs &amp; offres"><button data-goto="paiement">Choisir Pro</button><a data-goto="accueil">Retour</a><a data-goto="fantome">Cassé</a></section>
<section data-screen="aide" data-name="Aide"><a data-goto="back">Retour</a></section>
<section data-screen="paiement" data-name="Paiement" data-origin="imagine"><form data-goto="merci"><button>Payer</button></form></section>
<section data-screen="merci" data-name="Merci"><p>Commande confirmée</p></section>
</body></html>`;

describe("prototype > écrans et liens", () => {
  it("relève les écrans dans l'ordre, avec leur nom et leur origine", () => {
    assert.deepEqual(screensOf(HTML), [
      { id: "accueil", name: "Accueil", origin: "source" },
      { id: "tarifs", name: "Tarifs & offres", origin: "source" },
      { id: "aide", name: "Aide", origin: "source" },
      { id: "paiement", name: "Paiement", origin: "imagine" },
      { id: "merci", name: "Merci", origin: "source" },
    ]);
  });

  it("ignore les liens vers des écrans inexistants et le retour arrière", () => {
    const g = graphOf(HTML);
    assert.deepEqual([...g.get("tarifs")!].sort(), ["accueil", "paiement"]);
    assert.deepEqual([...g.get("aide")!], []);
  });

  it("trouve le chemin le plus court jusqu'à l'arrivée", () => {
    assert.deepEqual(shortestPath(graphOf(HTML), "accueil", ["merci"]), ["accueil", "tarifs", "paiement", "merci"]);
  });

  it("répond null quand l'arrivée est inatteignable", () => {
    assert.equal(shortestPath(graphOf(HTML), "merci", ["accueil"]), null);
  });

  it("désigne le bon premier pas", () => {
    assert.deepEqual(goodFirstSteps(graphOf(HTML), "accueil", ["merci"]), ["tarifs"]);
  });

  it("fabrique des identifiants d'écran sûrs", () => {
    assert.equal(slug("Récapitulatif & paiement !"), "recapitulatif-paiement");
    assert.equal(slug("!!!"), "ecran");
  });
});

const step = (s: string, to: string | null, el = "x") => ({ s, x: 0.5, y: 0.5, el, to, t: 0 });

describe("prototype > parcours", () => {
  it("liste les écrans vus sans doublon consécutif", () => {
    assert.deepEqual(visited([step("accueil", null), step("accueil", "tarifs"), step("tarifs", "tarifs")], "accueil"), ["accueil", "tarifs"]);
  });

  it("compte la réussite dès qu'un écran d'arrivée est atteint", () => {
    assert.equal(reachedGoal([step("accueil", "tarifs"), step("tarifs", "paiement"), step("paiement", "merci")], "accueil", ["merci"]), true);
    assert.equal(reachedGoal([step("accueil", "aide")], "accueil", ["merci"]), false);
  });

  it("distingue réussite directe, indirecte et échec", () => {
    const g = graphOf(HTML);
    const direct = [step("accueil", "tarifs"), step("tarifs", "paiement"), step("paiement", "merci")];
    const detour = [step("accueil", "aide"), step("aide", "accueil"), ...direct];
    const lost = [step("accueil", "aide"), step("aide", null, "Contact")];
    const s = summarizeJourneys(
      [
        { path: direct, success: true, confidence: "sur" },
        { path: detour, success: true, confidence: "pense" },
        { path: lost, success: false, confidence: "sur" },
      ],
      g,
      "accueil",
      ["merci"],
    );
    assert.equal(s.direct, 1);
    assert.equal(s.indirect, 1);
    assert.equal(s.failed, 1);
    assert.deepEqual(s.stops, [{ id: "aide", count: 1, sure: 1 }]);
    assert.deepEqual(s.funnel, [
      { id: "accueil", reached: 3 },
      { id: "tarifs", reached: 2 },
      { id: "paiement", reached: 2 },
      { id: "merci", reached: 2 },
    ]);
    assert.deepEqual(s.deadClicks, [{ screen: "aide", label: "Contact", count: 1 }]);
  });

  it("nettoie un parcours envoyé par le navigateur", () => {
    const clean = cleanPath([{ s: "accueil", x: 2, y: -1, el: "Tarifs", to: "inconnu", t: 120.4 }, { s: "pirate", x: 0, y: 0 }], new Set(["accueil", "tarifs"]));
    assert.deepEqual(clean, [{ s: "accueil", x: 1, y: 0, el: "Tarifs", to: null, t: 120 }]);
  });
});

describe("prototype > nettoyage", () => {
  it("retire scripts, gestionnaires et ressources externes", () => {
    const dirty =
      '<section data-screen="a"><script>alert(1)</script><img src="https://pistage.example/p.gif" onerror="x()">' +
      '<a href="javascript:alert(1)" onclick="y()">Lien</a><iframe src="https://x"></iframe>' +
      '<style>@import url(https://x.css); .b{background:url(https://x/y.png)}</style></section>';
    const clean = sanitizePrototypeHtml(dirty);
    assert.doesNotMatch(clean, /<script|onerror|onclick|javascript:|<iframe|@import|https:\/\//);
    assert.match(clean, new RegExp(PLACEHOLDER_IMG.slice(0, 30).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  });

  it("garde le texte visible intact, même s'il ressemble à un attribut", () => {
    assert.match(sanitizePrototypeHtml("<p>onze = 11</p>"), /onze = 11/);
  });

  it("garde les images hébergées par Angle mort", () => {
    assert.match(sanitizePrototypeHtml('<img src="/api/media/logo.png" alt="Logo">'), /\/api\/media\/logo\.png/);
  });

  it("injecte la politique sans réseau et le moteur avec un nonce", () => {
    const doc = buildSrcDoc(HTML, { mode: "play", format: "mobile", origin: "http://localhost:3000" });
    assert.match(doc, /default-src 'none'/);
    assert.match(doc, /script-src 'nonce-[0-9a-f]{24}'/);
    assert.match(doc, /img-src data: blob: http:\/\/localhost:3000/);
    assert.equal((doc.match(/<script/g) ?? []).length, 1);
  });
});

describe("prototype > remplacement d'écrans", () => {
  it("découpe les écrans de premier niveau, sections internes comprises", async () => {
    const { sectionsOf } = await import("../src/lib/prototype.ts");
    const html = '<body><section data-screen="a" data-name="A"><section class="in">x</section></section>\n<section data-screen="b" data-name="B">y</section></body>';
    const parts = sectionsOf(html);
    assert.equal(parts.get("a"), '<section data-screen="a" data-name="A"><section class="in">x</section></section>');
    assert.equal(parts.get("b"), '<section data-screen="b" data-name="B">y</section>');
  });

  it("remplace seulement l'écran visé et ajoute le style à la fin de l'en-tête", async () => {
    const { replaceSections, screensOf } = await import("../src/lib/prototype.ts");
    const out = replaceSections(HTML, new Map([["tarifs", '<section data-screen="tarifs" data-name="Tarifs">Nouveau prix $1</section>']]), ".z{color:red}");
    assert.match(out, /Nouveau prix \$1/);
    assert.match(out, /<style>\.z\{color:red\}<\/style><\/head>/);
    assert.deepEqual(screensOf(out).map((s) => s.id), ["accueil", "tarifs", "aide", "paiement", "merci"]);
  });
});
