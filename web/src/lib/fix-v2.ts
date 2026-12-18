import "server-only";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { UPLOAD_DIR } from "./db";
import { imageInfo } from "./image-size";
import { completeText, editImage, IMAGE_MODEL, imageDataUrl, PROTOTYPE_MODEL } from "./openrouter";
import { replaceSections, screensOf, sectionsOf } from "./prototype";
import { renderPrototype } from "./prototype-render";
import { clonePrototype, createTest, getPrototype, getTest, latestDiagnostic, newId, updatePrototype, updateTest } from "./repo";
import { applyJourney } from "./studio";
import type { Hypothesis, Test } from "./types";

/*
 * Correctif v2 généré (DEC-38). L'IA retouche la maquette pour appliquer le correctif d'une
 * hypothèse ; on crée un nouveau test en brouillon. Le designer vérifie l'image et redessine la
 * bonne réponse avant de parier : l'IA propose, le designer valide (DEC-20).
 */

export async function generateFixV2(testId: string, hypothesisIndex: number): Promise<{ test: Test; note: string; cost: number }> {
  const source = getTest(testId);
  if (!source?.image) throw new Error("Test ou maquette introuvable.");
  const hypothesis = latestDiagnostic(testId)?.hypotheses[hypothesisIndex];
  if (!hypothesis) throw new Error("Lance d'abord le diagnostic : le correctif vient d'une de ses hypothèses.");
  if (source.prototypeId) return journeyFix(source, hypothesis);

  const instruction = [
    "Voici la maquette d'un écran d'application. Retouche-la pour appliquer ce correctif, et rien d'autre :",
    `« ${hypothesis.correctif} »`,
    "Garde exactement le même format d'image, la même mise en page, les mêmes couleurs, les mêmes polices et tous les autres textes à l'identique.",
    "Écris les nouveaux textes en français, sans faute, lisibles sur un téléphone. Pas de filigrane ni d'annotation : l'image doit ressembler à une vraie capture d'écran.",
  ].join("\n");

  const { dataUrl, note, cost } = await editImage({ model: IMAGE_MODEL, instruction, imageUrl: await imageDataUrl(source.image) });
  const bytes = new Uint8Array(Buffer.from(dataUrl.slice(dataUrl.indexOf(",") + 1), "base64"));
  const info = imageInfo(bytes);
  if (!info) throw new Error("L'image renvoyée par le modèle est illisible.");

  const base = source.title.replace(/\s+v\d+\b.*$/i, "").replace(/\s+—.*$/, "");
  const v2 = createTest({ title: `${base} v2 · proposée par l'IA`, format: source.format, mission: source.mission, parentId: source.id });
  const name = `${v2.id}-${newId()}.${info.ext}`;
  await writeFile(path.join(UPLOAD_DIR, name), bytes);
  updateTest(v2.id, { image: name, imageSource: "ia", imageW: info.width, imageH: info.height, missionShort: source.missionShort });
  return { test: getTest(v2.id)!, note, cost };
}

/*
 * Correctif v2 d'un test de parcours (DEC-62) : l'IA corrige le CODE du prototype, pas une image.
 * Elle reçoit tous les écrans, renvoie seulement ceux qu'elle modifie (mêmes identifiants, liens gardés),
 * et un nouveau prototype est rendu. La v2 garde la même mission, le même départ et la même arrivée :
 * l'onglet Avant / après compare alors deux versions du même parcours.
 */
async function journeyFix(source: Test, hypothesis: Hypothesis): Promise<{ test: Test; note: string; cost: number }> {
  const proto = getPrototype(source.prototypeId!);
  if (!proto || !source.startScreen) throw new Error("Prototype introuvable.");
  const sections = sectionsOf(proto.html);
  const css = /<head[^>]*>([\s\S]*?)<\/head>/i.exec(proto.html)?.[1] ?? "";
  const screens = screensOf(proto.html);
  const { text, cost } = await completeText({
    model: PROTOTYPE_MODEL,
    system:
      "Tu es un intégrateur front-end d'élite. Tu appliques un correctif d'interface précis sur un prototype HTML et CSS existant, sans rien changer d'autre : " +
      "mêmes textes, même style, mêmes liens data-goto. Tu n'écris jamais de JavaScript.",
    text: [
      `Mission testée : « ${source.mission} »`,
      `Problème observé (hypothèse) : ${hypothesis.titre}`,
      `Correctif à appliquer : « ${hypothesis.correctif} »`,
      `Écrans du prototype : ${screens.map((x) => `${x.id} (${x.name})`).join(", ")}.`,
      "Réponds avec UN SEUL bloc ```html contenant : un <style> avec les règles CSS AJOUTÉES (sélecteurs préfixés par section[data-screen=\"…\"]), " +
        "puis SEULEMENT les <section data-screen=\"…\"> que tu modifies, complètes, avec le même data-screen et le même data-name. N'invente pas d'écran.",
      `Styles actuels :\n${css.slice(0, 30_000)}`,
      `Écrans actuels :\n${[...sections.values()].join("\n").slice(0, 80_000)}`,
    ].join("\n\n"),
    maxTokens: 24_000,
  });
  const block = /```html\s*([\s\S]*?)```/i.exec(text)?.[1] ?? text;
  const extraCss = [...block.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join("\n");
  const changed = new Map([...sectionsOf(block.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, ""))].filter(([id]) => sections.has(id)));
  if (!changed.size) throw new Error("Le modèle n'a renvoyé aucun écran corrigé. Relance, ou corrige l'écran dans l'éditeur.");
  const html = replaceSections(proto.html, changed, extraCss);

  const v2proto = clonePrototype(proto, proto.screens, html);
  const rendered = await renderPrototype(html, proto.format, `proto-${v2proto.id}`);
  const next = proto.screens.map((sc) => {
    const r = rendered.find((x) => x.id === sc.id);
    return r ? { ...sc, image: r.image, imageW: r.imageW, imageH: r.imageH, targets: r.targets } : sc;
  });
  updatePrototype(v2proto.id, { screens: next, title: `${proto.title} · v2`, warnings: [`Correctif appliqué par l'IA sur : ${[...changed.keys()].join(", ")}. Vérifie ces écrans avant de parier.`] });

  const base = source.title.replace(/\s+v\d+\b.*$/i, "").replace(/\s+—.*$/, "");
  const v2 = createTest({ title: `${base} v2 · proposée par l'IA`, format: source.format, mission: source.mission, parentId: source.id });
  updateTest(v2.id, { missionShort: source.missionShort, aiNotes: { pourquoi: `Correctif : ${hypothesis.correctif}`, risque: hypothesis.titre } });
  await applyJourney(v2.id, getPrototype(v2proto.id)!, source.startScreen, source.goalScreens);
  return { test: getTest(v2.id)!, note: `Écrans corrigés : ${[...changed.keys()].join(", ")}`, cost };
}
