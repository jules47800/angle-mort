import { NextResponse, type NextRequest } from "next/server";
import { ACCESS_COOKIE, isValidToken } from "@/lib/designer-access";

/*
 * Verrou de l'espace designer (DEC-41). Contrôle « optimiste » recommandé par Next pour le proxy :
 * il couvre les pages, les actions serveur (postées sur ces mêmes adresses) et l'API des tests.
 * Restent publics : la page produit, le parcours participant (/GVA), les images et le MCP (jeton à part).
 */
export function proxy(request: NextRequest) {
  if (isValidToken(request.cookies.get(ACCESS_COOKIE)?.value)) return NextResponse.next();
  const { pathname, search } = request.nextUrl;
  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Espace designer : code d'accès requis." }, { status: 401 });
  }
  const url = request.nextUrl.clone();
  url.pathname = "/acces";
  url.search = `?suite=${encodeURIComponent(pathname + search)}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/tests", "/tests/:path*", "/personas", "/personas/:path*", "/api/tests/:path*"],
};
