import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "@/lib/base.types";
import { OPTIONS_COOKIE, SUPABASE_CLE, SUPABASE_URL } from "@/lib/config";

/** Client du serveur, avec les droits de la personne connectée (jamais plus). */
export async function supabaseServeur() {
  const magasin = await cookies();
  return createServerClient<Database>(SUPABASE_URL, SUPABASE_CLE, {
    cookies: {
      getAll: () => magasin.getAll(),
      setAll: (liste) => {
        try {
          liste.forEach(({ name, value, options }) => magasin.set(name, value, { ...options, ...OPTIONS_COOKIE }));
        } catch {
          // Appelé depuis une page : proxy.ts renouvelle déjà la session.
        }
      },
    },
  });
}
