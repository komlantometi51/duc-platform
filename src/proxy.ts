import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { OPTIONS_COOKIE, SUPABASE_CLE, SUPABASE_URL } from "@/lib/config";

function politique(nonce: string) {
  const dev = process.env.NODE_ENV === "development";
  const temps = SUPABASE_URL.replace(/^http/, "ws");
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' blob: data: ${SUPABASE_URL} https://tile.openstreetmap.org`,
    "font-src 'self'",
    `connect-src 'self' blob: ${SUPABASE_URL} ${temps}`,
    "worker-src 'self'", "manifest-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'",
    ...(SUPABASE_URL.startsWith("https") ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
}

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

export const config = {
  matcher: [{
    source: "/((?!_next/static|_next/image|favicon.ico|icon|apple-icon|opengraph-image|sw.js|hors-ligne.html|manifest.webmanifest|robots.txt|sitemap.xml|logo/|images/|3d/|icone-).*)",
    missing: [{ type: "header", key: "next-router-prefetch" }, { type: "header", key: "purpose", value: "prefetch" }],
  }],
};
