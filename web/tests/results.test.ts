import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { clusterClicks, computeResults, inRect, inSentence, isSuccess, matrixOf, signed, type Click } from "../src/lib/results.ts";
import type { CorrectZone, RiskZone } from "../src/lib/types.ts";
import { cleanHypotheses } from "../src/lib/diagnostic-quality.ts";
import { imageInfo } from "../src/lib/image-size.ts";
import { quote } from "../src/lib/pricing.ts";
import { auditSource, detectRoutes, parseRepo } from "../src/lib/github-parse.ts";
import { describePersona, initialsOf } from "../src/lib/persona-text.ts";

// Repère de la démo : maquette de 300 × 600, ratio 2.
const NOTE: CorrectZone = { x: 8 / 300, y: 382 / 600, w: 262 / 300, h: 30 / 600, label: "la note « crédits IA »" };
const PRICE: RiskZone = { x: 22 / 300, y: 156 / 600, w: 160 / 300, h: 62 / 600, label: "Le prix « 19 € »", reason: "Total supposé." };
const click = (x: number, y: number, confidence: Click["confidence"], zones: CorrectZone[] = [NOTE]): Click => ({ x, y, confidence, success: isSuccess({ x, y }, zones) });
const onPrice = (c: Click["confidence"]) => click(0.27, 0.31, c);
const onNote = (c: Click["confidence"]) => click(0.46, 0.66, c);

describe("results > inRect", () => {
  it("accepts a tap just outside the zone, within a finger's tolerance", () => {
    assert.equal(inRect({ x: 0.505, y: 0.5 }, { x: 0, y: 0, w: 0.5, h: 1 }), true);
  });
  it("rejects a tap clearly outside the zone", () => {
    assert.equal(inRect({ x: 0.6, y: 0.5 }, { x: 0, y: 0, w: 0.5, h: 1 }), false);
  });
});

describe("results > matrixOf", () => {
  it("counts 'sure but failed' as the blind spot quadrant", () => {
    const m = matrixOf([onPrice("sur"), onPrice("sur"), onPrice("pense"), onNote("sur"), onNote("devine")]);
    assert.deepEqual(m, { sureFail: 2, sureOk: 1, unsureFail: 1, unsureOk: 1 });
  });
});

describe("results > clusterClicks", () => {
  it("groups clicks by the zones the designer named", () => {
    const clusters = clusterClicks([onPrice("sur"), click(0.3, 0.33, "sur"), onNote("pense")], 2, [NOTE], [PRICE]);
    assert.deepEqual(
      clusters.map((c) => [c.label, c.count, c.risk]),
      [
        ["Le prix « 19 € »", 2, "R1"],
        ["la note « crédits IA »", 1, null],
      ],
    );
  });
  it("names unexpected groups with a letter", () => {
    const clusters = clusterClicks([click(0.9, 0.95, "sur")], 2, [NOTE], [PRICE]);
    assert.equal(clusters[0].label, "zone A");
  });
});

describe("results > computeResults", () => {
  const humans = [...Array(3).fill(onPrice("sur")), onNote("sur")];
  it("measures the gap between the bet and reality", () => {
    const r = computeResults({ humans, panel: null, aspect: 2, correctZones: [NOTE], risks: [PRICE], bet: 75 });
    assert.equal(r.rate, 25);
    assert.equal(r.gap, -50);
  });
  it("credits the bet when its risk zone holds the blind spot", () => {
    const r = computeResults({ humans, panel: null, aspect: 2, correctZones: [NOTE], risks: [PRICE], bet: 75 });
    assert.equal(r.betCaught, "R1");
  });
  it("says the AI panel missed the blind spot when it was never sure there", () => {
    const panel = [onPrice("pense"), onNote("sur"), onNote("sur"), onNote("pense")];
    const r = computeResults({ humans, panel, aspect: 2, correctZones: [NOTE], risks: [PRICE], bet: 75 });
    assert.equal(r.panel?.trapped, 1);
    assert.equal(r.panel?.sawBlindSpot, false);
  });
});

describe("results > wording", () => {
  it("writes signed gaps with a true minus sign", () => {
    assert.equal(signed(-43), "−43");
    assert.equal(signed(5), "+5");
  });
  it("lowercases a label inside a sentence but keeps acronyms", () => {
    assert.equal(inSentence("Le prix"), "le prix");
    assert.equal(inSentence("IA générative"), "IA générative");
  });
});

describe("diagnostic > cleanHypotheses", () => {
  const zones = new Map([["Le prix « 19 € »", PRICE]]);
  const good = {
    titre: "Le gros prix est lu comme le coût total.",
    angle_mort: true,
    confiance: "moyenne" as const,
    preuves: [{ valeur: "12", texte: "personnes sûres d'elles ont touché le prix" }],
    correctif: "Afficher le coût total à côté du prix, crédits compris.",
    zone: "Le prix « 19 € »",
  };
  it("keeps a complete hypothesis and maps its zone by name", () => {
    const [h] = cleanHypotheses({ hypotheses: [good] }, zones);
    assert.equal(h.zone, PRICE);
  });
  it("drops a hypothesis whose proof and fix are placeholders", () => {
    const lazy = { ...good, preuves: [{ valeur: "2 / 4", texte: "x" }], correctif: "x" };
    assert.deepEqual(cleanHypotheses({ hypotheses: [lazy] }, zones), []);
  });
});

describe("image > imageInfo", () => {
  it("reads the size of a PNG from its header", async () => {
    const { readFile } = await import("node:fs/promises");
    const info = imageInfo(new Uint8Array(await readFile("public/demo/tarifs-v1.png")));
    assert.deepEqual(info && [info.width, info.height, info.ext], [900, 1800, "png"]);
  });
  it("reads the size of a WebP (VP8X) header", () => {
    const b = new Uint8Array(30);
    b.set([...Buffer.from("RIFF")], 0);
    b.set([...Buffer.from("WEBPVP8X")], 8);
    b.set([0xbf, 0x02, 0x00], 24); // largeur - 1 = 703
    b.set([0x7f, 0x05, 0x00], 27); // hauteur - 1 = 1407
    assert.deepEqual(imageInfo(b) && [imageInfo(b)!.width, imageInfo(b)!.height], [704, 1408]);
  });
  it("rejects a file that is not an image", () => {
    assert.equal(imageInfo(new Uint8Array(Buffer.from("<svg></svg>"))), null);
  });
});

describe("pricing > quote", () => {
  it("gives the honest total of the demo: Pro, 50 participants, 1 test = 22 €", () => {
    const q = quote({ plan: "pro", participants: 50, tests: 1, panel: true, diagnostic: true });
    assert.equal(q.total, 22);
    assert.equal(q.perParticipant, 0.44);
  });
  it("includes AI credits in the Team plan", () => {
    assert.equal(quote({ plan: "equipe", participants: 200, tests: 3, panel: true, diagnostic: true }).total, 49);
  });
  it("warns when the student plan cannot hold the participants", () => {
    assert.match(quote({ plan: "etudiant", participants: 50, tests: 1, panel: false, diagnostic: false }).warning ?? "", /30 participants/);
  });
});

describe("github > detectRoutes", () => {
  it("finds Next.js App Router screens, ignoring route groups and keeping dynamic segments", () => {
    const routes = detectRoutes(["src/app/page.tsx", "src/app/(site)/tarifs/page.tsx", "src/app/tests/[id]/rapport/page.tsx", "src/app/api/x/route.ts", "node_modules/a/app/page.tsx"]);
    assert.deepEqual(routes.map((r) => [r.path, r.dynamic]), [["/", false], ["/tarifs", false], ["/tests/:id/rapport", true]]);
  });
  it("finds pages-router screens and ignores HTML templates next to a framework", () => {
    const paths = detectRoutes(["pages/index.tsx", "pages/contact.tsx", "pages/_app.tsx", "pages/api/hello.ts", "maquettes/a.html"]).map((r) => r.path);
    assert.deepEqual(paths, ["/", "/contact"]);
  });
  it("turns catch-all segments into parameters", () => {
    assert.deepEqual(detectRoutes(["app/docs/[[...slug]]/page.mdx", "app/blog/[...parts]/page.tsx"]).map((r) => r.path), ["/blog/:parts", "/docs/:slug"]);
  });
  it("treats HTML files as screens of a static site", () => {
    assert.deepEqual(detectRoutes(["index.html", "about.html"]).map((r) => r.path), ["/", "/about"]);
  });
});

describe("github > auditSource", () => {
  it("flags images without alt and icon-only buttons, with file and line", () => {
    const issues = auditSource([{ path: "a.tsx", text: 'const A = () => (\n  <div>\n    <img src="x.png" />\n    <button><svg /></button>\n  </div>\n);' }]);
    assert.deepEqual(issues.map((i) => [i.code, i.examples[0]]), [["img-sans-alt", "a.tsx:3"], ["bouton-icone-muet", "a.tsx:4"]]);
  });
  it("accepts accessible markup", () => {
    assert.deepEqual(auditSource([{ path: "b.tsx", text: '<img src="x.png" alt="" /><button aria-label="Fermer"><svg /></button>' }]), []);
  });
});

describe("github > parseRepo", () => {
  it("reads owner and name from a GitHub address", () => {
    assert.deepEqual(parseRepo("https://github.com/jules47800/angle-mort.git"), { owner: "jules47800", name: "angle-mort" });
    assert.equal(parseRepo("https://gitlab.com/a/b"), null);
  });
});

describe("personas > describePersona", () => {
  it("writes behaviour from the sliders, not from age", () => {
    const text = describePersona({ aisance: 20, rythme: 90, vue: 30 }, ["Android"]);
    assert.match(text, /peu à l'aise/);
    assert.match(text, /pressé/);
    assert.match(text, /petits textes/);
    assert.match(text, /Android/);
    assert.doesNotMatch(text, /ans\b|âgé|senior/);
  });
  it("makes two-letter initials", () => {
    assert.equal(initialsOf("Comparateur de prix"), "CD");
    assert.equal(initialsOf("pressé"), "PR");
  });
});
