import { NextResponse, type NextRequest } from "next/server";
import { supabaseServeur } from "@/lib/supabase/serveur";
/** Ferme une session dont le compte n'existe plus. */
export async function GET(requete: NextRequest) {
  await (await supabaseServeur()).auth.signOut({ scope: "local" });
  return NextResponse.redirect(new URL("/connexion", requete.url));
}
