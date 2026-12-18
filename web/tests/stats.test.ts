import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { compareRates, median, sampleNeeded, wilson, wilsonPct } from "../src/lib/stats.ts";

describe("stats > wilson", () => {
  it("donne la marge attendue pour 11 réussites sur 34", () => {
    assert.deepEqual(wilsonPct(11, 34), { low: 19, high: 49 });
  });

  it("garde une marge haute non nulle quand personne ne réussit", () => {
    const { low, high } = wilson(0, 10);
    assert.equal(low, 0);
    assert.ok(high > 0.27 && high < 0.29);
  });

  it("renvoie l'intervalle complet sans réponse", () => {
    assert.deepEqual(wilson(0, 0), { low: 0, high: 1 });
  });
});

describe("stats > compareRates", () => {
  it("déclare une v2 meilleure quand l'écart dépasse le bruit", () => {
    const d = compareRates({ success: 11, n: 34 }, { success: 22, n: 31 });
    assert.equal(d.verdict, "mieux");
    assert.equal(d.diff, 39);
    assert.ok(d.low > 0);
  });

  it("refuse de trancher sur un petit écart avec peu de réponses", () => {
    const d = compareRates({ success: 5, n: 10 }, { success: 7, n: 10 });
    assert.equal(d.verdict, "incertain");
    assert.ok(d.needed != null && d.needed > 10);
  });

  it("détecte une régression nette", () => {
    assert.equal(compareRates({ success: 8, n: 10 }, { success: 2, n: 10 }).verdict, "moins-bien");
  });
});

describe("stats > sampleNeeded", () => {
  it("ne propose pas de taille pour un écart de moins de 5 points", () => {
    assert.equal(sampleNeeded(0.5, 0.52), null);
  });

  it("demande 91 réponses par version pour distinguer 50 de 70 %", () => {
    assert.equal(sampleNeeded(0.5, 0.7), 91);
  });
});

describe("stats > median", () => {
  it("prend la valeur centrale d'une liste impaire", () => {
    assert.equal(median([3, 1, 2]), 2);
  });

  it("arrondit la moyenne des deux valeurs centrales", () => {
    assert.equal(median([1, 2, 3, 4]), 3);
  });

  it("renvoie null pour une liste vide", () => {
    assert.equal(median([]), null);
  });
});
