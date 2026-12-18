import { createHash, timingSafeEqual } from "node:crypto";

/*
 * Accès designer (DEC-41). L'app écoute sur le réseau local pour les téléphones de la salle :
 * sans verrou, n'importe qui sur le même Wi-Fi pourrait ouvrir le tableau de bord, voir les
 * résultats avant la révélation ou supprimer un test. Le designer saisit une fois son code ;
 * un cookie le retient 30 jours. Participants, images et page produit restent publics.
 */

export const ACCESS_COOKIE = "am_designer";
export const ACCESS_MAX_AGE = 60 * 60 * 24 * 30;

/** Le code configuré, ou null si le verrou est désactivé (développement sans code). */
export function designerCode(): string | null {
  const code = process.env.ANGLE_MORT_DESIGNER_CODE?.trim();
  return code && code.length >= 6 ? code : null;
}

/** Valeur du cookie : empreinte du code, pour ne jamais stocker le code lui-même dans le navigateur. */
export function accessToken(code: string): string {
  return createHash("sha256").update(`angle-mort:${code}`).digest("base64url");
}

export function isValidToken(token: string | undefined): boolean {
  const code = designerCode();
  if (!code) return true;
  if (!token) return false;
  const a = Buffer.from(token);
  const b = Buffer.from(accessToken(code));
  return a.length === b.length && timingSafeEqual(a, b);
}

export function isValidCode(given: string): boolean {
  const code = designerCode();
  if (!code) return true;
  const a = Buffer.from(given.trim().toUpperCase());
  const b = Buffer.from(code.toUpperCase());
  return a.length === b.length && timingSafeEqual(a, b);
}
