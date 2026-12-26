"use client";
import { useRouter } from "next/navigation";
import { oublierPages } from "@/lib/hors-ligne";
import { supabaseNavigateur } from "@/lib/supabase/navigateur";
export function BoutonDeconnexion({ className = "", children = "Se déconnecter" }: { className?: string; children?: React.ReactNode }) {
  const routeur = useRouter();
  return <button type="button" className={className} onClick={async () => { await supabaseNavigateur().auth.signOut({ scope: "local" }); await oublierPages(); routeur.replace("/connexion"); routeur.refresh(); }}>{children}</button>;
}
