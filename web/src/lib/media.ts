import "server-only";
import { copyFile, unlink } from "node:fs/promises";
import path from "node:path";
import { UPLOAD_DIR } from "./db";

/** Fichiers de maquettes dans web/data/uploads. Les noms viennent de la base, jamais du client. */
const inUploads = (name: string) => path.join(UPLOAD_DIR, path.basename(name));

export async function copyUpload(from: string, to: string): Promise<void> {
  await copyFile(inUploads(from), inUploads(to));
}

export async function removeUpload(name: string): Promise<void> {
  await unlink(inUploads(name)).catch(() => {});
}
