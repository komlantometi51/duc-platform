import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";

export default withAuth(
  function middleware(req) {
    const { token } = req.nextauth;
    const { pathname } = req.nextUrl;

    // Redirige les utilisateurs authentifiés depuis /connexion vers leur dashboard
    if (pathname.startsWith("/connexion") && token) {
      return NextResponse.redirect(new URL("/mes-chantiers", req.url));
    }

    // Protège la route /admin pour le rôle ADMIN uniquement
    if (pathname.startsWith("/admin") && token?.role !== "ADMIN") {
      return NextResponse.redirect(new URL("/", req.url));
    }
  },
  {
    callbacks: {
      authorized: ({ token, req }) => {
        const { pathname } = req.nextUrl;
        // Si l'utilisateur essaie d'accéder à une route protégée, un token doit exister
        if (
          pathname.startsWith("/mes-chantiers") ||
          pathname.startsWith("/admin")
        ) {
          return !!token;
        }
        // Autorise toutes les autres requêtes
        return true;
      },
    },
  },
);

export const config = {
  matcher: ["/mes-chantiers/:path*", "/admin/:path*", "/connexion"],
};
