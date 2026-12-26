import { redirect } from "next/navigation";
import { aiguiller, espaceDuRole } from "@/lib/espaces";
import { exiger } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";
/** Ancienne adresse et liens des notifications : chacun arrive dans son espace, sur la même page si elle y existe. */
export default async function Aiguillage({ params, searchParams }: { params: Promise<{ chemin?: string[] }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const profil = await exiger(), { chemin = [] } = await params, q = new URLSearchParams();
  if (!chemin.length && profil.role !== "ADMIN") {
    const { data } = await (await supabaseServeur()).from("transferts_admin").select("id").eq("statut", "EN_ATTENTE").maybeSingle();
    if (data) redirect("/transfert");
  }
  for (const [k, v] of Object.entries(await searchParams)) if (typeof v === "string") q.set(k, v);
  redirect(aiguiller(espaceDuRole(profil.role), chemin) + (q.size ? `?${q}` : ""));
}
