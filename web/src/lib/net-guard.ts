import "server-only";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

/*
 * Garde-fou réseau pour tout ce que le serveur va chercher lui-même (capture d'URL, images du MCP,
 * dépôts GitHub) : uniquement des adresses publiques, pour que l'app ne serve pas de relais
 * vers le réseau local de la salle ou de l'ordinateur (attaque SSRF).
 */

export function isPrivateIp(ip: string): boolean {
  if (isIP(ip) === 4) {
    const [a, b] = ip.split(".").map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
  }
  const v6 = ip.toLowerCase();
  return v6 === "::1" || v6 === "::" || v6.startsWith("fc") || v6.startsWith("fd") || v6.startsWith("fe80") || v6.startsWith("::ffff:127.") || v6.startsWith("::ffff:10.") || v6.startsWith("::ffff:192.168.");
}

/** Vérification rapide, sans DNS (pour filtrer les requêtes d'une page en cours de capture). */
export function looksPrivateHost(hostname: string): boolean {
  const h = hostname.replace(/^\[|\]$/g, "").toLowerCase();
  return h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal") || (isIP(h) !== 0 && isPrivateIp(h));
}

/** Lève une erreur lisible si l'adresse n'est pas une page web publique. */
export async function assertPublicUrl(raw: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new Error("Adresse invalide : commence par https://");
  }
  if (!["http:", "https:"].includes(url.protocol)) throw new Error("Seules les adresses http(s) sont acceptées.");
  if (looksPrivateHost(url.hostname)) throw new Error("Adresse locale refusée : le robot ne visite que des pages publiques.");
  const addresses = await lookup(url.hostname, { all: true }).catch(() => []);
  if (!addresses.length) throw new Error(`Domaine introuvable : ${url.hostname}`);
  if (addresses.some((a) => isPrivateIp(a.address))) throw new Error("Ce domaine pointe vers une adresse privée : refusé.");
  return url;
}

/** Cet ordinateur lui-même (serveur de dev) : localhost, 127.x.x.x, ::1. */
export function isLoopbackHost(hostname: string): boolean {
  const h = hostname.replace(/^\[|\]$/g, "").toLowerCase();
  return h === "localhost" || h.endsWith(".localhost") || h === "::1" || /^127\.\d+\.\d+\.\d+$/.test(h);
}

/** Hôte refusé : tout le privé, sauf la boucle locale quand elle est explicitement autorisée (MCP, DEC-65). */
export function blockedHost(hostname: string, allowLoopback = false): boolean {
  return looksPrivateHost(hostname) && !(allowLoopback && isLoopbackHost(hostname));
}

/**
 * Comme assertPublicUrl, mais accepte le serveur de dev de cet ordinateur si on l'autorise.
 * Le reste du réseau local (box, imprimante, autres machines) reste refusé.
 */
export async function assertReachableUrl(raw: string, allowLoopback = false): Promise<URL> {
  if (allowLoopback) {
    let url: URL | null = null;
    try {
      url = new URL(raw.trim());
    } catch {
      // adresse invalide : assertPublicUrl donnera le bon message
    }
    if (url && ["http:", "https:"].includes(url.protocol) && isLoopbackHost(url.hostname)) return url;
  }
  return assertPublicUrl(raw);
}
