import "server-only";
import { profilActuel } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";
/** Session obligatoire pour toute adresse /api. La lecture passe ensuite par les droits de la personne. */
export async function acces(id: string) {
  const profil = await profilActuel();
  if (!profil?.actif) return { refus: new Response("Connectez-vous pour télécharger ce fichier.", { status: 401 }) } as const;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { refus: absent() } as const;
  return { profil, s: await supabaseServeur() } as const;
}
export const absent = () => new Response("Ce fichier n'existe pas, ou vous n'y avez pas accès.", { status: 404 });
export type Ctx = { params: Promise<{ id: string }> };
