import "server-only";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { UPLOAD_DIR } from "./db";
import { imageInfo } from "./image-size";
import { editImage, IMAGE_MODEL, imageDataUrl } from "./openrouter";
import { createTest, getTest, latestDiagnostic, newId, updateTest } from "./repo";
import type { Test } from "./types";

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
