import "server-only";
import { networkInterfaces } from "node:os";

/** Adresse à afficher sous le QR code. Si le designer est sur localhost, on donne l'IP du réseau
 *  local pour que les téléphones de la salle puissent rejoindre. */
export function joinBase(host: string | null, proto: string | null): string {
  const h = host ?? "localhost:3000";
  const [hostname, port] = h.split(":");
  if (["localhost", "127.0.0.1", "[::1]"].includes(hostname)) {
    const ips = Object.values(networkInterfaces())
      .flat()
      .filter((n) => n && n.family === "IPv4" && !n.internal)
      .map((n) => n!.address);
    const lan = ips.find((ip) => ip.startsWith("192.168.")) ?? ips.find((ip) => ip.startsWith("10.")) ?? ips[0];
    if (lan) return `http://${lan}${port ? `:${port}` : ""}`;
  }
  return `${proto ?? "http"}://${h}`;
}
