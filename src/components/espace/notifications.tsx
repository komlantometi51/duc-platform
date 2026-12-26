"use client";
import Link from "@/components/ui/lien";
import { useTransition } from "react";
import { toutMarquerLu } from "@/app/espace/actions";
import { useAvis } from "@/components/ui/avis";
import { Bouton } from "@/components/ui/base";
import { supabaseNavigateur } from "@/lib/supabase/navigateur";
export function ToutLire() {
  const [enCours, demarrer] = useTransition(), avis = useAvis();
  return <Bouton variante="secondaire" disabled={enCours} onClick={() => demarrer(async () => { const r = await toutMarquerLu(); avis(r.message, !r.ok); })}>Tout marquer comme lu</Bouton>;
}
export function LienNotification({ id, lien, lu, titre }: { id: string; lien: string; lu: boolean; titre: string }) {
  return <Link href={lien} className={`underline-offset-4 hover:underline ${lu ? "" : "font-semibold"}`} onClick={() => { if (!lu) void supabaseNavigateur().from("notifications").update({ lu: true }).eq("id", id).then(() => {}); }}>{titre}{!lu && <span className="sr-only"> (non lue)</span>}</Link>;
}
