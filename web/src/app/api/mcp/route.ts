import { timingSafeEqual } from "node:crypto";
import { createMcpHandler, type McpHttpHandler } from "@modelcontextprotocol/server";
import { buildMcpServer } from "@/lib/mcp-server";

/*
 * Point d'entrée MCP (Streamable HTTP) : http://localhost:3000/api/mcp
 * Le serveur écoute sur tout le réseau local pour les téléphones de la salle : sans jeton,
 * n'importe qui sur le même Wi-Fi pourrait piloter les tests. D'où un jeton obligatoire.
 */

let handler: McpHttpHandler | null = null;
const getHandler = () => (handler ??= createMcpHandler((ctx) => buildMcpServer(ctx.requestInfo)));

function sameToken(given: string, expected: string): boolean {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function handle(request: Request): Promise<Response> {
  const expected = process.env.ANGLE_MORT_MCP_TOKEN;
  if (!expected || expected.length < 16) {
    return Response.json({ error: "Serveur MCP désactivé : ajoute ANGLE_MORT_MCP_TOKEN (16 caractères au moins) dans web/.env.local." }, { status: 503 });
  }
  const given = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!sameToken(given, expected)) {
    return Response.json({ error: "Jeton MCP manquant ou invalide." }, { status: 401, headers: { "WWW-Authenticate": 'Bearer realm="angle-mort"' } });
  }
  return getHandler().fetch(request);
}

export { handle as GET, handle as POST, handle as DELETE };
