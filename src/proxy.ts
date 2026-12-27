import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { OPTIONS_COOKIE, SUPABASE_CLE, SUPABASE_URL } from "@/lib/config";
import { politique } from "@/lib/securite";

/** Les espaces et les pages qui demandent d'être connecté. */
const PRIVE = /^\/(espace|admin|equipe|client|location|transfert|double-authentification)(\/|$)/;

export async function proxy(requete: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const csp = politique(nonce);
  const enTetes = new Headers(requete.headers);
  enTetes.set("x-nonce", nonce);
  enTetes.set("Content-Security-Policy", csp);
  const suite = () => {
    enTetes.set("cookie", requete.headers.get("cookie") ?? "");
    const r = NextResponse.next({ request: { headers: enTetes } });
    r.headers.set("Content-Security-Policy", csp);
    return r;
  };
  let reponse = suite();

  const s = createServerClient(SUPABASE_URL, SUPABASE_CLE, {
    cookies: {
      getAll: () => requete.cookies.getAll(),
      setAll: (liste) => {
        liste.forEach(({ name, value }) => requete.cookies.set(name, value));
        reponse = suite();
        liste.forEach(({ name, value, options }) => reponse.cookies.set(name, value, { ...options, ...OPTIONS_COOKIE }));
      },
    },
  });
  const { data } = await s.auth.getClaims();
  const chemin = requete.nextUrl.pathname;
  const rediriger = (vers: string) => {
    const r = NextResponse.redirect(new URL(vers, requete.url));
    reponse.cookies.getAll().forEach((c) => r.cookies.set(c));
    return r;
  };
  if (!data?.claims && PRIVE.test(chemin))
    return rediriger(`/connexion?suite=${encodeURIComponent(chemin + requete.nextUrl.search)}`);
  if (data?.claims && ["/connexion", "/inscription"].includes(chemin)) return rediriger("/espace");
  return reponse;
}

// Les pages publiques n'y passent pas : elles sont servies telles quelles par le réseau. Liste identique à `src/lib/protection.ts`.
export const config = {
  matcher: [{
    source: "/(admin|equipe|client|location|espace|transfert|double-authentification|connexion|inscription|activer|mot-de-passe-oublie|nouveau-mot-de-passe|compte-desactive|auth|api)/:suite*",
    missing: [{ type: "header", key: "next-router-prefetch" }, { type: "header", key: "purpose", value: "prefetch" }],
  }],
};
