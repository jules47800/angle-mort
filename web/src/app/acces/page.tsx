import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Logo } from "@/components/icons";
import { ACCESS_COOKIE, ACCESS_MAX_AGE, accessToken, designerCode, isValidCode } from "@/lib/designer-access";

export const metadata = { title: "Espace designer" };

/** Seules les adresses internes sont acceptées comme destination (pas de redirection ouverte). */
const safeNext = (raw: unknown) => (typeof raw === "string" && raw.startsWith("/") && !raw.startsWith("//") ? raw : "/tests");

async function login(formData: FormData) {
  "use server";
  const next = safeNext(formData.get("suite"));
  if (!isValidCode(String(formData.get("code") ?? ""))) redirect(`/acces?erreur=1&suite=${encodeURIComponent(next)}`);
  const code = designerCode();
  if (code) {
    (await cookies()).set(ACCESS_COOKIE, accessToken(code), { httpOnly: true, sameSite: "lax", path: "/", maxAge: ACCESS_MAX_AGE });
  }
  redirect(next);
}

export default function Page({ searchParams }: PageProps<"/acces">) {
  return (
    <main className="phone" style={{ justifyContent: "center", gap: 20 }}>
      <div className="row" style={{ gap: 10 }}>
        <Logo size={24} />
        <strong className="disp" style={{ fontSize: 18 }}>
          Angle mort
        </strong>
      </div>
      <Suspense fallback={null}>
        <Form searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Form({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { suite, erreur } = await searchParams;
  return (
    <form action={login} className="stack" style={{ gap: 16 }}>
      <h1 className="h1">Espace designer</h1>
      <p className="muted">
        Tes tests, tes paris et tes résultats restent fermés aux autres appareils du Wi-Fi. Tu entres ce code une fois par navigateur.
      </p>
      <input type="hidden" name="suite" value={safeNext(suite)} />
      <div className="stack">
        <label htmlFor="code" className="lab">
          Code d&apos;accès
        </label>
        <input
          id="code"
          name="code"
          className="field mono"
          autoComplete="current-password"
          autoCapitalize="characters"
          spellCheck={false}
          autoFocus
          required
          aria-invalid={erreur ? true : undefined}
          aria-describedby="code-aide"
          style={{ fontSize: 20, letterSpacing: ".12em" }}
        />
        <span id="code-aide" className="muted" style={{ fontSize: 13 }}>
          {erreur ? "Ce code ne correspond pas. " : ""}Il se trouve dans web/.env.local (ANGLE_MORT_DESIGNER_CODE).
        </span>
      </div>
      <button className="btn">Entrer</button>
      <p className="muted" style={{ fontSize: 13 }}>
        Tu participes à un test ? Tape plutôt le code à 3 lettres affiché sur l&apos;écran de la salle, par exemple angle-mort/GVA.
      </p>
    </form>
  );
}
