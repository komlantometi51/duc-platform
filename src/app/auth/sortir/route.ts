import { NextResponse, type NextRequest } from "next/server";
import { supabaseServeur } from "@/lib/supabase/serveur";
/** Ferme une session dont le compte n'existe plus, ou que le serveur a coupée. La page demandée est gardée si elle est du site. */
export async function GET(requete: NextRequest) {
  await (await supabaseServeur()).auth.signOut({ scope: "local" });
  const vers = new URL("/connexion", requete.url), suite = requete.nextUrl.searchParams.get("suite");
  if (suite && /^\/(?![/\\])/.test(suite)) { vers.searchParams.set("suite", suite); vers.searchParams.set("erreur", "fermee"); }
  return NextResponse.redirect(vers);
}
