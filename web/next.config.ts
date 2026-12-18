import type { NextConfig } from "next";
import { networkInterfaces } from "node:os";

// En séance live, les téléphones ouvrent le serveur de dev par l'IP du réseau local.
// Next bloque par défaut les ressources de dev demandées depuis une autre origine.
const lanIps = Object.values(networkInterfaces())
  .flat()
  .filter((n) => n && n.family === "IPv4" && !n.internal)
  .map((n) => n!.address);

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  allowedDevOrigins: [...lanIps, "192.168.*.*", "10.*.*.*", "172.*.*.*", "*.local", "*.trycloudflare.com"],
  devIndicators: false,
  // Le robot de capture pilote Chrome : on ne l'embarque pas dans le bundle serveur.
  serverExternalPackages: ["puppeteer-core"],
};

export default nextConfig;
