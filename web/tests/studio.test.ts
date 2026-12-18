import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { localImports } from "../src/lib/github-parse.ts";
import { cleanPlan, IMAGINED, parseScreen } from "../src/lib/studio-plan.ts";

describe("studio > lecture d'un écran produit par l'IA", () => {
  const reply = [
    "Voici l'écran :",
    "```html",
    '<style>section[data-screen="x"] .b{color:red}</style>',
    '<section data-screen="autre" data-name="Mauvais nom" class="s"><a data-goto="paiement">Payer</a></section>',
    "```",
  ].join("\n");

  it("extrait le style et la section du bloc de code", () => {
    const out = parseScreen(reply, "tarifs", "Tarifs", false)!;
    assert.match(out.css, /color:red/);
    assert.match(out.section, /<a data-goto="paiement">Payer<\/a>/);
  });

  it("impose l'identifiant, le nom et l'origine attendus", () => {
    const out = parseScreen(reply, "tarifs", 'Tarifs "Pro"', true)!;
    assert.match(out.section, /^<section data-screen="tarifs" data-name="Tarifs &quot;Pro&quot;" data-origin="imagine" class="s">/);
    assert.doesNotMatch(out.section, /data-screen="autre"/);
  });

  it("refuse une réponse sans section", () => {
    assert.equal(parseScreen("Désolé, je ne peux pas.", "a", "A", false), null);
  });
});

describe("studio > nettoyage du plan", () => {
  const plan = {
    nom_app: "Démo",
    ecrans: [
      { id: "Accueil Principal", nom: "Accueil", source: "/", role: "Arrivée" },
      { id: "tarifs", nom: "Tarifs", source: "/pricing", role: "Prix" },
      { id: "merci", nom: "Merci", source: "inventé par moi", role: "Confirmation" },
    ],
    liens: [
      { de: "Accueil Principal", element: "Tarifs", vers: "tarifs" },
      { de: "tarifs", element: "Fantôme", vers: "inconnu" },
    ],
    tests: [
      { titre: "Payer", mission: "Abonne-toi.", rappel: "Abonne-toi", depart: "Accueil Principal", arrivee: ["merci"], pourquoi: "p", risque: "r" },
      { titre: "Cassé", mission: "x", rappel: "x", depart: "nulle-part", arrivee: ["merci"], pourquoi: "p", risque: "r" },
      { titre: "Boucle", mission: "x", rappel: "x", depart: "tarifs", arrivee: ["tarifs"], pourquoi: "p", risque: "r" },
    ],
  };

  it("donne des identifiants sûrs et suit leur renommage dans les liens et les tests", () => {
    const { plan: clean } = cleanPlan(plan, new Set(["/", "/pricing"]));
    assert.deepEqual(clean.ecrans.map((e) => e.id), ["accueil-principal", "tarifs", "merci"]);
    assert.deepEqual(clean.liens, [{ de: "accueil-principal", vers: "tarifs", element: "Tarifs" }]);
    assert.equal(clean.tests[0].depart, "accueil-principal");
  });

  it("retrouve un écran désigné par son nom plutôt que par son identifiant", () => {
    const named = { ...plan, tests: [{ ...plan.tests[0], arrivee: ["Merci"] }] };
    const { plan: clean } = cleanPlan(named, new Set(["/", "/pricing"]));
    assert.deepEqual(clean.tests[0].arrivee, ["merci"]);
  });

  it("marque comme imaginé un écran dont la source est inconnue", () => {
    const { plan: clean } = cleanPlan(plan, new Set(["/", "/pricing"]));
    assert.equal(clean.ecrans[2].source, IMAGINED);
  });

  it("écarte les tests sans départ valide ou dont l'arrivée est le départ, et le signale", () => {
    const { plan: clean, warnings } = cleanPlan(plan, new Set(["/", "/pricing"]));
    assert.deepEqual(clean.tests.map((t) => t.titre), ["Payer"]);
    assert.equal(warnings.length, 2);
  });
});

describe("studio > imports d'un écran GitHub", () => {
  const paths = new Set(["src/app/page.tsx", "src/components/Hero.tsx", "src/components/ui/index.ts", "src/lib/price.ts"]);

  it("résout les imports relatifs, l'alias @/ et les fichiers index", () => {
    const text = 'import Hero from "../components/Hero";\nimport { Button } from "@/components/ui";\nimport { price } from "@/lib/price";\nimport React from "react";';
    assert.deepEqual(localImports("src/app/page.tsx", text, paths), ["src/components/Hero.tsx", "src/components/ui/index.ts", "src/lib/price.ts"]);
  });

  it("ignore ce qui n'existe pas dans le dépôt", () => {
    assert.deepEqual(localImports("src/app/page.tsx", 'import x from "./absent";', paths), []);
  });
});
