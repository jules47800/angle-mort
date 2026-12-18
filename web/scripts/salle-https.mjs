// Séance live en HTTPS (DEC-53) : un tunnel Cloudflare donne une adresse https://… publique
// vers l'app locale. Les téléphones peuvent alors utiliser la caméra (suivi du regard), sans
// alerte de certificat. Le QR code de la salle affiche automatiquement cette adresse.
//
// Prérequis : cloudflared installé (Windows : winget install --id Cloudflare.cloudflared ;
// macOS : brew install cloudflared). Aucun compte n'est nécessaire pour un tunnel rapide.
// Usage : lance d'abord l'app (npm run dev ou npm run demo), puis : npm run salle:https
//
// Attention : tant que le tunnel tourne, l'app est joignable depuis Internet. L'espace designer
// reste protégé par son code (DEC-41) et le MCP par son jeton ; coupe le tunnel (Ctrl+C) après la séance.
import { spawn } from "node:child_process";

const port = process.env.PORT ?? "3000";
const child = spawn("cloudflared", ["tunnel", "--no-autoupdate", "--url", `http://localhost:${port}`], { stdio: ["ignore", "pipe", "pipe"] });

let announced = false;
const watch = (chunk) => {
  const text = chunk.toString();
  const m = text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/);
  if (m && !announced) {
    announced = true;
    console.log(`\nSalle en HTTPS : ${m[0]}/tests  (ouvre la salle depuis cette adresse : le QR code la reprendra)\n`);
  }
};
child.stdout.on("data", watch);
child.stderr.on("data", watch);
child.on("error", (e) => {
  console.error(
    e.code === "ENOENT"
      ? "cloudflared est introuvable. Installe-le : winget install --id Cloudflare.cloudflared (Windows) ou brew install cloudflared (macOS)."
      : e.message,
  );
  process.exit(1);
});
child.on("exit", (code) => process.exit(code ?? 0));
process.on("SIGINT", () => child.kill("SIGINT"));
