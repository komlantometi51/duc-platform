import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { cheminInterne } from "@/lib/format";
import { supabaseServeur } from "@/lib/supabase/serveur";

const TYPES: EmailOtpType[] = ["signup", "email", "recovery", "email_change", "invite", "magiclink"];
/** Arrivée des liens reçus par e-mail : ouvre la session puis envoie vers la bonne page. */
export async function GET(requete: NextRequest) {
  const q = requete.nextUrl.searchParams;
  const code = q.get("code"), jeton = q.get("token_hash"), type = q.get("type") as EmailOtpType | null;
  const s = await supabaseServeur();
  let erreur: unknown = true;
  if (code) erreur = (await s.auth.exchangeCodeForSession(code)).error;
  else if (jeton && type && TYPES.includes(type)) erreur = (await s.auth.verifyOtp({ token_hash: jeton, type })).error;
  return NextResponse.redirect(new URL(erreur ? "/connexion?erreur=lien" : cheminInterne(q.get("suite")), requete.url));
}
